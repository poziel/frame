import {computed, shallowRef} from 'vue';
import {PanelBars} from './panelBars';
import type {LayoutSplitSide} from '../layout/layoutTreeMove';
import type {PlacementResult} from '../layout/placementLayout';
import type {
  PanelContainerDefinition,
  PanelContainerServices,
  PanelViewDefinition,
} from './panelTypes';

/** Owns one position-independent panel presentation and shared selection. */
export class PanelContainer {

  /** Stable host-defined identity. */
  readonly id: string;

  /** Dynamic feature key used by the Frame feature and command registries. */
  readonly featureId: string;

  /** Host definition retained for reactive label getters. */
  private readonly definition: PanelContainerDefinition;

  /** Registry operations; no geometry or second view collection is stored here. */
  private readonly services: PanelContainerServices;

  /** Selected view identity retained while presentation is closed. */
  private readonly selected = shallowRef<string | null>(null);

  /** Requested content visibility. */
  private readonly shown = shallowRef(false);

  /** Feature availability independent of presentation. */
  private readonly enabled;

  /** Whether this registration has ended. */
  private disposed = false;

  /** All views currently assigned to this panel in authoritative order. */
  readonly views;

  /** Shared selection projection for every bar. */
  readonly selectedViewId = computed(() => this.selected.value);

  /** Requested panel content presentation. */
  readonly visible = computed(() => this.shown.value);

  /** Current feature availability. */
  readonly available;

  /** Panel-local selectors sharing this content controller. */
  readonly bars;

  /** Creates only a container and its configured selectors, never demo content. */
  constructor(
    definition: PanelContainerDefinition,
    services: PanelContainerServices
  ) {
    this.id = definition.id;
    this.featureId = `frame.panel.${encodeURIComponent(definition.id)}`;
    this.definition = definition;
    this.services = services;
    this.enabled = shallowRef(definition.available !== false);
    this.available = computed(
      () => this.enabled.value && (services.available?.() ?? true)
    );
    this.views = computed(() => services.views(this.id));
    this.bars = new PanelBars({
      available: this.available,
      views: this.views,
      selectedViewId: this.selectedViewId,
      open: (id) => this.open(id),
    });
    for (const bar of definition.bars ?? [{id: 'main'}])
      this.bars.register(bar);
  }

  /** Accessible host label, independent of layout position. */
  get label(): string {
    return this.definition.label;
  }

  /** User restrictions do not block trusted host placement operations. */
  get permissions(): NonNullable<PanelContainerDefinition['permissions']> {
    return this.definition.permissions ?? {};
  }

  /** Structural view acceptance is enforced even for trusted transfers. */
  get acceptsViews(): boolean {
    return this.definition.acceptsViews !== false;
  }

  /** Moves the complete panel without changing view or selector registrations. */
  move(targetId: string, side: LayoutSplitSide): PlacementResult {
    if (this.disposed)
      return {ok: false, code: 'disposed', reason: 'Panel is disposed'};
    return this.services.move(this, targetId, side);
  }

  /** Registers content; cleanup remains valid even after moving it elsewhere. */
  registerView(view: PanelViewDefinition): () => void {
    if (this.disposed) throw new Error('Panel is disposed');
    return this.services.registerView(this, view);
  }

  /** Selects without opening presentation or changing view visibility. */
  select(id: string): boolean {
    if (
      this.disposed ||
      !this.available.value ||
      !this.services.selectable(this.id, id)
    )
      return false;
    this.selected.value = this.services.rootView(this.id, id) ?? id;
    return true;
  }

  /** Reveals/selects an eligible view and opens this panel's content. */
  open(id?: string): boolean {
    if (this.disposed || !this.available.value) return false;
    if (id !== undefined) {
      if (!this.services.setViewVisible(this.id, id, true) || !this.select(id))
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

  /** Toggles presentation through the same open/close operations. */
  toggle(): boolean {
    return this.shown.value ? this.close() : this.open();
  }

  /** Changes view visibility independently from selector item preferences. */
  setViewVisible(id: string, value: boolean): boolean {
    return !this.disposed && this.services.setViewVisible(this.id, id, value);
  }

  /** Changes feature availability for one registered view. */
  setViewAvailable(id: string, value: boolean): boolean {
    return !this.disposed && this.services.setViewAvailable(this.id, id, value);
  }

  /** Changes a group's expansion while retaining its child components. */
  setViewCollapsed(id: string, value: boolean): boolean {
    return !this.disposed && this.services.setViewCollapsed(this.id, id, value);
  }

  /** Reads requested visibility independently of effective availability. */
  presentationState(): {visible: boolean; selectedViewId: string | null} {
    return {visible: this.shown.value, selectedViewId: this.selected.value};
  }

  /** Applies validated registry presentation without changing host grants. */
  restorePresentation(
    state: {
    visible: boolean;
    selectedViewId: string | null;
  }
  ): void {
    if (this.disposed) return;
    this.selected.value = state.selectedViewId;
    if (state.selectedViewId !== null) this.repairSelection();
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

  /** Disables presentation without disposing registered views. */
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
    const views = this.views.value;
    const candidates = [
      ...views.slice(index),
      ...views.slice(0, index).reverse(),
    ];
    this.selected.value =
      candidates.find((view) => this.services.selectable(this.id, view.id))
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
