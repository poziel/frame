import {
  computed,
  effectScope,
  markRaw,
  shallowReactive,
  shallowRef,
  watch,
} from 'vue';
import {PanelContainer} from './panelContainer';
import type {LayoutNode} from '../layout/layoutTree';
import type {LayoutSplitSide} from '../layout/layoutTreeMove';
import type {PlacementLayout, PlacementResult} from '../layout/placementLayout';
import type {CommandOptions} from '../commands/command';
import {assertPanelIdentity} from './panelTypes';
import {
  validatePanelSnapshot,
  type PanelPresentationSnapshot,
} from './panelSnapshot';

export type {PanelPresentationSnapshot} from './panelSnapshot';
import type {
  PanelContainerDefinition,
  PanelItemDefinition,
  PanelItemDestination,
  PanelRegistration,
} from './panelTypes';

/** Live item ownership; definitions and registration tokens survive transfers. */
interface PanelItemEntry {

  /** Stable generated command identity for this exact registration. */
  commandId: string;

  /** Releases only the command owned by this registration. */
  removeCommand?: () => void;

  /** Immutable contributed content definition. */
  definition: Readonly<PanelItemDefinition>;

  /** Current membership, or null while explicitly parked. */
  panelId: string | null;

  /** Per-item requested presentation. */
  visible: boolean;

  /** Per-item feature gate. */
  available: boolean;

  /** Current group parent, or root membership. */
  parentId: string | null;

  /** Ordered child identities for group registrations. */
  children: readonly string[];

  /** Retained section expansion preference. */
  collapsed: boolean;
}

/** Existing Frame services connected by the root during shell integration. */
export interface PanelRegistryServices {

  /** Effective Frame feature availability; a panel additionally has a local gate. */
  available?: (panelId: string) => boolean;

  /** Registers through the shared command system, returning exact cleanup. */
  registerCommand?: (command: CommandOptions) => () => void;
}

/**
 * Owns generic panel registrations and one Frame-wide item identity collection.
 * Position does not appear in membership. Removing a panel parks its items;
 * registration cleanup remains attached to the original item token after moves.
 */
export class PanelRegistry {

  /** One maximized panel per Frame, separate from preferred geometry. */
  private readonly maximizedId = shallowRef<string | null>(null);

  /** Current shell-local maximization projection. */
  readonly maximizedPanelId = computed(() => this.maximizedId.value);

  /** Shared placement authority; panel membership stores no geometry. */
  private readonly layout: PlacementLayout | undefined;

  /** Command ownership stays in Frame's existing command service. */
  private readonly services: PanelRegistryServices;

  /** Registered containers by host identity. */
  private readonly panels = shallowReactive(new Map<string, PanelContainer>());

  /** Content registrations, including explicitly parked ones. */
  private readonly content = shallowReactive(new Map<string, PanelItemEntry>());

  /** Ordered memberships; there is no secondary item registry in a panel. */
  private readonly order = shallowReactive(
    new Map<string, readonly string[]>()
  );

  /** Whether the registry can accept further registrations. */
  private disposed = false;

  /** Prevents observer callbacks from interrupting membership changes. */
  private mutating = false;

  /** Exact-registration cleanup deferred until the current mutation ends. */
  private readonly pendingCleanup = new Set<() => void>();

  /** Observers belong to the registry rather than a registering Vue component. */
  private readonly scope = effectScope(true);

  /** Placement and availability subscriptions for exact panel registrations. */
  private readonly releases = new Map<PanelContainer, () => void>();

  /** Last restored preferences, including currently absent registrations. */
  private restored: PanelPresentationSnapshot | undefined;

  /** Explicit host default, with no persistence side effects. */
  private defaults: PanelPresentationSnapshot | undefined;

  /** Restored identity preferences already consumed by live registrations. */
  private readonly appliedItems = new Set<string>();

  /** Panel preferences already consumed by live registrations. */
  private readonly appliedPanels = new Set<string>();

