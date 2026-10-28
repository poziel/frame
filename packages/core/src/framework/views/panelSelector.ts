import {computed, shallowReactive, shallowRef} from 'vue';
import type {PanelBarDefinition, PanelSelectorSource} from './panelTypes';

/** Displays a panel's shared selection with independent bar preferences. */
export class PanelSelector {

  /** Stable panel-local identity. */
  readonly id: string;

  /** Owning selection controller, never duplicated by a bar. */
  private readonly source: PanelSelectorSource;

  /** Current physical edge. */
  private readonly currentEdge;

  /** Current label display preference. */
  private readonly currentDisplay;

  /** Current requested selector visibility. */
  private readonly shown;

  /** Selector-only hidden items; content remains available. */
  private readonly hidden = shallowReactive(new Set<string>());

  /** Whether this bar has been removed. */
  private disposed = false;

  /** Reactive lifecycle gate for retained selector projections. */
  private readonly active = shallowRef(true);

  /** Readonly edge projection. */
  readonly edge;

  /** Readonly display projection. */
  readonly display;

  /** Readonly presentation visibility. */
  readonly visible;

  /** Visible selector definitions, retaining panel order. */
  readonly items;

  /** Shared selected view identity. */
  readonly selectedViewId;

  /** Feature availability inherited from the owning panel. */
  readonly available;

  /** Creates presentation state without creating content or a new selection. */
  constructor(definition: PanelBarDefinition, source: PanelSelectorSource) {
    this.id = definition.id;
    this.source = source;
    this.currentEdge = shallowRef(definition.edge ?? 'top');
    this.currentDisplay = shallowRef(definition.display ?? 'both');
    this.shown = shallowRef(definition.visible !== false);
    this.edge = computed(() => this.currentEdge.value);
    this.display = computed(() => this.currentDisplay.value);
    this.visible = computed(() => this.shown.value);
    this.items = computed(() =>
      Object.freeze(
        this.active.value
          ? source.views.value.filter(
              (view) => view.available !== false && !this.hidden.has(view.id)
            )
          : []
      )
    );
    this.selectedViewId = source.selectedViewId;
    this.available = computed(
      () => this.active.value && source.available.value
    );
  }

  /** Opens content through the owning panel. */
  select(id: string): boolean {
    return !this.disposed && this.source.open(id);
  }

  /** Hides only this selector, leaving panel content untouched. */
  setVisible(value: boolean): boolean {
    if (this.disposed) return false;
    this.shown.value = value;
    return true;
  }

  /** Changes selector orientation by its physical panel edge. */
  setEdge(value: NonNullable<PanelBarDefinition['edge']>): boolean {
    if (this.disposed || !['left', 'right', 'top', 'bottom'].includes(value))
      return false;
    this.currentEdge.value = value;
    return true;
  }

  /** Changes label treatment without affecting content selection. */
  setDisplay(value: NonNullable<PanelBarDefinition['display']>): boolean {
    if (this.disposed || !['icons', 'text', 'both'].includes(value))
      return false;
    this.currentDisplay.value = value;
    return true;
  }

  /** Sets a selector preference independently of view visibility. */
  setItemVisible(id: string, visible: boolean): boolean {
    if (
      this.disposed ||
      !this.source.views.value.some((view) => view.id === id)
    )
      return false;
    if (visible) this.hidden.delete(id);
    else this.hidden.add(id);
    return true;
  }

  /** Clears overrides when a registration leaves this panel. */
  forget(id: string): void {
    this.hidden.delete(id);
  }

  /** Ends selector presentation without disposing panel content. */
  dispose(): void {
    this.disposed = true;
    this.active.value = false;
    this.shown.value = false;
    this.hidden.clear();
  }
}
