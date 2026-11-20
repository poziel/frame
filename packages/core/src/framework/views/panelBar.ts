import {computed, shallowReactive, shallowRef} from 'vue';
import type {PanelBarDefinition, PanelBarSource} from './panelTypes';
import {BarSeparators} from '../layout/barSeparators';
import type {BarSeparator} from '../layout/barSeparators';
import type {ItemBadge} from '../layout/barTypes';

/** Serializable selector preferences contain no host availability grants. */
export interface PanelBarState {

  /** Stable local identity. */
  id: string;

  /** Requested visibility. */
  visible: boolean;

  /** Physical selector edge. */
  edge: NonNullable<PanelBarDefinition['edge']>;

  /** Label treatment. */
  display: NonNullable<PanelBarDefinition['display']>;

  /** Control density. */
  size: 'default' | 'compact';

  /** Selector-only hidden contributions. */
  hidden: string[];

  /** Hidden badge preferences. */
  hiddenBadges: string[];

  /** Host-independent badge overrides. */
  badges: [string, ItemBadge][];

  /** Stable local separator data. */
  separators: Pick<BarSeparator, 'id' | 'before'>[];
}

/** Displays a panel's shared selection with independent bar preferences. */
export class PanelBar {

  /** Stable panel-local identity. */
  readonly id: string;

  /** Host capability for user changes; never restored from presentation data. */
  readonly allowSizeChange: boolean;

  /** Independent host capability for icon/text customization. */
  readonly allowDisplayChange: boolean;

  /** Owning selection controller, never duplicated by a bar. */
  private readonly source: PanelBarSource;

  /** Current physical edge. */
  private readonly currentEdge;

  /** Current label display preference. */
  private readonly currentDisplay;

  /** Current requested selector visibility. */
  private readonly shown;

  /** Current selector density. */
  private readonly currentSize;

  /** Independent availability restriction retained across panel enable. */
  private readonly enabled;

  /** Badge visibility preferences. */
  private readonly hiddenBadges = shallowReactive(new Set<string>());

  /** Explicit badge overrides. */
  private readonly badges = shallowReactive(new Map<string, ItemBadge>());

  /** Reusable exact-registration separator owner. */
  private readonly separatorOwner: BarSeparators;

  /** Cleanup tokens for restored and registered separators. */
  private readonly separatorCleanup = new Map<string, () => void>();

  /** Framework-restored separators are separate from caller-owned tokens. */
  private readonly restoredSeparatorCleanup = new Map<string, () => void>();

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

  /** Readonly density projection. */
  readonly size;

  /** Local presentation separators, independent of content registration. */
  readonly separators;

  /** Host grant for adding separators. */
  readonly allowAddSeparator;

  /** Readonly presentation visibility. */
  readonly visible;

  /** Visible selector definitions, retaining panel order. */
  readonly items;

  /** Shared selected item identity. */
  readonly selectedItemId;

  /** Feature availability inherited from the owning panel. */
  readonly available;

  /** Creates presentation state without creating content or a new selection. */
  constructor(definition: PanelBarDefinition, source: PanelBarSource) {
    this.select = this.select.bind(this);
    this.activate = this.activate.bind(this);
    this.requestSize = this.requestSize.bind(this);
    this.requestDisplay = this.requestDisplay.bind(this);
    this.setDisplay = this.setDisplay.bind(this);
    this.setSize = this.setSize.bind(this);
    this.setVisible = this.setVisible.bind(this);
    this.setEdge = this.setEdge.bind(this);
    this.setAvailable = this.setAvailable.bind(this);
    this.registerSeparator = this.registerSeparator.bind(this);
    this.addSeparator = this.addSeparator.bind(this);
    this.removeSeparator = this.removeSeparator.bind(this);
    this.moveSeparator = this.moveSeparator.bind(this);
    this.dispose = this.dispose.bind(this);
    this.id = definition.id;
    this.allowSizeChange = definition.allowSizeChange !== false;
    this.allowDisplayChange = definition.allowDisplayChange !== false;
    this.source = source;
    this.currentEdge = shallowRef(definition.edge ?? 'top');
    this.currentDisplay = shallowRef(definition.display ?? 'both');
    this.shown = shallowRef(definition.visible !== false);
    this.currentSize = shallowRef(definition.size ?? 'default');
    this.enabled = shallowRef(definition.available !== false);
    definition.hidden?.forEach((id) => this.hidden.add(id));
    definition.hiddenBadges?.forEach((id) => this.hiddenBadges.add(id));
    this.separatorOwner = new BarSeparators(
      {...definition, separators: []},
      (id) => this.source.items.value.some((item) => item.id === id)
    );
    for (const separator of definition.separators ?? [])
      this.registerSeparator(separator);
    this.separators = this.separatorOwner.separators;
    this.allowAddSeparator = this.separatorOwner.allowAddSeparator;
    this.edge = computed(() => this.currentEdge.value);
    this.display = computed(() => this.currentDisplay.value);
    this.size = computed(() => this.currentSize.value);
    this.visible = computed(() => this.shown.value);
    this.items = computed(() =>
      Object.freeze(
        this.active.value
          ? source.items.value.filter(
              (item) => item.available !== false && !this.hidden.has(item.id)
            )
          : []
      )
    );
    this.selectedItemId = source.selectedItemId;
    this.available = computed(
      () => this.active.value && this.enabled.value && source.available.value
    );
  }

  /** Opens content through the owning panel. */
  select(id: string): boolean {
    return this.available.value && this.source.open(id);
  }