  /** Restored selections stay pending until their root registrations exist. */
  private readonly appliedSelections = new Set<string>();

  /** Readonly ordered panel collection. */
  readonly items = computed(() => Object.freeze([...this.panels.values()]));

  /** All registered items, including groups, descendants and parked entries. */
  readonly allItems = computed(() =>
    Object.freeze([...this.content.values()].map((entry) => entry.definition))
  );

  /** Creates an isolated registration collection without side effects. */
  constructor(layout?: PlacementLayout, services: PanelRegistryServices = {}) {
    this.layout = layout;
    this.services = services;
    this.scope.run(() =>
      watch(
        () => {
          const id = this.maximizedId.value;
          const panel = id ? this.panels.get(id) : undefined;
          return (
            !id ||
            !!(
              panel?.visible.value &&
              panel.canMaximize.value &&
              this.isPlaced(id)
            )
          );
        },
        (valid) => {
          if (!valid) this.maximizedId.value = null;
        },
        {flush: 'sync'}
      )
    );
  }

  /** Prevents a parked presentation from capturing the shell. */
  private isPlaced(id: string): boolean {
    return !!(
      this.layout?.nodeFor({kind: 'panel', id}) ||
      this.layout?.floating.value.some(
        (entry) => entry.surface.kind === 'panel' && entry.surface.id === id
      ) ||
      this.layout?.attachments.value.some(
        (entry) => entry.surface.kind === 'panel' && entry.surface.id === id
      )
    );
  }

  /** Registers a container after validating its complete selector configuration. */
  register(
    definition: PanelContainerDefinition
  ): PanelRegistration<PanelContainer> {
    assertPanelIdentity(definition.id);
    if (this.disposed || this.mutating || this.panels.has(definition.id))
      throw new Error('Panel is disposed or already registered');
    const seen = new Set<string>();
    for (const bar of definition.bars ?? []) {
      assertPanelIdentity(bar.id);
      if (
        seen.has(bar.id) ||
        (bar.edge !== undefined &&
          !['top', 'bottom', 'left', 'right'].includes(bar.edge)) ||
        (bar.display !== undefined &&
          !['icons', 'text', 'both'].includes(bar.display))
      )
        throw new Error('Invalid panel bars');
      seen.add(bar.id);
    }
    let controller: PanelContainer;
    controller = new PanelContainer(definition, {
      maximized: (id) => this.maximizedId.value === id,
      maximize: (id) => {
        if (this.disposed) return false;
        const panel = id ? this.panels.get(id) : undefined;
        if (
          id &&
          !(
            panel?.visible.value &&
            panel.canMaximize.value &&
            this.isPlaced(id)
          )
        )
          return false;
        this.maximizedId.value = id;
        return true;
      },
      available: () => this.services.available?.(definition.id) ?? true,
      move: (panel, targetId, side) => this.movePanel(panel, targetId, side),
      items: (id) =>
        Object.freeze(
          this.panels.get(id) === controller
            ? (this.order.get(id) ?? []).map(
                (itemId) => this.content.get(itemId)!.definition
              )
            : []
        ),
      registerItem: (panel, item) => this.registerItem(panel, item),
      selectable: (panelId, itemId) => this.selectable(panelId, itemId),
      rootItem: (panelId, itemId) => this.rootItem(panelId, itemId),
      setItemCollapsed: (panelId, itemId, value) =>
        this.updateItem(panelId, itemId, {collapsed: value}),
      setItemVisible: (panelId, itemId, value) =>
        this.updateItem(panelId, itemId, {visible: value}),
      setItemAvailable: (panelId, itemId, value) =>
        this.updateItem(panelId, itemId, {available: value}),
    });
    this.order.set(controller.id, []);
    this.panels.set(controller.id, controller);
    const detach = this.layout?.registerSurface(
      {kind: 'panel', id: controller.id},
      {
        visible: () =>
          controller.visible.value ||
          controller.bars.items.value.some(
            (bar) => bar.available.value && bar.visible.value
          ),
        available: () => controller.available.value,
        allows: (action) => controller.permissions[action] !== false,
      }
    );
    const stop = this.scope.run(() =>
      watch(
        controller.available,
        (available) => {
          if (!available) controller.close();
          this.layout?.invalidate();
        },
        {flush: 'sync'}
      )
    )!;
    this.releases.set(controller, () => {
      stop();
      detach?.();
    });
    this.applyRestored();
    if (
      definition.placement &&
      this.layout &&
      !this.layout.nodeFor({kind: 'panel', id: controller.id})
    ) {
      const placed = this.layout.initialize(
        {kind: 'panel', id: controller.id},
        definition.placement
      );
      if (!placed.ok) {
        this.remove(controller.id);
        throw new Error(placed.reason);
      }
    }
    const remove = () =>
      this.cleanup(() => {
        if (this.panels.get(controller.id) === controller)
          this.remove(controller.id, {parkItems: true});
      });
    return Object.assign(remove, {controller});
  }

