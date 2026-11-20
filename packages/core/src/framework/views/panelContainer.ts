import {computed, shallowRef} from 'vue';
import {PanelBars} from './panelBars';
import type {LayoutSplitSide} from '../layout/layoutTreeMove';
import type {PlacementResult} from '../layout/placementLayout';
import type {
  PanelContainerDefinition,
  PanelContainerServices,
  PanelItemDefinition,
} from './panelTypes';

/** Owns one position-independent panel presentation and shared selection. */
export class PanelContainer {

  /** Stable host-defined identity. */
  readonly id: string;

  /** Dynamic feature key used by the Frame feature and command registries. */
  readonly featureId: string;

  /** Host definition retained for reactive label getters. */
  private readonly definition: PanelContainerDefinition;

  /** Registry operations; no geometry or second item collection is stored here. */
  private readonly services: PanelContainerServices;

  /** Selected item identity retained while presentation is closed. */
  private readonly selected = shallowRef<string | null>(null);

  /** Requested content visibility. */
  private readonly shown = shallowRef(false);

  /** Feature availability independent of presentation. */
  private readonly enabled;

  /** Whether this registration has ended. */
  private disposed = false;

  /** All items currently assigned to this panel in authoritative order. */
  readonly items;

  /** Shared selection projection for every bar. */
  readonly selectedItemId = computed(() => this.selected.value);

  /** Requested panel content presentation. */
  readonly visible = computed(() => this.shown.value);

  /** Current feature availability. */
  readonly available;

  /** Panel-local selectors sharing this content controller. */
  readonly bars;

  /** Eligible selected content and current feature availability. */
  readonly canMaximize = computed(
    () =>
      !this.disposed &&
      this.available.value &&
      this.items.value.some(
        (item) =>
          item.id === this.selectedItemId.value &&
          item.visible !== false &&
          item.available !== false &&
          item.maximizable === true
      )
  );

  /** Maximization is owned by the Frame-wide panel registry. */
  readonly maximized = computed(
    () => this.services.maximized?.(this.id) === true
  );

  /** Creates only a container and its configured selectors, never demo content. */
  constructor(
    definition: PanelContainerDefinition,
    services: PanelContainerServices
  ) {
    this.registerItem = this.registerItem.bind(this);
    this.open = this.open.bind(this);
    this.close = this.close.bind(this);
    this.toggle = this.toggle.bind(this);
    this.select = this.select.bind(this);
    this.maximize = this.maximize.bind(this);
    this.restore = this.restore.bind(this);
    this.toggleMaximized = this.toggleMaximized.bind(this);
    this.setAvailable = this.setAvailable.bind(this);
    this.enable = this.enable.bind(this);
    this.disable = this.disable.bind(this);
    this.setItemVisible = this.setItemVisible.bind(this);
    this.setItemAvailable = this.setItemAvailable.bind(this);
    this.setItemCollapsed = this.setItemCollapsed.bind(this);
    this.dispose = this.dispose.bind(this);
    this.id = definition.id;
    this.featureId = `frame.panel.${encodeURIComponent(definition.id)}`;
    this.definition = definition;
    this.services = services;
    this.enabled = shallowRef(definition.available !== false);
    this.available = computed(
      () => this.enabled.value && (services.available?.() ?? true)
    );
    this.items = computed(() => services.items(this.id));
    this.bars = new PanelBars({
      available: this.available,
      items: this.items,
      selectedItemId: this.selectedItemId,
      open: (id) => this.open(id),
      activate: (id) => this.toggle(id),
    });
    for (const bar of definition.bars ?? [{id: 'main'}])
      this.bars.register(bar);
  }

  /** Accessible host label, independent of layout position. */
  get label(): string {
    return this.definition.label;
  }

  /** Fills the shell content boundary without changing preferred geometry. */
  maximize(): boolean {
    return (
      this.visible.value &&
      this.canMaximize.value &&
      (this.services.maximize?.(this.id) ?? false)
    );
  }

  /** Restores all covered surfaces with their previous presentation untouched. */
  restore(): boolean {
    return this.maximized.value && (this.services.maximize?.(null) ?? false);
  }

  /** Header and context commands use the same presentation operation. */
  toggleMaximized(): boolean {
    return this.maximized.value ? this.restore() : this.maximize();
  }