  /** Toggles current content or opens another item; directional selection stays idempotent. */
  activate(id: string): boolean {
    return (
      this.available.value &&
      (this.source.activate ? this.source.activate(id) : this.source.open(id))
    );
  }

  /** Changes density only when current host authority permits the user action. */
  requestSize(value: 'default' | 'compact'): boolean {
    return this.available.value && this.allowSizeChange && this.setSize(value);
  }

  /** Changes icon/text treatment through the independent user grant. */
  requestDisplay(value: NonNullable<PanelBarDefinition['display']>): boolean {
    return (
      this.available.value && this.allowDisplayChange && this.setDisplay(value)
    );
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

  /** Changes density without replacing any selector or content identity. */
  setSize(value: 'default' | 'compact'): boolean {
    if (this.disposed || !['default', 'compact'].includes(value)) return false;
    this.currentSize.value = value;
    return true;
  }

  /** Restricts this selector independently of its owning panel. */
  setAvailable(value: boolean): boolean {
    if (this.disposed) return false;
    this.enabled.value = value;
    return true;
  }

  /** Reads independent selector and badge preferences. */
  getItemState(id: string) {
    const item = this.source.items.value.find((item) => item.id === id);
    return item
      ? {
          visible: !this.hidden.has(id),
          badgeVisible: !this.hiddenBadges.has(id),
          badge: this.badges.has(id) ? this.badges.get(id) : item.badge,
        }
      : undefined;
  }

  /** Updates only badge presentation for an existing root. */
  setBadgeVisible(id: string, value: boolean): boolean {
    if (this.disposed || !this.getItemState(id)) return false;
    if (value) this.hiddenBadges.delete(id);
    else this.hiddenBadges.add(id);
    return true;
  }

  /** Overrides badge content without modifying host item definitions. */
  setBadge(id: string, value?: ItemBadge): boolean {
    if (this.disposed || !this.getItemState(id)) return false;
    if (value === undefined) this.badges.delete(id);
    else this.badges.set(id, value);
    return true;
  }

  /** Registers a presentation-only separator with exact cleanup. */
  registerSeparator(separator: BarSeparator): () => void {
    const remove = this.separatorOwner.registerSeparator(separator);
    this.separatorCleanup.set(separator.id, remove);
    return () => {
      remove();
      if (this.separatorCleanup.get(separator.id) === remove)
        this.separatorCleanup.delete(separator.id);
    };
  }

  /** Adds an editable separator under the existing host addition grant. */
  addSeparator(before?: string): string | undefined {
    return this.separatorOwner.addSeparator(before);
  }

  /** Removes an editable separator without affecting selected content. */
  removeSeparator(id: string): boolean {
    return this.separatorOwner.removeSeparator(id);
  }

  /** Repositions a separator using the existing target validation. */
  moveSeparator(id: string, before?: string): boolean {
    return this.separatorOwner.moveSeparator(id, before);
  }

  /** Exports plain preferences while excluding availability and permissions. */
  exportState(): PanelBarState {
    return {
      id: this.id,
      visible: this.shown.value,
      edge: this.edge.value,
      display: this.display.value,
      size: this.size.value,
      hidden: [...this.hidden],
      hiddenBadges: [...this.hiddenBadges],
      badges: [...this.badges],
      separators: this.separators.value.map(({id, before}) => ({
        id,
        ...(before === undefined ? {} : {before}),
      })),
    };
  }

  /** Applies a registry-validated snapshot without replacing this selector. */
  restoreState(state: PanelBarState): void {
    if (this.disposed) return;
    this.setVisible(state.visible);
    this.setEdge(state.edge);
    this.setDisplay(state.display);
    this.setSize(state.size);
    this.hidden.clear();
    state.hidden.forEach((id) => this.hidden.add(id));
    this.hiddenBadges.clear();
    state.hiddenBadges.forEach((id) => this.hiddenBadges.add(id));
    this.badges.clear();
    state.badges.forEach(([id, badge]) => this.badges.set(id, badge));
    for (const remove of this.restoredSeparatorCleanup.values()) remove();
    this.restoredSeparatorCleanup.clear();
    for (const separator of this.separators.value) {
      if (!this.separatorCleanup.has(separator.id))
        this.separatorOwner.removeSeparator(separator.id);
    }
    for (const separator of state.separators) {
      if (
        this.separators.value.some((current) => current.id === separator.id)
      ) {
        this.separatorOwner.moveSeparator(separator.id, separator.before);
      } else {
        this.restoredSeparatorCleanup.set(
          separator.id,
          this.separatorOwner.registerSeparator({
            ...separator,
            allowRemove: this.allowAddSeparator.value,
          })
        );
      }
    }
  }

  /** Sets a selector preference independently of item visibility. */
  setItemVisible(id: string, visible: boolean): boolean {
    if (
      this.disposed ||
      !this.source.items.value.some((item) => item.id === id)
    )
      return false;
    if (visible) this.hidden.delete(id);
    else this.hidden.add(id);
    return true;
  }

  /** Clears overrides when a registration leaves this panel. */
  forget(id: string): void {
    this.hidden.delete(id);
    this.hiddenBadges.delete(id);
    this.badges.delete(id);
  }

  /** Ends selector presentation without disposing panel content. */
  dispose(): void {
    this.disposed = true;
    this.active.value = false;
    this.shown.value = false;
    this.hidden.clear();
    this.hiddenBadges.clear();
    this.restoredSeparatorCleanup.clear();
    this.badges.clear();
    this.separatorOwner.disposeSeparators();
    this.separatorCleanup.clear();
  }
}