  /** Reads a registered panel without taking ownership. */
  get(id: string): PanelContainer | undefined {
    return this.panels.get(id);
  }

  /** Reads registered content even while parked after panel removal. */
  getItem(id: string): Readonly<PanelItemDefinition> | undefined {
    return this.content.get(id)?.definition;
  }

  /** Resolves current membership; parked items deliberately have no owner. */
  getItemPanel(id: string): PanelContainer | undefined {
    const panelId = this.content.get(id)?.panelId;
    return panelId === null || panelId === undefined
      ? undefined
      : this.panels.get(panelId);
  }

  /** Returns the root owning a leaf/group within one panel. */
  private rootItem(panelId: string, id: string): string | undefined {
    let entry = this.content.get(id);
    if (!entry || entry.panelId !== panelId) return undefined;
    while (entry.parentId) {
      const parent = this.content.get(entry.parentId);
      if (!parent) return undefined;
      entry = parent;
    }
    return entry.definition.id;
  }

  /** Requires current visibility and availability of every ancestor. */
  private selectable(panelId: string, id: string): boolean {
    const entry = this.content.get(id);
    return (
      !!entry &&
      entry.panelId === panelId &&
      entry.visible &&
      entry.available &&
      (!entry.parentId || this.selectable(panelId, entry.parentId))
    );
  }

  /** Opening may reveal hidden content but must respect ancestor availability. */
  private canOpen(panelId: string, id: string): boolean {
    const entry = this.content.get(id);
    return (
      !!entry &&
      entry.panelId === panelId &&
      entry.available &&
      (!entry.parentId || this.canOpen(panelId, entry.parentId))
    );
  }

  /** User movement combines global, both-panel and per-item restrictions. */
  canRequestItemMove(id: string, destination: PanelItemDestination): boolean {
    const item = this.content.get(id),
      source = this.getItemPanel(id),
      target = this.get(destination.panelId);
    if (
      this.disposed ||
      this.mutating ||
      !item ||
      !source?.available.value ||
      !target?.available.value ||
      !target.acceptsItems ||
      !this.layout ||
      !this.canOpen(source.id, id)
    )
      return false;
    if (destination.parentId) {
      const parent = this.content.get(destination.parentId);
      if (
        !parent ||
        parent.panelId !== target.id ||
        parent.definition.children === undefined ||
        this.descendants(id).includes(destination.parentId) ||
        destination.parentId === id
      )
        return false;
    }
    const destinationIds = destination.parentId
      ? this.content.get(destination.parentId)!.children
      : this.order.get(target.id)!;
    if (
      destination.before !== undefined &&
      !destinationIds.includes(destination.before)
    )
      return false;
    const action = source === target ? 'reorder' : 'moveItems';
    if (
      !this.layout.can(action) ||
      source.permissions[action] === false ||
      target.permissions[action] === false ||
      (action === 'moveItems'
        ? item.definition.movable === false
        : item.definition.reorderable === false)
    )
      return false;
    return true;
  }

