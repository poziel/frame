import {computed, shallowRef, type ComputedRef, type ShallowRef} from 'vue';
import type {LayoutNode, LayoutRegion, LayoutSurfaceRef} from './layoutTree';
import {normalizeLayoutTree} from './layoutTree';
import {moveLayoutNode} from './layoutTreeMove';
import type {LayoutDragSource, LayoutDragPreview} from './dragPreview';
import {
  freezePlacement,
  insertPlacementNode,
  placementKey,
  placementNode,
  placementNodes,
  removePlacementNode,
  validatePlacementSnapshot,
} from './placementGeometry';
import type {
  LayoutAction,
  PlacementAttachment,
  PlacementFloating,
  PlacementOperation,
  PlacementPolicies,
  PlacementPreview,
  PlacementRequest,
  PlacementResult,
  PlacementSnapshot,
  PlacementSurfaceState,
} from './placementTypes';

export type * from './placementTypes';

/** Consumer spelling for a surface placement request. */
export type SurfacePlacement = PlacementRequest;

/**
 * Single transactional owner of reserved, attached, floating and parked shell
 * geometry. Registries retain content and presentation state; this owner retains
 * immutable preferred geometry and never performs persistence I/O.
 */
export class PlacementLayout {

  /** Immutable complete geometry published atomically. */
  private readonly state: ShallowRef<PlacementSnapshot>;

  /** Live host callbacks and user grants. */
  private policies: PlacementPolicies;

  /** Host default retained separately from restored geometry. */
  private defaultSnapshot: PlacementSnapshot;

  /** Surface observers use tokens to protect replacement registrations. */
  private readonly surfaces = shallowRef(
    new Map<string, PlacementSurfaceState>()
  );

  /** Retains stable leaf identity across floating and parking. */
  private readonly identities = new Map<string, string>();

  /** Revision includes policy and registry invalidation. */
  private currentRevision = 0;

  /** Reactive policy epoch keeps control affordances aligned with live grants. */
  private readonly policyEpoch = shallowRef(0);

  /** Prevents recursive transactions from host callbacks. */
  private committing = false;

  /** Disposal blocks all subsequent writes. */
  private disposed = false;

  /** Reserved preferred geometry, including dormant leaves. */
  readonly root: ComputedRef<LayoutNode>;

  /** Visible geometry without destroying hidden preferred allocations. */
  readonly projectedRoot: ComputedRef<LayoutNode>;

  /** Bounded attachments, distinct from floating surfaces. */
  readonly attachments: ComputedRef<readonly PlacementAttachment[]>;

  /** Floating surfaces and logical bounds. */
  readonly floating: ComputedRef<readonly PlacementFloating[]>;

  /** Validates and defensively owns the initial host tree. */
  constructor(root: LayoutNode, policies: PlacementPolicies = {}) {
    const snapshot: PlacementSnapshot = {
      version: 1,
      root,
      attachments: [],
      floating: [],
      parked: [],
    };
    const errors = validatePlacementSnapshot(snapshot);
    if (errors.length) throw new Error(errors.join('; '));
    this.defaultSnapshot = structuredClone(snapshot);
    this.state = shallowRef(freezePlacement(structuredClone(snapshot)));
    this.policies = policies;
    this.root = computed(() => this.state.value.root);
    this.attachments = computed(() => this.state.value.attachments);
    this.floating = computed(() => this.state.value.floating);
    this.projectedRoot = computed(() => {
      const prune = (node: LayoutNode): LayoutNode | undefined => {
        if (node.kind === 'surface') {
          const state = this.surfaces.value.get(placementKey(node.surface));
          if (
            !state ||
            state.visible?.() === false ||
            state.available?.() === false
          )
            return undefined;
        }
        if (node.kind !== 'split') return structuredClone(node);
        const children = node.children.flatMap((child) => {
          const visible = prune(child.node);
          return visible ? [{...structuredClone(child), node: visible}] : [];
        });
        return normalizeLayoutTree({...node, children});
      };
      return freezePlacement(
        prune(this.root.value) ?? {id: 'workspace', kind: 'workspace'}
      );
    });
  }

