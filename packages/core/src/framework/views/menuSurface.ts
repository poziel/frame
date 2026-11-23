import {computed, shallowReactive, type ComputedRef} from 'vue';
import type {PlacementLayout} from '../layout/placementLayout';
import type {LayoutNode, LayoutSurfaceRef} from '../layout/layoutTree';
import type {BarDisplay, BarSize, ItemBadge} from '../layout/barTypes';
import {MenuItems, type MenuItem, type MenuServices} from './menuItems';
import {SurfaceState, type SurfaceDefinition} from './surfaceState';

/** Derives bar orientation from its immediate reserved split allocation. */
function reservedOrientation(
  node: LayoutNode,
  id: string
): 'horizontal' | 'vertical' | undefined {
  if (node.kind !== 'split') return undefined;
  if (node.children.some((child) => child.node.id === id))
    return node.axis === 'x' ? 'vertical' : 'horizontal';
  for (const child of node.children) {
    const orientation = reservedOrientation(child.node, id);
    if (orientation) return orientation;
  }
  return undefined;
}

/** Independent menu registration; items never implicitly create views. */
export interface MenuSurfaceDefinition extends SurfaceDefinition {

  /** Initial explicit action, link, dropdown and separator contributions. */
  items?: readonly MenuItem[];

  /** Explicit orientation, or automatic derivation from shared placement. */
  orientation?: 'horizontal' | 'vertical' | 'auto';

  /** Initial icon and label presentation. */
  display?: BarDisplay;

  /** Horizontal alignment retained independently from physical placement. */
  justification?: 'left' | 'center' | 'right';

  /** Initial control density. */
  size?: BarSize;

  /** Initial collapse preference, retained across orientation changes. */
  collapsed?: boolean;
}

/** Owns one independent item tree and presentation over existing item semantics. */
export class MenuSurface extends SurfaceState {

  /** Existing navigation owner preserves action and ancestor semantics. */
  private readonly registry: MenuItems;

  /** Shared command authority, when installed through Frame. */
  private readonly services: MenuServices;

  /** Exact item cleanup also releases commands on surface disposal. */
  private readonly itemReleases = new Set<() => void>();

  /** Presentation values separate from the shared placement authority. */
  private readonly presentation: {
    orientation: 'horizontal' | 'vertical' | 'auto';
    justification: 'left' | 'center' | 'right';
    display: BarDisplay;
    size: BarSize;
    collapsed: boolean;
  };

  /** Current root item order, including hidden contributions. */
  readonly items: ComputedRef<readonly MenuItem[]>;

  /** Effective orientation follows relocation unless explicitly overridden. */
  readonly orientation: ComputedRef<'horizontal' | 'vertical'>;

  /** Horizontal alignment shared by horizontal and vertical presentations. */
  readonly justification: ComputedRef<'left' | 'center' | 'right'>;

  /** Configured icon and label presentation. */
  readonly display: ComputedRef<BarDisplay>;

  /** Display after applying effective collapse. */
  readonly effectiveDisplay: ComputedRef<BarDisplay>;

  /** Current control density. */
  readonly size: ComputedRef<BarSize>;

  /** Retained collapse preference. */
  readonly collapsed: ComputedRef<boolean>;

  /** Whether current orientation and display support collapsing. */
  readonly canCollapse: ComputedRef<boolean>;

  /** Constructs an isolated item tree without executing contributed actions. */
  constructor(
    definition: MenuSurfaceDefinition,
    placement: PlacementLayout,
    services: MenuServices,
    available?: (ref: LayoutSurfaceRef) => boolean
  ) {
    super('navigationBar', definition, placement, available);
    this.services = services;
    this.registry = new MenuItems(services);
    this.presentation = shallowReactive({
      orientation: definition.orientation ?? 'auto',
      justification: definition.justification ?? 'left',
      display: definition.display ?? 'icons',
      size: definition.size ?? 'default',
      collapsed: definition.collapsed ?? false,
    });
    this.items = this.registry.items;
    this.orientation = computed(() => {
      if (this.presentation.orientation !== 'auto')
        return this.presentation.orientation;
      const location = this.placement.placementFor(this.ref);
      const edge = location && 'edge' in location ? location.edge : undefined;
      if (edge)
        return edge === 'left' || edge === 'right' ? 'vertical' : 'horizontal';
      const node = this.placement.nodeFor(this.ref);
      return node
        ? (reservedOrientation(this.placement.root.value, node) ?? 'horizontal')
        : 'horizontal';
    });
    this.justification = computed(() => this.presentation.justification);
    this.display = computed(() => this.presentation.display);
    this.size = computed(() => this.presentation.size);
    this.collapsed = computed(() => this.presentation.collapsed);
    this.canCollapse = computed(
      () =>
        !this.disposed &&
        this.orientation.value === 'vertical' &&
        this.display.value === 'both'
    );
    this.effectiveDisplay = computed(() =>
      this.canCollapse.value && this.collapsed.value
        ? 'icons'
        : this.display.value
    );
    try {
      definition.items?.forEach((item) => this.registerItem(item));
    } catch (error) {
      this.dispose();
      throw error;
    }
  }