  /** Commits user item movement after repeating current preview validation. */
  requestItemMove(id: string, destination: PanelItemDestination): boolean {
    return (
      this.canRequestItemMove(id, destination) && this.moveItem(id, destination)
    );
  }

  /** Looks up generated command identity without tying it to current placement. */
  getItemCommand(id: string): string | undefined {
    return this.content.get(id)?.commandId;
  }

  /** Exports current presentation plus dormant restored references as plain data. */
  exportState(): PanelPresentationSnapshot {
    const items = new Map(
      this.restored?.items.map((state) => [state.id, structuredClone(state)]) ??
        []
    );
    for (const entry of this.content.values())
      items.set(entry.definition.id, {
        id: entry.definition.id,
        panelId: entry.panelId,
        parentId: entry.parentId,
        children: [...entry.children],
        visible: entry.visible,
        collapsed: entry.collapsed,
      });
    const panels = new Map(
      this.restored?.panels.map((state) => [
        state.id,
        structuredClone(state),
      ]) ?? []
    );
    for (const panel of this.panels.values()) {
      const dormant = panels.get(panel.id);
      const roots = [...this.order.get(panel.id)!];
      const savedOrder = dormant?.items ?? [];
      for (let at = savedOrder.length - 1; at >= 0; at--) {
        const id = savedOrder[at]!;
        if (this.content.has(id) || roots.includes(id)) continue;
        const next = savedOrder
          .slice(at + 1)
          .find((next) => roots.includes(next));
        roots.splice(next ? roots.indexOf(next) : roots.length, 0, id);
      }
      const bars = new Map(
        dormant?.bars.map((state) => [state.id, state]) ?? []
      );
      for (const bar of panel.bars.items.value)
        bars.set(bar.id, bar.exportState());
      const presentation = panel.presentationState();
      if (dormant && !this.appliedSelections.has(panel.id))
        presentation.selectedItemId = dormant.selectedItemId;
      panels.set(panel.id, {
        id: panel.id,
        ...presentation,
        items: roots,
        bars: [...bars.values()],
      });
    }
    // A parked registration has no live container; preserve that distinction.
    for (const panel of panels.values())
      panel.items = panel.items.filter(
        (id) =>
          items.get(id)?.panelId === panel.id &&
          items.get(id)?.parentId === null
      );
    for (const item of items.values())
      item.children = item.children.filter(
        (id) => items.get(id)?.parentId === item.id
      );
    return {
      version: 1,
      panels: [...panels.values()],
      items: [...items.values()],
    };
  }

  /** Validates schema, hierarchy and current immutable content constraints. */
  validateState(value: unknown): string[] {
    const errors = validatePanelSnapshot(value);
    if (errors.length) return errors;
    const state = value as PanelPresentationSnapshot;
    for (const item of state.items) {
      const entry = this.content.get(item.id);
      if (entry?.definition.component && item.children.length)
        errors.push('A component cannot own child items');
      if (
        item.panelId &&
        this.panels.get(item.panelId)?.acceptsItems === false &&
        entry?.panelId !== item.panelId
      )
        errors.push('Panel rejects transferred items');
    }
    for (const panel of state.panels) {
      const current = this.panels.get(panel.id);
      for (const bar of panel.bars)
        for (const separator of bar.separators)
          if (
            current?.items.value.some((item) => item.id === separator.id) &&
            !state.items.some(
              (item) => item.id === separator.id && item.panelId !== panel.id
            )
          )
            errors.push('Separator collides with a registered root');
    }
    return errors;
  }

  /** Restores only validated requested state; feature grants remain host-owned. */
  restoreState(value: unknown): boolean {
    if (this.disposed || this.mutating || this.validateState(value).length)
      return false;
    const snapshot = structuredClone(value as PanelPresentationSnapshot);
    return this.mutate(() => {
      this.maximizedId.value = null;
      this.restored = snapshot;
      this.appliedItems.clear();
      this.appliedPanels.clear();
      this.appliedSelections.clear();
      this.applyRestored();
      return true;
    });
  }