  /** Current revision for guarding pending gestures. */
  get revision(): number {
    return this.currentRevision;
  }

  /** Defensive reserved tree copy, retained for existing consumers. */
  snapshot(): LayoutNode {
    return structuredClone(this.root.value);
  }

  /** Exports only portable JSON data; no policy or persistence side effects. */
  exportSnapshot(): PlacementSnapshot {
    return structuredClone(this.state.value);
  }

  /** Replaces live policy references and invalidates pending gestures. */
  configure(policies: PlacementPolicies): void {
    if (this.disposed || this.committing) return;
    this.policies = {
      ...this.policies,
      ...policies,
      interactions: {...this.policies.interactions, ...policies.interactions},
    };
    this.invalidate();
  }

  /** Resolves transient source feedback without changing preferred geometry. */
  resolveDragPreview(
    source: Readonly<LayoutDragSource>
  ): LayoutDragPreview | false {
    const preview = this.policies.dragPreview?.(source);
    return preview === false
      ? false
      : {label: source.label, icon: source.icon, ...preview};
  }

  /** Resolves host presentation classes without changing placement or registration. */
  resolveRegionClass(
    region: Readonly<LayoutRegion>
  ): string | readonly string[] | undefined {
    void this.policyEpoch.value;
    return this.disposed ? undefined : this.policies.regionClass?.(region);
  }

  /** Signals a registry or policy change to pending interactions. */
  invalidate(): void {
    if (!this.disposed) {
      this.currentRevision++;
      this.policyEpoch.value++;
    }
  }

  /** Registers presentation callbacks without transferring content ownership. */
  registerSurface(
    ref: LayoutSurfaceRef,
    state: PlacementSurfaceState
  ): () => void {
    const key = placementKey(ref);
    this.surfaces.value = new Map(this.surfaces.value).set(key, state);
    this.invalidate();
    return () => {
      if (this.surfaces.value.get(key) !== state) return;
      const next = new Map(this.surfaces.value);
      next.delete(key);
      this.surfaces.value = next;
      this.invalidate();
    };
  }

  /** Resolves a surface's current reserved node, without inventing a placement. */
  nodeFor(ref: LayoutSurfaceRef): string | undefined {
    return placementNodes(this.root.value).find(
      (node) =>
        node.kind === 'surface' &&
        placementKey(node.surface) === placementKey(ref)
    )?.id;
  }

  /** Reads nonreserved placement or a reserved node destination. */
  placementFor(ref: LayoutSurfaceRef): PlacementRequest | undefined {
    const key = placementKey(ref);
    const attachment = this.attachments.value.find(
      (item) => placementKey(item.surface) === key
    );
    if (attachment) {
      const {surface, ...placement} = attachment;
      return {mode: 'attached', ...structuredClone(placement)};
    }
    const floating = this.floating.value.find(
      (item) => placementKey(item.surface) === key
    );
    if (floating) {
      const {surface, ...placement} = floating;
      return {mode: 'floating', ...structuredClone(placement)};
    }
    const id = this.nodeFor(ref);
    if (id)
      return {mode: 'reserved', target: {kind: 'node', id}, side: 'after'};
    if (this.state.value.parked.some((item) => placementKey(item) === key))
      return {mode: 'parked'};
    return undefined;
  }

  /** UI affordance grant; commits still validate all participating nodes. */
  can(action: LayoutAction, nodeId?: string): boolean {
    void this.policyEpoch.value;
    if (
      action === 'resize' &&
      nodeId &&
      this.navigationTrack(placementNode(this.root.value, nodeId))
    )
      return false;
    return (
      !this.disposed &&
      this.policies.user?.[action] === true &&
      (!nodeId ||
        (this.policies.available?.(nodeId) !== false &&
          this.policies.allows?.(nodeId, action) !== false &&
          this.nodeAllows(nodeId, action)))
    );
  }

