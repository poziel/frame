import {computed, shallowRef, type ComputedRef, type ShallowRef} from 'vue';
import {validateLayoutTree, type LayoutNode} from './layoutTree';
import {moveLayoutNode, type LayoutSplitSide} from './layoutTreeMove';

/** Explicit reserved-space relocation, optionally guarded by a drag revision. */
export interface PlacementMove {

  /** Operation discriminant. */
  kind: 'move';

  /** Stable source layout node. */
  sourceId: string;

  /** Stable target layout node. */
  targetId: string;

  /** Requested target side. */
  side: LayoutSplitSide;

  /** Reject a stale preview rather than committing it. */
  revision?: number;
}

/** Success or useful denial without partial mutation. */
export type PlacementResult =
  | {ok: true; revision: number}
  | {
      ok: false;
      code:
        | 'disposed'
        | 'stale'
        | 'unavailable'
        | 'permission-denied'
        | 'target-rejected'
        | 'invalid-layout';
      reason: string;
    };

/** Live host policies, never serialized with layout data. */
export interface PlacementPolicies {

  /** Global user interaction grants; omitted grants are false. */
  user?: {move?: boolean};

  /** Availability of each participating node, resolved through registries. */
  available?: (nodeId: string) => boolean;

  /** Restrictive source/target user policy. */
  allows?: (nodeId: string, action: 'move') => boolean;

  /** Structural target acceptance, also enforced for trusted host calls. */
  accepts?: (operation: PlacementMove) => boolean;
}

/** Freezes owned JSON geometry so readonly projections cannot be mutated. */
function freezeNode<T>(value: T): T {
  if (value && typeof value === 'object') {
    Object.values(value).forEach((child) => freezeNode(child));
    Object.freeze(value);
  }
  return value;
}

/**
 * Owns one reserved placement tree and its atomic mutation revision. Host and
 * user operations share validation and candidate construction. This owner is
 * integrated into Frame only when its renderer/registries can use it as the
 * single placement authority; it never synchronizes another layout store.
 */
export class PlacementLayout {

  /** Internally writable immutable tree snapshot. */
  private readonly state: ShallowRef<LayoutNode>;

  /** Current host policy references, evaluated again on every commit. */
  private readonly policies: PlacementPolicies;

  /** Increments only after successful mutation. */
  private currentRevision = 0;

  /** Whether this owner can still accept mutations. */
  private disposed = false;

  /** Prevents policy callbacks from recursively committing another operation. */
  private committing = false;

  /** Readonly reactive tree; every nested object is frozen. */
  readonly root: ComputedRef<LayoutNode>;

  /** Validates and takes ownership of a defensive copy of host geometry. */
  constructor(root: LayoutNode, policies: PlacementPolicies = {}) {
    const errors = validateLayoutTree(root);
    if (errors.length) throw new Error(errors.join('; '));
    this.state = shallowRef(freezeNode(structuredClone(root)));
    this.root = computed(() => this.state.value);
    this.policies = policies;
  }

  /** Revision used to guard pending UI previews. */
  get revision(): number {
    return this.currentRevision;
  }

  /** Returns independent plain data; caller changes cannot mutate live state. */
  snapshot(): LayoutNode {
    return structuredClone(this.state.value);
  }

  /** Applies a trusted host operation, bypassing user interaction locks. */
  apply(operation: PlacementMove): PlacementResult {
    return this.commit(operation, false);
  }

  /** Requests a user operation with global, source and target policies. */
  request(operation: PlacementMove): PlacementResult {
    return this.commit(operation, true);
  }

  /** Prevents new operations; reactive state remains readable for teardown. */
  dispose(): void {
    this.disposed = true;
  }

  /** Validates current policies and publishes exactly one owned candidate. */
  private commit(operation: PlacementMove, user: boolean): PlacementResult {
    if (this.committing)
      return {
        ok: false,
        code: 'stale',
        reason: 'Another operation is being validated',
      };
    if (this.disposed)
      return {ok: false, code: 'disposed', reason: 'Layout is disposed'};
    if (
      operation.revision !== undefined &&
      operation.revision !== this.currentRevision
    ) {
      return {ok: false, code: 'stale', reason: 'Layout changed after preview'};
    }
    if (operation.kind !== 'move')
      return {ok: false, code: 'invalid-layout', reason: 'Unknown operation'};
    this.committing = true;
    try {
      if (
        this.policies.available &&
        (!this.policies.available(operation.sourceId) ||
          !this.policies.available(operation.targetId))
      ) {
        return {
          ok: false,
          code: 'unavailable',
          reason: 'Source or target is unavailable',
        };
      }
      if (
        user &&
        (!this.policies.user?.move ||
          (this.policies.allows &&
            (!this.policies.allows(operation.sourceId, 'move') ||
              !this.policies.allows(operation.targetId, 'move'))))
      ) {
        return {
          ok: false,
          code: 'permission-denied',
          reason: 'Movement is not permitted',
        };
      }
      if (this.policies.accepts && !this.policies.accepts(operation)) {
        return {
          ok: false,
          code: 'target-rejected',
          reason: 'Target does not accept this operation',
        };
      }
      if (this.disposed)
        return {
          ok: false,
          code: 'disposed',
          reason: 'Layout was disposed during validation',
        };
      const ids = new Set<string>();
      function collect(node: LayoutNode): void {
        ids.add(node.id);
        if (node.kind === 'split')
          node.children.forEach((child) => collect(child.node));
      }
      collect(this.state.value);
      let index = this.currentRevision + 1;
      while (ids.has(`split-${index}`)) index++;
      const candidate = moveLayoutNode(
        this.state.value,
        operation.sourceId,
        operation.targetId,
        operation.side,
        `split-${index}`
      );
      this.currentRevision++;
      this.state.value = freezeNode(candidate);
      return {ok: true, revision: this.currentRevision};
    } catch (error) {
      return {
        ok: false,
        code: 'invalid-layout',
        reason:
          error instanceof Error ? error.message : 'Invalid layout operation',
      };
    } finally {
      this.committing = false;
    }
  }
}