  /** Captures or replaces the explicit host default without writing storage. */
  setDefault(value: unknown = this.exportState()): boolean {
    if (this.disposed || this.validateState(value).length) return false;
    this.defaults = structuredClone(value as PanelPresentationSnapshot);
    return true;
  }

  /** Restores the explicit host default using the same atomic decoder. */
  reset(): boolean {
    return this.defaults ? this.restoreState(this.defaults) : false;
  }

  /** Applies deferred references when their registrations arrive, once per ID. */
  private applyRestored(): void {
    if (!this.restored) return;
    for (const state of this.restored.items) {
      const entry = this.content.get(state.id);
      if (!entry || this.appliedItems.has(state.id)) continue;
      if (entry.parentId && entry.parentId !== state.parentId) {
        const old = this.content.get(entry.parentId);
        if (old) old.children = old.children.filter((id) => id !== state.id);
      }
      for (const [panelId, order] of this.order)
        this.order.set(
          panelId,
          order.filter((id) => id !== state.id)
        );
      entry.panelId = state.panelId;
      entry.parentId = state.parentId;
      entry.children = [
        ...state.children,
        ...entry.children.filter(
          (id) => !this.restored!.items.some((item) => item.id === id)
        ),
      ];
      entry.visible = state.visible;
      entry.collapsed = state.collapsed;
      this.appliedItems.add(state.id);
    }
    for (const panel of this.panels.values()) {
      const state = this.restored.panels.find((item) => item.id === panel.id);
      if (!state) continue;
      const current = [...(this.order.get(panel.id) ?? [])];
      const restoredRoots = state.items.filter(
        (id) =>
          this.content.get(id)?.panelId === panel.id &&
          this.content.get(id)?.parentId === null
      );
      for (let at = restoredRoots.length - 1; at >= 0; at--) {
        const id = restoredRoots[at]!;
        if (current.includes(id)) continue;
        const next = restoredRoots
          .slice(at + 1)
          .find((next) => current.includes(next));
        current.splice(next ? current.indexOf(next) : current.length, 0, id);
      }
      this.order.set(panel.id, current);
      if (!this.appliedPanels.has(panel.id)) {
        panel.bars.restoreState(state.bars);
        panel.restorePresentation(state);
        this.appliedPanels.add(panel.id);
      }
      if (
        !this.appliedSelections.has(panel.id) &&
        (state.selectedItemId === null ||
          panel.items.value.some((item) => item.id === state.selectedItemId))
      ) {
        if (state.selectedItemId) panel.select(state.selectedItemId);
        this.appliedSelections.add(panel.id);
      }
      if (state.selectedItemId !== null) panel.repairSelection();
    }
  }

  /** Delegates placement after validating exact registration and availability. */
  private movePanel(
    panel: PanelContainer,
    targetId: string,
    side: LayoutSplitSide
  ): PlacementResult {
    if (this.disposed || this.panels.get(panel.id) !== panel)
      return {
        ok: false,
        code: 'disposed',
        reason: 'Panel registration has ended',
      };
    if (!panel.available.value)
      return {ok: false, code: 'unavailable', reason: 'Panel is unavailable'};
    if (!this.layout)
      return {
        ok: false,
        code: 'invalid-layout',
        reason: 'Panel registry has no placement owner',
      };
    let sourceId: string | undefined;
    let blockedTarget = false;
    const visit = (node: LayoutNode) => {
      if (node.kind === 'surface' && node.surface.kind === 'panel') {
        if (node.surface.id === panel.id) sourceId = node.id;
        if (
          node.id === targetId &&
          !this.panels.get(node.surface.id)?.available.value
        )
          blockedTarget = true;
      }
      if (node.kind === 'split')
        node.children.forEach((child) => visit(child.node));
    };
    visit(this.layout.root.value);
    if (blockedTarget)
      return {
        ok: false,
        code: 'unavailable',
        reason: 'Target panel is unavailable',
      };
    if (!sourceId)
      return {
        ok: false,
        code: 'invalid-layout',
        reason: 'Panel has no reserved placement',
      };
    return this.layout.apply({kind: 'move', sourceId, targetId, side});
  }