  /** Navigation-only tracks follow their content and cannot accept resize operations. */
  private navigationTrack(node: LayoutNode | undefined): boolean {
    return (
      !!node &&
      (node.kind === 'surface'
        ? node.surface.kind === 'navigationBar'
        : node.kind === 'split' &&
          node.children.length > 0 &&
          node.children.every((track) => this.navigationTrack(track.node)))
    );
  }

  /** Combines an independent input method with the existing action grant. */
  canInteract(
    method: 'drag' | 'contextMenu',
    action: LayoutAction = 'move',
    nodeId?: string
  ): boolean {
    void this.policyEpoch.value;
    return (
      this.policies.interactions?.[method] !== false && this.can(action, nodeId)
    );
  }

  /** Resolves restrictive registered surface policies through split allocations. */
  private nodeAllows(id: string, action: LayoutAction): boolean {
    const node = placementNode(this.root.value, id);
    if (!node) return true;
    const check = (current: LayoutNode): boolean => {
      if (current.kind === 'surface')
        return (
          this.surfaces.value
            .get(placementKey(current.surface))
            ?.allows?.(action) !== false
        );
      if (current.kind === 'panelBar')
        return (
          this.surfaces.value
            .get(placementKey({kind: 'panel', id: current.panelId}))
            ?.allows?.(action) !== false
        );
      return (
        current.kind !== 'split' ||
        action !== 'resize' ||
        current.children.every((child) => check(child.node))
      );
    };
    return check(node);
  }

  /** Host convenience for registering an initial or replacement placement. */
  place(
    surface: LayoutSurfaceRef,
    placement: PlacementRequest
  ): PlacementResult {
    return this.apply({kind: 'place', surface, placement});
  }

  /** Records a host default for a previously unplaced, possibly disabled feature. */
  initialize(
    surface: LayoutSurfaceRef,
    placement: PlacementRequest
  ): PlacementResult {
    if (this.placementFor(surface)) return {ok: true, revision: this.revision};
    return this.publish(() => {
      const operation: PlacementOperation = {kind: 'place', surface, placement};
      if (this.policies.accepts?.(operation) === false)
        throw new Error('Target rejects initial placement');
      return this.buildCandidate(operation);
    });
  }

  /** Host relocation uses exactly the same transaction path as initial placement. */
  move(surface: LayoutSurfaceRef, placement: PlacementRequest): PlacementResult {
    return this.place(surface, placement);
  }

  /**
   * Changes preferred size within declared bounds. Supplying pairPixels exchanges
   * space with the next track while preserving their combined allocation.
   */
  resize(
    nodeId: string,
    index: number,
    pixels: number,
    pairPixels?: number
  ): PlacementResult {
    return this.apply({kind: 'resize', nodeId, index, pixels, pairPixels});
  }

  /** Restores both sides of a boundary, including host flexible track weights. */
  resizeReset(nodeId: string, index: number): PlacementResult {
    return this.apply({kind: 'resizeReset', nodeId, index});
  }

  /** Removes all geometry for a registration without disposing its content. */
  remove(surface: LayoutSurfaceRef): PlacementResult {
    return this.publish(() => {
      const candidate = this.exportSnapshot();
      this.detach(candidate, surface);
      return candidate;
    });
  }