  /** Adds an item tree with cleanup scoped to that exact registration. */
  registerItem(item: MenuItem): () => void {
    const commands = this.services.commands;
    if (!commands) return this.registry.register(item);
    const removers: (() => void)[] = [];
    const visiting = new Set<MenuItem>();
    const bind = (entry: MenuItem): MenuItem => {
      if (visiting.has(entry))
        throw new Error('Menu items must not contain cycles');
      if (entry.type === 'dropdown') {
        visiting.add(entry);
        const result = {...entry, items: entry.items.map(bind)};
        visiting.delete(entry);
        return result;
      }
      if (entry.type !== 'action') return entry;
      const command = this.commandId(entry.id);
      removers.push(
        commands.register({
          id: command,
          label: entry.label,
          feature: this.featureId,
          enabled: () => this.available.value && !entry.disabled,
          run: entry.run,
        })
      );
      return {...entry, run: () => commands.execute(command)};
    };
    try {
      const removeItem = this.registry.register(bind(item));
      const release = () => {
        if (!this.itemReleases.delete(release)) return;
        removeItem();
        removers.forEach((remove) => remove());
      };
      this.itemReleases.add(release);
      return release;
    } catch (error) {
      removers.forEach((remove) => remove());
      throw error;
    }
  }

  /** Returns the namespaced command for a registered action. */
  getItemCommand(id: string): string | undefined {
    return this.services.commands && this.find(id)?.type === 'action'
      ? this.commandId(id)
      : undefined;
  }

  /** Stable identity independent from shell placement and other menus. */
  private commandId(id: string): string {
    const bar = encodeURIComponent(this.ref.id).replace(/\./g, '%2E');
    const item = encodeURIComponent(id).replace(/\./g, '%2E');
    return `frame.navigationBars.${bar}.items.${item}`;
  }

  /** Finds any registered root or descendant. */
  find(id: string): MenuItem | undefined {
    return this.registry.find(id);
  }

  /** Reads item preferences using the established navigation semantics. */
  getItemState(id: string) {
    const state = this.registry.getItemState(id);
    const command = this.getItemCommand(id);
    return (
      state && {
        ...state,
        visible:
          state.visible &&
          state.available &&
          (!command || this.services.commands?.isVisible(command) !== false),
      }
    );
  }

  /** Reads requested preferences without persisting temporary command gates. */
  itemPresentationState(id: string) {
    const state = this.registry.getItemState(id);
    return (
      state && {
        visible: state.visible,
        badgeVisible: state.badgeVisible,
        badge: state.badge,
      }
    );
  }

  /** Requires an available visible bar and all item ancestor guards. */
  enabled(id: string): boolean {
    const command = this.getItemCommand(id);
    return (
      this.visible.value &&
      this.registry.enabled(id) &&
      (!command || this.services.commands?.isEnabled(command) !== false)
    );
  }

  /** Executes only explicit action/link behavior when the bar can interact. */
  activate(id: string): Promise<boolean> {
    return this.enabled(id)
      ? this.registry.activate(id)
      : Promise.resolve(false);
  }

  /** Reorders a root while preserving the existing item drag restrictions. */
  moveItem(id: string, beforeId?: string): boolean {
    return this.registry.moveItem(id, beforeId, 'host');
  }

  /** Validates root-item reordering without changing independent bar state. */
  canMoveItem(id: string, beforeId?: string): boolean {
    return (
      this.can('reorder') &&
      this.visible.value &&
      this.items.value.some(
        (item) => item.id === id && item.draggable !== false
      ) &&
      (beforeId === undefined ||
        this.items.value.some((item) => item.id === beforeId))
    );
  }

  /** User reorder repeats live policies before delegating to the item owner. */
  requestMoveItem(id: string, beforeId?: string): boolean {
    return this.canMoveItem(id, beforeId) && this.moveItem(id, beforeId);
  }

  /** Updates a registered item's retained visibility. */
  setItemVisible(id: string, value: boolean): boolean {
    return this.registry.setItemVisible(id, value);
  }

  /** Updates a registered item's badge visibility. */
  setBadgeVisible(id: string, value: boolean): boolean {
    return this.registry.setBadgeVisible(id, value);
  }

  /** Updates a registered item's badge value. */
  setBadge(id: string, value?: ItemBadge): boolean {
    return this.registry.setBadge(id, value);
  }

  /** Removes only editable root separators. */
  removeSeparator(id: string): boolean {
    return this.registry.removeSeparator(id);
  }

  /** Updates icon and label presentation independently of placement. */
  setDisplay(value: BarDisplay): boolean {
    if (this.disposed || !['icons', 'text', 'both'].includes(value))
      return false;
    this.presentation.display = value;
    return true;
  }

  /** Updates density without replacing registered items. */
  setSize(value: BarSize): boolean {
    if (this.disposed || !['default', 'compact'].includes(value)) return false;
    this.presentation.size = value;
    return true;
  }

  /** Retains collapse preference even when current orientation cannot use it. */
  setCollapsed(value: boolean): boolean {
    if (this.disposed) return false;
    this.presentation.collapsed = value;
    return true;
  }

  /** Aligns action labels without relocating the bar or changing orientation. */
  setJustification(value: 'left' | 'center' | 'right'): boolean {
    if (this.disposed || !['left', 'center', 'right'].includes(value))
      return false;
    this.presentation.justification = value;
    return true;
  }

  /** Overrides orientation, or resumes derivation from shared placement. */
  setOrientation(value: 'horizontal' | 'vertical' | 'auto'): boolean {
    if (this.disposed || !['horizontal', 'vertical', 'auto'].includes(value))
      return false;
    this.presentation.orientation = value;
    return true;
  }

  /** Exports plain presentation without serializing host callbacks or items. */
  override snapshot() {
    return {...super.snapshot(), ...this.presentation};
  }

  /** Releases item subscriptions and prevents subsequent interaction. */
  override dispose(): void {
    super.dispose();
    [...this.itemReleases].forEach((release) => release());
    this.registry.dispose();
  }
}