  /** Transfers or reorders a item after validating all destination constraints. */
  moveItem(id: string, destination: PanelItemDestination): boolean {
    if (this.mutating) return false;
    const entry = this.content.get(id),
      target = this.panels.get(destination.panelId);
    const source = entry?.panelId ? this.panels.get(entry.panelId) : undefined;
    if (
      this.disposed ||
      !entry ||
      !target?.available.value ||
      !target.acceptsItems ||
      !entry.available ||
      (source && !source.available.value)
    )
      return false;
    const parent = destination.parentId
      ? this.content.get(destination.parentId)
      : undefined;
    if (
      destination.parentId &&
      (!parent ||
        parent.panelId !== target.id ||
        !parent.definition.children ||
        this.descendants(id).includes(destination.parentId))
    )
      return false;
    const targetOrder = [
      ...(parent ? parent.children : this.order.get(target.id)!),
    ];
    if (
      destination.before !== undefined &&
      !targetOrder.includes(destination.before)
    )
      return false;
    if (
      entry.panelId === target.id &&
      entry.parentId === (destination.parentId ?? null) &&
      destination.before === id
    )
      return true;
    const oldParent = entry.parentId
      ? this.content.get(entry.parentId)
      : undefined;
    const sourceIndex = source ? this.order.get(source.id)!.indexOf(id) : 0;
    return this.mutate(() => {
      if (oldParent)
        oldParent.children = oldParent.children.filter(
          (itemId) => itemId !== id
        );
      else if (source) {
        this.order.set(
          source.id,
          this.order.get(source.id)!.filter((itemId) => itemId !== id)
        );
        if (source !== target) source.bars.forget(id);
      }
      const next = [...(parent ? parent.children : this.order.get(target.id)!)];
      const index =
        destination.before === undefined
          ? next.length
          : next.indexOf(destination.before);
      next.splice(index, 0, id);
      for (const itemId of this.descendants(id))
        this.content.get(itemId)!.panelId = target.id;
      entry.parentId = destination.parentId ?? null;
      if (parent) parent.children = next;
      else this.order.set(target.id, next);
      source?.repairSelection(sourceIndex);
      if (destination.activate !== false) target.open(id);
      return true;
    });
  }

  /** Removes an empty panel, or explicitly parks its caller-owned content. */
  remove(id: string, options: {parkItems?: boolean} = {}): boolean {
    if (this.mutating) return false;
    const panel = this.panels.get(id);
    if (!panel) return false;
    const ids = this.order.get(id)!;
    if (ids.length && !options.parkItems) return false;
    return this.mutate(() => {
      for (const root of ids)
        for (const itemId of this.descendants(root))
          this.content.get(itemId)!.panelId = null;
      this.order.delete(id);
      this.panels.delete(id);
      this.releases.get(panel)?.();
      this.releases.delete(panel);
      panel.dispose();
      return true;
    });
  }

  /** Releases framework presentations and registrations, never host services. */
  dispose(): void {
    if (this.mutating) {
      this.pendingCleanup.add(() => this.dispose());
      return;
    }
    if (this.disposed) return;
    this.mutate(() => {
      this.disposed = true;
      this.maximizedId.value = null;
      this.panels.forEach((panel) => panel.dispose());
      this.panels.clear();
      this.releases.forEach((release) => release());
      this.releases.clear();
      this.scope.stop();
      this.content.forEach((entry) => entry.removeCommand?.());
      this.content.clear();
      this.order.clear();
      this.restored = undefined;
      this.defaults = undefined;
      this.appliedItems.clear();
      this.appliedPanels.clear();
      this.appliedSelections.clear();
    });
  }

  /** Lists a group and all current descendants in stable traversal order. */
  private descendants(id: string): string[] {
    const entry = this.content.get(id);
    return entry
      ? [id, ...entry.children.flatMap((child) => this.descendants(child))]
      : [];
  }