  /** Shared host validation and exact candidate construction without publishing. */
  validate(
    operation: PlacementOperation,
    options: {source?: 'host' | 'user'} = {}
  ): PlacementPreview {
    if (this.disposed)
      return {ok: false, code: 'disposed', reason: 'Layout is disposed'};
    if (this.committing)
      return {
        ok: false,
        code: 'stale',
        reason: 'Another operation is being validated',
      };
    if (
      operation.revision !== undefined &&
      operation.revision !== this.revision
    )
      return {ok: false, code: 'stale', reason: 'Layout changed after preview'};
    const validationRevision = this.revision;
    this.committing = true;
    try {
      const action: LayoutAction =
        operation.kind === 'floatingBounds'
          ? operation.action
          : operation.kind === 'resize' || operation.kind === 'resizeReset'
            ? 'resize'
            : operation.kind === 'place' &&
                operation.placement.mode === 'floating'
              ? 'float'
              : 'move';
      if (action === 'resize') {
        const split =
          operation.kind === 'resize' || operation.kind === 'resizeReset'
            ? placementNode(this.root.value, operation.nodeId)
            : undefined;
        if (
          (operation.kind === 'floatingBounds' &&
            operation.surface.kind === 'navigationBar') ||
          (split?.kind === 'split' &&
            (operation.kind === 'resize' || operation.kind === 'resizeReset') &&
            [
              split.children[operation.index],
              split.children[operation.index + 1],
            ].some((track) => this.navigationTrack(track?.node)))
        )
          return {
            ok: false,
            code: 'invalid-layout',
            reason: 'Menus size to their content',
          };
      }
      const ids =
        operation.kind === 'move'
          ? [operation.sourceId, operation.targetId]
          : operation.kind === 'resize' || operation.kind === 'resizeReset'
            ? [operation.nodeId]
            : operation.kind === 'floatingBounds'
              ? [this.nodeFor(operation.surface) ?? operation.surface.id]
              : [
                  this.nodeFor(operation.surface) ?? operation.surface.id,
                  ...(operation.placement.mode === 'reserved' &&
                  operation.placement.target.kind === 'node'
                    ? [operation.placement.target.id]
                    : operation.placement.mode === 'attached' &&
                        'id' in operation.placement.target
                      ? [operation.placement.target.id]
                      : []),
                ];
      if (ids.some((id) => !this.nodeAvailable(id)))
        return {
          ok: false,
          code: 'unavailable',
          reason: 'Source or target is unavailable',
        };
      if (
        operation.kind === 'place' &&
        operation.placement.mode === 'attached'
      ) {
        const target = operation.placement.target;
        if (
          (target.kind === 'panel' || target.kind === 'navigationBar') &&
          this.surfaces.value.get(placementKey(target))?.available?.() === false
        )
          return {
            ok: false,
            code: 'unavailable',
            reason: 'Attachment anchor is unavailable',
          };
      }
      if (
        (operation.kind === 'place' || operation.kind === 'floatingBounds') &&
        this.surfaces.value
          .get(placementKey(operation.surface))
          ?.available?.() === false
      )
        return {
          ok: false,
          code: 'unavailable',
          reason: 'Surface is unavailable',
        };
      if (
        options.source === 'user' &&
        operation.kind === 'place' &&
        operation.placement.mode === 'attached'
      ) {
        const target = operation.placement.target;
        const ref =
          target.kind === 'panelBar'
            ? {kind: 'panel' as const, id: target.panelId}
            : target.kind === 'panel' || target.kind === 'navigationBar'
              ? target
              : undefined;
        if (
          ref &&
          this.surfaces.value.get(placementKey(ref))?.allows?.('move') === false
        )
          return {
            ok: false,
            code: 'permission-denied',
            reason: 'Anchor does not permit user attachment',
          };
      }
      if (
        options.source === 'user' &&
        (operation.kind === 'place' || operation.kind === 'floatingBounds') &&
        (this.surfaces.value
          .get(placementKey(operation.surface))
          ?.allows?.(action) === false ||
          (action === 'float' &&
            this.surfaces.value
              .get(placementKey(operation.surface))
              ?.allows?.('move') === false))
      )
        return {
          ok: false,
          code: 'permission-denied',
          reason: 'Surface policy denies the operation',
        };
      if (
        options.source === 'user' &&
        (ids.some((id) => !this.can(action, id)) ||
          (action === 'float' && !this.can('move', ids[0])))
      )
        return {
          ok: false,
          code: 'permission-denied',
          reason: 'User action is not permitted',
        };
      if (this.policies.accepts?.(operation) === false)
        return {
          ok: false,
          code: 'target-rejected',
          reason: 'Target does not accept this operation',
        };
      if (this.disposed)
        return {
          ok: false,
          code: 'disposed',
          reason: 'Layout disposed during validation',
        };
      if (this.revision !== validationRevision)
        return {
          ok: false,
          code: 'stale',
          reason: 'Policies or registrations changed during validation',
        };
      const candidate = this.buildCandidate(operation);
      const errors = validatePlacementSnapshot(candidate);
      if (errors.length) throw new Error(errors.join('; '));
      return {ok: true, revision: this.revision, candidate};
    } catch (error) {
      return {
        ok: false,
        code: 'invalid-layout',
        reason: error instanceof Error ? error.message : 'Invalid operation',
      };
    } finally {
      this.committing = false;
    }
  }

