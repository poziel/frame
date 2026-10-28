import {computed, markRaw, shallowReactive} from 'vue';
import {PanelContainer} from './panelContainer';
import type {LayoutNode} from '../layout/layoutTree';
import type {LayoutSplitSide} from '../layout/layoutTreeMove';
import type {PlacementLayout, PlacementResult} from '../layout/placementLayout';
import type {CommandOptions} from '../commands/command';
import {assertPanelIdentity} from './panelTypes';
import type {
  PanelContainerDefinition,
  PanelViewDefinition,
  PanelViewDestination,
  PanelRegistration,
} from './panelTypes';

/** Live view ownership; definitions and registration tokens survive transfers. */
interface PanelViewEntry {

  /** Stable generated command identity for this exact registration. */
  commandId: string;

  /** Releases only the command owned by this registration. */
  removeCommand?: () => void;

  /** Immutable contributed content definition. */
  definition: Readonly<PanelViewDefinition>;

  /** Current membership, or null while explicitly parked. */
  panelId: string | null;

  /** Per-view requested presentation. */
  visible: boolean;

  /** Per-view feature gate. */
  available: boolean;
}

/** Existing Frame services connected by the root during shell integration. */
export interface PanelRegistryServices {

  /** Registers through the shared command system, returning exact cleanup. */
  registerCommand?: (command: CommandOptions) => () => void;
}

/**
 * Owns generic panel registrations and one Frame-wide view identity collection.
 * Position does not appear in membership. Removing a panel parks its views;
 * registration cleanup remains attached to the original view token after moves.
 */
export class PanelRegistry {

  /** Shared placement authority; panel membership stores no geometry. */
  private readonly layout: PlacementLayout | undefined;

  /** Command ownership stays in Frame's existing command service. */
  private readonly services: PanelRegistryServices;

  /** Registered containers by host identity. */
  private readonly panels = shallowReactive(new Map<string, PanelContainer>());

  /** Content registrations, including explicitly parked ones. */
  private readonly content = shallowReactive(new Map<string, PanelViewEntry>());

  /** Ordered memberships; there is no secondary view registry in a panel. */
  private readonly order = shallowReactive(
    new Map<string, readonly string[]>()
  );

  /** Whether the registry can accept further registrations. */
  private disposed = false;

  /** Prevents observer callbacks from interrupting membership changes. */
  private mutating = false;

  /** Exact-registration cleanup deferred until the current mutation ends. */
  private readonly pendingCleanup = new Set<() => void>();

  /** Readonly ordered panel collection. */
  readonly items = computed(() => Object.freeze([...this.panels.values()]));