  /** Registers a validated hierarchy atomically with exact original tokens. */
  private registerItem(
    panel: PanelContainer,
    input: PanelItemDefinition
  ): () => void {
    if (this.disposed || this.mutating || this.panels.get(panel.id) !== panel)
      throw new Error('Invalid panel registration');
    if (
      panel.bars.items.value.some((bar) =>
        bar.separators.value.some((separator) => separator.id === input.id)
      )
    )
      throw new Error('Panel item ID collides with a panel selector separator');
    const pending = new Map<string, PanelItemEntry>();
    const visiting = new Set<PanelItemDefinition>();
    const copy = (
      item: PanelItemDefinition,
      parentId: string | null
    ): PanelItemEntry => {
      assertPanelIdentity(item.id);
      if (
        this.content.has(item.id) ||
        pending.has(item.id) ||
        visiting.has(item) ||
        typeof item.label !== 'string' ||
        !!item.component === Array.isArray(item.children)
      )
        throw new Error(
          'Panel items require unique IDs and exactly one component or children'
        );
      if (
        item.component &&
        this.restored?.items.some(
          (state) => state.id === item.id && state.children.length > 0
        )
      )
        throw new Error(
          'Restored group identity cannot register component content'
        );
      visiting.add(item);
      for (const name of ['showHeader', 'padding', 'maximizable'] as const)
        if (item[name] !== undefined && typeof item[name] !== 'boolean')
          throw new Error(`Invalid item ${name}`);
      for (const key of Object.keys(item.fixed ?? {}))
        if (!['top', 'bottom', 'left', 'right'].includes(key))
          throw new Error('Invalid fixed item edge');
      for (const region of Object.values(item.fixed ?? {}))
        if (
          !region?.component ||
          (region.padding !== undefined && typeof region.padding !== 'boolean')
        )
          throw new Error('Invalid fixed item content');
      let entry: PanelItemEntry;
      const definition = Object.freeze({
        ...item,
        get label() {
          return item.label;
        },
        get actions() {
          return item.actions;
        },
        get showHeader() {
          return item.showHeader;
        },
        get titleColor() {
          return item.titleColor;
        },
        get iconColor() {
          return item.iconColor;
        },
        get padding() {
          return item.padding;
        },
        get maximizable() {
          return item.maximizable;
        },
        fixed: item.fixed
          ? Object.freeze(
              Object.fromEntries(
                Object.entries(item.fixed).map(([edge, region]) => [
                  edge,
                  Object.freeze({
                    ...region,
                    component: markRaw(region!.component),
                  }),
                ])
              )
            )
          : undefined,
        get visible() {
          return entry.visible;
        },
        get available() {
          return entry.available;
        },
        get collapsed() {
          return entry.collapsed;
        },
        component: item.component ? markRaw(item.component) : undefined,
        get children() {
          return item.component
            ? undefined
            : Object.freeze(
                entry.children.flatMap((id) => {
                  const child =
                    pending.get(id)?.definition ??
                    thisRegistry.content.get(id)?.definition;
                  return child ? [child] : [];
                })
              );
        },
      }) as Readonly<PanelItemDefinition>;
      entry = shallowReactive({
        commandId: `frame.items.open.${encodeURIComponent(item.id)}`,
        definition,
        panelId: panel.id as string | null,
        parentId,
        children: [] as readonly string[],
        visible: item.visible !== false,
        available: item.available !== false,
        collapsed: item.collapsed === true,
      });
      pending.set(item.id, entry);
      if (item.children)
        entry.children = Array.from(
          item.children,
          (child) => copy(child, item.id).definition.id
        );
      visiting.delete(item);
      return entry;
    };
    const thisRegistry = this;
    const root = copy(input, null);
    const installed: PanelItemEntry[] = [];
    try {
      for (const entry of pending.values()) {
        entry.removeCommand = this.services.registerCommand?.({
          id: entry.commandId,
          label: entry.definition.label,
          scope: 'frame',
          feature: () =>
            this.getItemPanel(entry.definition.id)?.featureId ?? 'shell',
          enabled: () =>
            !this.disposed &&
            this.content.get(entry.definition.id) === entry &&
            entry.panelId !== null &&
            this.canOpen(entry.panelId, entry.definition.id) &&
            !!this.panels.get(entry.panelId)?.available.value,
          run: () => {
            if (
              entry.panelId &&
              this.content.get(entry.definition.id) === entry
            )
              this.panels.get(entry.panelId)?.open(entry.definition.id);
          },
        });
        installed.push(entry);
      }
      if (
        this.disposed ||
        this.panels.get(panel.id) !== panel ||
        [...pending.keys()].some((id) => this.content.has(id))
      )
        throw new Error('Registration changed during command installation');
    } catch (error) {
      installed.forEach((entry) => entry.removeCommand?.());
      throw error;
    }
    for (const [id, entry] of pending) this.content.set(id, entry);
    // Definitions resolve current membership, never the registration-time copy.
    pending.clear();
    this.order.set(panel.id, [
      ...this.order.get(panel.id)!,
      root.definition.id,
    ]);
    this.applyRestored();
    if (
      this.restored?.panels.find((state) => state.id === panel.id)
        ?.selectedItemId !== null
    )
      panel.repairSelection();
    const tokens = [...installed];
    return () =>
      this.cleanup(() =>
        this.mutate(() => {
          const affected = new Set<PanelContainer>();
          for (const entry of tokens) {
            const id = entry.definition.id;
            if (this.content.get(id) !== entry) continue;
            const owner = this.getItemPanel(id);
            if (owner) {
              affected.add(owner);
              owner.bars.forget(id);
            }
            if (entry.parentId) {
              const parent = this.content.get(entry.parentId);
              if (parent)
                parent.children = parent.children.filter(
                  (child) => child !== id
                );
            } else if (owner)
              this.order.set(
                owner.id,
                this.order.get(owner.id)!.filter((child) => child !== id)
              );
            // Independently registered children outlive the contributed group.
            for (const child of entry.children) {
              const orphan = this.content.get(child);
              if (orphan && !tokens.includes(orphan)) {
                orphan.parentId = null;
                if (owner) {
                  this.order.set(owner.id, [
                    ...this.order.get(owner.id)!,
                    child,
                  ]);
                } else orphan.panelId = null;
              }
            }
            this.content.delete(id);
            entry.removeCommand?.();
          }
          affected.forEach((owner) => owner.repairSelection());
        })
      );
  }