  /** Alias used by drag affordances; defaults to host validation. */
  preview(
    operation: PlacementOperation,
    options: {source?: 'host' | 'user'} = {}
  ): PlacementPreview {
    return this.validate(operation, options);
  }

  /** Trusted host operation bypasses only user interaction grants. */
  apply(operation: PlacementOperation): PlacementResult {
    return this.commit(operation, 'host');
  }

  /** UI operations re-evaluate grants and structural policies on every request. */
  request(operation: PlacementOperation): PlacementResult {
    return this.commit(operation, 'user');
  }

  /** Atomically restores validated geometry, retaining unknown registrations. */
  restore(snapshot: unknown): PlacementResult {
    return this.publish(() => {
      const errors = validatePlacementSnapshot(snapshot);
      if (errors.length) throw new Error(errors.join('; '));
      const candidate = structuredClone(snapshot) as PlacementSnapshot;
      if (candidate.floating.length && !this.policies.floating) {
        const floating = candidate.floating;
        candidate.floating = [];
        floating.forEach((item) => {
          const id = this.uniqueId(
            candidate.root,
            `${item.surface.kind}:${item.surface.id}`
          );
          try {
            if (!item.returnPlacement || item.returnPlacement.mode === 'parked')
              throw new Error('No saved return placement');
            candidate.root = insertPlacementNode(
              candidate.root,
              {id, kind: 'surface', surface: structuredClone(item.surface)},
              item.returnPlacement,
              this.uniqueId(candidate.root, `split-return-${id}`)
            );
          } catch {
            candidate.parked.push(structuredClone(item.surface));
          }
        });
      }
      return candidate;
    });
  }

  /** Replaces host reset geometry only after complete validation. */
  setDefault(snapshot: unknown): PlacementResult {
    if (this.committing)
      return {
        ok: false,
        code: 'stale',
        reason: 'Another operation is being validated',
      };
    if (this.disposed)
      return {ok: false, code: 'disposed', reason: 'Layout is disposed'};
    const errors = validatePlacementSnapshot(snapshot);
    if (errors.length)
      return {ok: false, code: 'invalid-layout', reason: errors.join('; ')};
    this.defaultSnapshot = structuredClone(snapshot) as PlacementSnapshot;
    return {ok: true, revision: this.revision};
  }

  /** Restores the explicit host default without reading or writing storage. */
  reset(): PlacementResult {
    return this.restore(this.defaultSnapshot);
  }

  /** Blocks mutations and releases registry-owned callback references. */
  dispose(): void {
    this.disposed = true;
    this.policyEpoch.value++;
    this.surfaces.value = new Map();
    this.policies = {};
  }

  /** Commits only a freshly validated candidate. */
  private commit(
    operation: PlacementOperation,
    source: 'host' | 'user'
  ): PlacementResult {
    const result = this.validate(operation, {source});
    if (!result.ok || !result.candidate) return result;
    this.rememberIdentities(this.root.value);
    this.state.value = freezePlacement(result.candidate);
    this.rememberIdentities(this.root.value);
    this.currentRevision++;
    return {ok: true, revision: this.revision};
  }