  /** User restrictions do not block trusted host placement operations. */
  get permissions(): NonNullable<PanelContainerDefinition['permissions']> {
    return this.definition.permissions ?? {};
  }

  /** Structural item acceptance is enforced even for trusted transfers. */
  get acceptsItems(): boolean {
    return this.definition.acceptsItems !== false;
  }

  /** Moves the complete panel without changing item or selector registrations. */
  move(targetId: string, side: LayoutSplitSide): PlacementResult {
    if (this.disposed)
      return {ok: false, code: 'disposed', reason: 'Panel is disposed'};
    return this.services.move(this, targetId, side);
  }

  /** Registers content; cleanup remains valid even after moving it elsewhere. */
  registerItem(item: PanelItemDefinition): () => void {
    if (this.disposed) throw new Error('Panel is disposed');
    return this.services.registerItem(this, item);
  }

  /** Selects without opening presentation or changing item visibility. */
  select(id: string): boolean {
    if (
      this.disposed ||
      !this.available.value ||
      !this.services.selectable(this.id, id)
    )
      return false;
    this.selected.value = this.services.rootItem(this.id, id) ?? id;
    return true;
  }

  /** Reveals/selects an eligible item and opens this panel's content. */
  open(id?: string): boolean {
    if (this.disposed || !this.available.value) return false;
    if (id !== undefined) {
      if (!this.services.setItemVisible(this.id, id, true) || !this.select(id))
        return false;
    } else this.repairSelection();
    this.shown.value = true;
    return true;
  }

  /** Closes presentation, preserving registrations and current selection. */
  close(): boolean {
    if (this.disposed) return false;
    this.shown.value = false;
    return true;
  }

  /** Toggles the current item, or selects/opens a different eligible item without disposing content. */
  toggle(id?: string): boolean {
    if (
      this.disposed ||
      !this.available.value ||
      (id !== undefined && !this.services.selectable(this.id, id))
    )
      return false;
    const selected =
      id === undefined ||
      this.selected.value === (this.services.rootItem(this.id, id) ?? id);
    return this.shown.value && selected ? this.close() : this.open(id);
  }

  /** Changes item visibility independently from selector item preferences. */
  setItemVisible(id: string, value: boolean): boolean {
    return !this.disposed && this.services.setItemVisible(this.id, id, value);
  }

  /** Changes feature availability for one registered item. */
  setItemAvailable(id: string, value: boolean): boolean {
    return !this.disposed && this.services.setItemAvailable(this.id, id, value);
  }

  /** Changes a group's expansion while retaining its child components. */
  setItemCollapsed(id: string, value: boolean): boolean {
    return !this.disposed && this.services.setItemCollapsed(this.id, id, value);
  }

  /** Reads requested visibility independently of effective availability. */
  presentationState(): {visible: boolean; selectedItemId: string | null} {
    return {visible: this.shown.value, selectedItemId: this.selected.value};
  }

  /** Applies validated registry presentation without changing host grants. */
  restorePresentation(
    state: {
    visible: boolean;
    selectedItemId: string | null;
  }
  ): void {
    if (this.disposed) return;
    this.selected.value = state.selectedItemId;
    if (state.selectedItemId !== null) this.repairSelection();
    this.shown.value = state.visible && this.available.value;
  }

  /** Disabling closes presentation; enabling never opens it automatically. */
  setAvailable(value: boolean): boolean {
    if (this.disposed) return false;
    this.enabled.value = value;
    if (!value) this.shown.value = false;
    return true;
  }

  /** Enables feature availability without opening content. */
  enable(): boolean {
    return this.setAvailable(true);
  }

  /** Disables presentation without disposing registered items. */
  disable(): boolean {
    return this.setAvailable(false);
  }

  /** Repairs an invalid selection next, then previous, without opening content. */
  repairSelection(index = 0): void {
    if (
      this.selected.value &&
      this.services.selectable(this.id, this.selected.value)
    )
      return;
    const items = this.items.value;
    const candidates = [
      ...items.slice(index),
      ...items.slice(0, index).reverse(),
    ];
    this.selected.value =
      candidates.find((item) => this.services.selectable(this.id, item.id))
        ?.id ?? null;
  }

  /** Ends presentation; the registry explicitly parks or removes membership. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.enabled.value = false;
    this.shown.value = false;
    this.selected.value = null;
    this.bars.dispose();
  }
}