  /** Defers disposer requests without losing their original ownership checks. */
  private cleanup(operation: () => void): void {
    if (this.mutating) this.pendingCleanup.add(operation);
    else operation();
  }

  /** Completes membership changes before running observer-requested cleanup. */
  private mutate<T>(operation: () => T): T {
    this.mutating = true;
    try {
      return operation();
    } finally {
      this.mutating = false;
      const pending = [...this.pendingCleanup];
      this.pendingCleanup.clear();
      pending.forEach((cleanup) => cleanup());
    }
  }

  /** Updates presentation flags and repairs affected panel selection. */
  private updateItem(
    panelId: string,
    itemId: string,
    patch: Partial<Pick<PanelItemEntry, 'visible' | 'available' | 'collapsed'>>
  ): boolean {
    const entry = this.content.get(itemId);
    if (
      this.disposed ||
      !entry ||
      entry.panelId !== panelId ||
      (patch.visible === true && !this.canOpen(panelId, itemId))
    )
      return false;
    Object.assign(entry, patch);
    if (patch.visible === true) {
      entry.collapsed = false;
      let parentId = entry.parentId;
      while (parentId) {
        const parent = this.content.get(parentId)!;
        parent.visible = true;
        parent.collapsed = false;
        parentId = parent.parentId;
      }
    }
    const panel = this.panels.get(panelId)!;
    panel.repairSelection(
      Math.max(0, this.order.get(panelId)!.indexOf(itemId))
    );
    return true;
  }
}