  /** Generic data mutation guard for removal and restore. */
  private publish(build: () => PlacementSnapshot): PlacementResult {
    if (this.disposed)
      return {ok: false, code: 'disposed', reason: 'Layout is disposed'};
    if (this.committing)
      return {
        ok: false,
        code: 'stale',
        reason: 'Another operation is being validated',
      };
    this.committing = true;
    try {
      const candidate = build();
      const errors = validatePlacementSnapshot(candidate);
      if (errors.length) throw new Error(errors.join('; '));
      if (this.disposed) throw new Error('Layout disposed during validation');
      this.rememberIdentities(this.root.value);
      this.state.value = freezePlacement(candidate);
      this.rememberIdentities(this.root.value);
      this.currentRevision++;
      return {ok: true, revision: this.revision};
    } catch (error) {
      return {
        ok: false,
        code: 'invalid-layout',
        reason: error instanceof Error ? error.message : 'Invalid layout',
      };
    } finally {
      this.committing = false;
    }
  }

  /** Retains host leaf identities when surfaces leave reserved geometry. */
  private rememberIdentities(root: LayoutNode): void {
    placementNodes(root).forEach((node) => {
      if (node.kind === 'surface')
        this.identities.set(placementKey(node.surface), node.id);
    });
  }

  /** Checks both registry availability and host policies for reserved targets. */
  private nodeAvailable(id: string): boolean {
    if (this.policies.available?.(id) === false) return false;
    const node = placementNode(this.root.value, id);
    return (
      node?.kind !== 'surface' ||
      this.surfaces.value.get(placementKey(node.surface))?.available?.() !==
        false
    );
  }

  /** Removes the mutually exclusive old placement in a private candidate. */
  private detach(candidate: PlacementSnapshot, surface: LayoutSurfaceRef): void {
    const key = placementKey(surface);
    const node = placementNodes(candidate.root).find(
      (node) => node.kind === 'surface' && placementKey(node.surface) === key
    );
    if (node) candidate.root = removePlacementNode(candidate.root, node.id);
    if (surface.kind === 'panel') this.gatherBars(candidate, surface.id);
    candidate.attachments = candidate.attachments.filter(
      (item) => placementKey(item.surface) !== key
    );
    candidate.floating = candidate.floating.filter(
      (item) => placementKey(item.surface) !== key
    );
    candidate.parked = candidate.parked.filter(
      (item) => placementKey(item) !== key
    );
  }

  /** Returns separately reserved selector rails to their panel-local renderer. */
  private gatherBars(candidate: PlacementSnapshot, panelId: string): void {
    const bars = placementNodes(candidate.root).filter(
      (node) => node.kind === 'panelBar' && node.panelId === panelId
    );
    bars.forEach((bar) => {
      candidate.root = removePlacementNode(candidate.root, bar.id);
    });
  }

  /** Allocates deterministic noncolliding split or surface identities. */
  private uniqueId(root: LayoutNode, prefix: string): string {
    let id = prefix,
      index = 1;
    while (placementNode(root, id)) id = `${prefix}-${index++}`;
    return id;
  }