  /** Creates an isolated registration collection without side effects. */
  constructor(layout?: PlacementLayout, services: PanelRegistryServices = {}) {
    this.layout = layout;
    this.services = services;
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
      move: (panel, targetId, side) => this.movePanel(panel, targetId, side),
      views: (id) =>
        Object.freeze(
          this.panels.get(id) === controller
            ? (this.order.get(id) ?? []).map(
                (viewId) => this.content.get(viewId)!.definition
              )
            : []
        ),
      registerView: (panel, view) => this.registerView(panel, view),
      selectable: (panelId, viewId) => {
        const entry = this.content.get(viewId);
        return (
          !!entry &&
          entry.panelId === panelId &&
          entry.available &&
          entry.visible
        );
      },
      setViewVisible: (panelId, viewId, value) =>
        this.updateView(panelId, viewId, {visible: value}),
      setViewAvailable: (panelId, viewId, value) =>
        this.updateView(panelId, viewId, {available: value}),
    });
    this.order.set(controller.id, []);
    this.panels.set(controller.id, controller);
    const remove = () =>
      this.cleanup(() => {
        if (this.panels.get(controller.id) === controller)
          this.remove(controller.id, {parkViews: true});
      });
    return Object.assign(remove, {controller});
  }

  /** Reads a registered panel without taking ownership. */
  get(id: string): PanelContainer | undefined {
    return this.panels.get(id);
  }

  /** Reads registered content even while parked after panel removal. */
  getView(id: string): Readonly<PanelViewDefinition> | undefined {
    return this.content.get(id)?.definition;
  }

  /** Looks up generated command identity without tying it to current placement. */
  getViewCommand(id: string): string | undefined {
    return this.content.get(id)?.commandId;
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
    let externalBar = false;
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
      if (node.kind === 'panelViewBar' && node.panelId === panel.id)
        externalBar = true;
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
    if (!sourceId || externalBar)
      return {
        ok: false,
        code: 'invalid-layout',
        reason: externalBar
          ? 'External selector movement requires a linked placement transaction'
          : 'Panel has no reserved placement',
      };
    return this.layout.apply({kind: 'move', sourceId, targetId, side});
  }

  /** Transfers or reorders a view after validating all destination constraints. */
  moveView(id: string, destination: PanelViewDestination): boolean {
    if (this.mutating) return false;
    const entry = this.content.get(id),
      target = this.panels.get(destination.panelId);
    const source = entry?.panelId ? this.panels.get(entry.panelId) : undefined;
    if (
      this.disposed ||
      !entry ||
      !target?.available.value ||
      !entry.available ||
      (source && !source.available.value)
    )
      return false;
    const targetOrder = [...this.order.get(target.id)!];
    if (
      destination.before !== undefined &&
      !targetOrder.includes(destination.before)
    )
      return false;
    if (entry.panelId === target.id && destination.before === id) return true;
    const sourceIndex = source ? this.order.get(source.id)!.indexOf(id) : 0;
    return this.mutate(() => {
      if (source) {
        this.order.set(
          source.id,
          this.order.get(source.id)!.filter((viewId) => viewId !== id)
        );
        if (source !== target) source.bars.forget(id);
      }
      const next = [...this.order.get(target.id)!];
      const index =
        destination.before === undefined
          ? next.length
          : next.indexOf(destination.before);
      next.splice(index, 0, id);
      entry.panelId = target.id;
      this.order.set(target.id, next);
      source?.repairSelection(sourceIndex);
      if (destination.activate !== false) target.open(id);
      return true;
    });
  }

  /** Removes an empty panel, or explicitly parks its caller-owned content. */
  remove(id: string, options: {parkViews?: boolean} = {}): boolean {
    if (this.mutating) return false;
    const panel = this.panels.get(id);
    if (!panel) return false;
    const ids = this.order.get(id)!;
    if (ids.length && !options.parkViews) return false;
    return this.mutate(() => {
      for (const viewId of ids) this.content.get(viewId)!.panelId = null;
      this.order.delete(id);
      this.panels.delete(id);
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
      this.panels.forEach((panel) => panel.dispose());
      this.panels.clear();
      this.content.forEach((entry) => entry.removeCommand?.());
      this.content.clear();
      this.order.clear();
    });
  }

  /** Registers one global view token and returns identity-safe cleanup. */
  private registerView(
    panel: PanelContainer,
    input: PanelViewDefinition
  ): () => void {
    assertPanelIdentity(input.id);
    if (
      this.disposed ||
      this.mutating ||
      this.panels.get(panel.id) !== panel ||
      this.content.has(input.id)
    )
      throw new Error('Invalid or duplicate view registration');
    if (!input.component) throw new Error('A panel view requires a component');
    let entry: PanelViewEntry;
    const definition = Object.freeze({
      ...input,
      get label() {
        return input.label;
      },
      get visible() {
        return entry.visible;
      },
      get available() {
        return entry.available;
      },
      component: markRaw(input.component),
    });
    entry = shallowReactive({
      commandId: `frame.views.open.${encodeURIComponent(input.id)}`,
      definition,
      panelId: panel.id as string | null,
      visible: input.visible !== false,
      available: input.available !== false,
    });
    entry.removeCommand = this.services.registerCommand?.({
      id: entry.commandId,
      label: input.label,
      scope: 'frame',
      enabled: () =>
        !this.disposed &&
        this.content.get(definition.id) === entry &&
        entry.available &&
        entry.panelId !== null &&
        !!this.panels.get(entry.panelId)?.available.value,
      run: () => {
        if (entry.panelId && this.content.get(definition.id) === entry)
          this.panels.get(entry.panelId)?.open(definition.id);
      },
    });
    if (
      this.disposed ||
      this.panels.get(panel.id) !== panel ||
      this.content.has(definition.id)
    ) {
      entry.removeCommand?.();
      throw new Error('Registration changed during command installation');
    }
    this.content.set(definition.id, entry);
    this.order.set(panel.id, [...this.order.get(panel.id)!, definition.id]);
    panel.repairSelection();
    return () =>
      this.cleanup(() => {
        if (this.content.get(definition.id) !== entry) return;
        this.mutate(() => {
          const owner = entry.panelId
            ? this.panels.get(entry.panelId)
            : undefined;
          const ids = owner ? this.order.get(owner.id)! : [];
          const index = ids.indexOf(definition.id);
          if (owner) {
            this.order.set(
              owner.id,
              ids.filter((id) => id !== definition.id)
            );
            owner.bars.forget(definition.id);
          }
          this.content.delete(definition.id);
          entry.removeCommand?.();
          owner?.repairSelection(Math.max(0, index));
        });
      });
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
  private updateView(
    panelId: string,
    viewId: string,
    patch: Partial<Pick<PanelViewEntry, 'visible' | 'available'>>
  ): boolean {
    const entry = this.content.get(viewId);
    if (
      this.disposed ||
      !entry ||
      entry.panelId !== panelId ||
      (patch.visible === true && !entry.available)
    )
      return false;
    Object.assign(entry, patch);
    const panel = this.panels.get(panelId)!;
    panel.repairSelection(
      Math.max(0, this.order.get(panelId)!.indexOf(viewId))
    );
    return true;
  }
}