  /** Pure candidate construction on defensive geometry copies. */
  private buildCandidate(operation: PlacementOperation): PlacementSnapshot {
    const candidate = this.exportSnapshot();
    if (operation.kind === 'floatingBounds') {
      if (
        !this.policies.floating ||
        !['move', 'resize'].includes(operation.action)
      )
        throw new Error('Floating bounds operation is unavailable');
      const item = candidate.floating.find(
        (item) => placementKey(item.surface) === placementKey(operation.surface)
      );
      if (!item) throw new Error('Surface has no floating placement');
      const previous = item.bounds;
      if (
        operation.action === 'move' &&
        (previous.width !== operation.bounds.width ||
          previous.height !== operation.bounds.height)
      )
        throw new Error('Moving cannot resize a floating surface');
      if (
        operation.action === 'resize' &&
        (previous.x !== operation.bounds.x || previous.y !== operation.bounds.y)
      )
        throw new Error('Resizing cannot move a floating surface');
      item.bounds = structuredClone(operation.bounds);
    } else if (operation.kind === 'move') {
      const source = placementNode(candidate.root, operation.sourceId);
      if (source?.kind === 'panelBar')
        throw new Error(
          'Move the owning panel instead of an independent selector rail'
        );
      if (source?.kind === 'surface' && source.surface.kind === 'panel')
        this.gatherBars(candidate, source.surface.id);
      candidate.root = moveLayoutNode(
        candidate.root,
        operation.sourceId,
        operation.targetId,
        operation.side,
        this.uniqueId(candidate.root, `split-${this.revision + 1}`)
      );
    } else if (operation.kind === 'resizeReset') {
      const node = placementNode(candidate.root, operation.nodeId);
      const original = placementNode(
        this.defaultSnapshot.root,
        operation.nodeId
      );
      if (
        node?.kind !== 'split' ||
        original?.kind !== 'split' ||
        !Number.isInteger(operation.index) ||
        !node.children[operation.index] ||
        !original.children[operation.index]
      )
        throw new Error('No host default for this split track');
      const track = node.children[operation.index];
      const originalTrack = original.children.find(
        (item) => item.node.id === track.node.id
      );
      if (!originalTrack)
        throw new Error('No host default for this split track');
      track.size = structuredClone(originalTrack.size);
      const next = node.children[operation.index + 1];
      const originalNext =
        next && original.children.find((item) => item.node.id === next.node.id);
      if (next && originalNext) next.size = structuredClone(originalNext.size);
    } else if (operation.kind === 'resize') {
      const node = placementNode(candidate.root, operation.nodeId);
      if (
        node?.kind !== 'split' ||
        !Number.isInteger(operation.index) ||
        !node.children[operation.index] ||
        !Number.isFinite(operation.pixels) ||
        operation.pixels < 0
      )
        throw new Error('Invalid split resize');
      const track = node.children[operation.index];
      if (operation.pairPixels !== undefined) {
        const next = node.children[operation.index + 1];
        const total = operation.pairPixels;
        if (!next || !Number.isFinite(total) || total < 0)
          throw new Error('Invalid adjacent resize extent');
        const minimum = Math.max(track.min, total - (next.max ?? Infinity));
        const maximum = Math.min(track.max ?? Infinity, total - next.min);
        if (minimum > maximum)
          throw new Error('Adjacent resize constraints cannot fit');
        const pixels = Math.max(minimum, Math.min(maximum, operation.pixels));
        track.size = {px: pixels};
        next.size = {px: total - pixels};
        return candidate;
      }
      track.size = {
        px: Math.max(
          track.min,
          Math.min(track.max ?? Infinity, operation.pixels)
        ),
      };
    } else if (operation.kind === 'place') {
      const {surface, placement} = operation;
      const previousId = this.nodeFor(surface);
      const key = placementKey(surface);
      const id =
        previousId ??
        this.identities.get(key) ??
        this.uniqueId(candidate.root, `${surface.kind}:${surface.id}`);
      this.detach(candidate, surface);
      if (placement.mode === 'parked')
        candidate.parked.push(structuredClone(surface));
      else if (placement.mode === 'floating') {
        if (!this.policies.floating) throw new Error('Floating is unavailable');
        candidate.floating.push({
          surface: structuredClone(surface),
          bounds: structuredClone(placement.bounds),
          ...(placement.returnPlacement
            ? {returnPlacement: structuredClone(placement.returnPlacement)}
            : {}),
        });
      } else if (placement.mode === 'attached') {
        candidate.attachments.push({
          surface: structuredClone(surface),
          target: structuredClone(placement.target),
          edge: placement.edge,
          placement: placement.placement,
          order: placement.order ?? 0,
        });
        candidate.attachments.sort(
          (a, b) =>
            a.order - b.order ||
            placementKey(a.surface).localeCompare(placementKey(b.surface))
        );
      } else
        candidate.root = insertPlacementNode(
          candidate.root,
          {id, kind: 'surface', surface: structuredClone(surface)},
          placement,
          this.uniqueId(candidate.root, `split-${this.revision + 1}`)
        );
    } else throw new Error('Unknown operation');
    return candidate;
  }
}
