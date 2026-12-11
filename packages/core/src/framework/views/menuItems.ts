import type {ComponentSource} from '../../components/shared/componentSource';
import type {IconProps} from '../../components/data-display/Icon.vue';
import type {ComputedRef, ShallowReactive, ShallowRef} from 'vue';
import {computed, markRaw, shallowReactive, shallowRef} from 'vue';
import type {Component} from 'vue';
import type {ItemBadge} from '../layout/barTypes';

/** Menu item base contract used by its owning shell controller. */
interface MenuItemBase {

  /** Stable identifier within the owning registration collection. */
  id: string;

  /** Initial visibility preference; hiding retains the registration. */
  visible?: boolean;

  /** Host availability; unavailable ancestors block their entire subtree. */
  available?: boolean;

  /** Whether the user may reorder or move this contribution. */
  draggable?: boolean;
}

/** Named menu item contract used by its owning shell controller. */
interface NamedMenuItem extends MenuItemBase {

  /** Human-readable and accessible name for this contribution. */
  label: string;

  /** Optional icon displayed with the contribution. */
  icon?: ComponentSource<IconProps>;

  /** Optional badge supplied by the host contribution. */
  badge?: ItemBadge;

  /** Whether activation is temporarily blocked while the item remains registered. */
  disabled?: boolean;
}

/** Menu action item contract used by its owning shell controller. */
export interface MenuActionItem extends NamedMenuItem {

  /** Discriminant selecting the supported item behavior. */
  type: 'action';

  /** Action invoked when this contribution is activated. */
  run: () => void | Promise<void>;

  /** Static or reactive indication that this navigation destination is selected. */
  active?: boolean | (() => boolean);
}

/** Menu link item contract used by its owning shell controller. */
export interface MenuLinkItem extends NamedMenuItem {

  /** Discriminant selecting the supported item behavior. */
  type: 'link';

  /** Host navigation destination for this link. */
  href: string;

  /** Optional host target for opening the link. */
  target?: string;

  /** Optional relationship attributes supplied to the host link adapter. */
  rel?: string;

  /** Optional application-owned navigation override for this link. */
  onNavigate?: (href: string) => void | Promise<void>;

  /** Static or reactive indication that this navigation destination is selected. */
  active?: boolean | (() => boolean);
}

/** Application page destination delegated to the owning shell's host adapter. */
export interface MenuDestinationItem extends Omit<MenuLinkItem, 'type'> {

  /** Identifies host-routed page navigation while retaining a real href. */
  type: 'destination';
}

/** Menu dropdown item contract used by its owning shell controller. */
export interface MenuDropdownItem extends NamedMenuItem {

  /** Discriminant selecting the supported item behavior. */
  type: 'dropdown';

  /** Nested navigation contributions retained in their declared order. */
  items: readonly MenuItem[];
}

/** Menu separator item contract used by its owning shell controller. */
export interface MenuSeparatorItem extends MenuItemBase {

  /** Discriminant selecting the supported item behavior. */
  type: 'separator';

  /** Human-readable and accessible name for this contribution. */
  label?: string;

  /** Whether user-facing removal of this separator is permitted. */
  allowRemove?: boolean;
}

/** Noninteractive heading within a menu or nested category. */
export interface MenuTitleItem extends MenuItemBase {

  /** Selects a heading rather than an activatable command. */
  type: 'title';

  /** Visible heading text. */
  label: string;
}

/** Application-owned Vue content presented within a menu. */
export interface MenuCustomItem extends Omit<NamedMenuItem, 'icon' | 'badge'> {

  /** Selects custom content without action or navigation semantics. */
  type: 'custom';

  /** Vue component owning its template, behavior and styles. */
  component: Component;

  /** Host-owned component inputs; keep durable popup state here. */
  props?: Record<string, unknown>;
}

export type MenuItem =
  | MenuActionItem
  | MenuLinkItem
  | MenuDestinationItem
  | MenuDropdownItem
  | MenuSeparatorItem
  | MenuTitleItem
  | MenuCustomItem;

/** Metadata and callback updates; identity, kind and child ownership stay fixed. */
export type MenuItemUpdate = Partial<
  | Omit<MenuActionItem, 'id' | 'type'>
  | Omit<MenuLinkItem, 'id' | 'type'>
  | Omit<MenuDestinationItem, 'id' | 'type'>
  | Omit<MenuDropdownItem, 'id' | 'type' | 'items'>
  | Omit<MenuSeparatorItem, 'id' | 'type'>
  | Omit<MenuTitleItem, 'id' | 'type'>
  | Omit<MenuCustomItem, 'id' | 'type'>
>;

/** Effective presentation and host policy for one registered menu contribution. */
export interface MenuItemState {

  /** Requested visibility preference, independent of host availability. */
  readonly visible: boolean;

  /** Whether the host permits this contribution to be presented and activated. */
  readonly available: boolean;

  /** Whether activation is temporarily disabled. */
  readonly disabled: boolean;

  /** Host-projected current destination or current descendant group. */
  readonly active: boolean;

  /** Whether the item's badge is requested. */
  readonly badgeVisible: boolean;

  /** Effective badge override or registered value. */
  readonly badge: ItemBadge | undefined;
}

/** Host callbacks shared by menu contribution owners. */
export interface MenuServices {

  /** Optional host route adapter for page destinations. */
  destination?: (item: MenuDestinationItem) => void | Promise<void>;

  /** Optional shared shell command authority for registered surface actions. */
  commands?: import('../commands/commandRegistry').CommandRegistry;

  /** Delegates link activation to the host application. */
  navigate(href: string, target?: string, rel?: string): void | Promise<void>;

  /** Reports a contribution failure without throwing from UI event handling. */
  reportError(label: string, error: unknown): void;
}

/**
 * Owns actions, links, destinations, dropdowns and separators with exact cleanup.
 * Maintains item identity, visibility, badges, and cleanup independently of
 * shell views; navigation actions never create or move view content.
 */
export class MenuItems {

  /** Host navigation and error reporting used by contributed actions and links. */
  private readonly services: MenuServices;

  /** Root navigation registrations in presentation order. */
  private readonly roots: ShallowReactive<MenuItem[]>;

  /** Atomic metadata overlays preserve the original registration cleanup token. */
  private readonly updates = shallowReactive(new Map<string, MenuItemUpdate>());

  /** Current position in the retained navigation history. */
  private readonly index: ShallowReactive<
    Map<string, {item: MenuItem; parent?: string}>
  >;

  /** Per-item visibility overrides retained independently of registration data. */
  private readonly visibility: ShallowReactive<Map<string, boolean>>;

  /** Per-item badge visibility overrides. */
  private readonly badges: ShallowReactive<Map<string, boolean>>;

  /** Per-item badge values or fallback presentation data. */
  private readonly values: ShallowReactive<Map<string, ItemBadge | undefined>>;

  /** Cleanup operations for registrations and observers owned by this controller. */
  private readonly removers: Map<string, () => void>;

  /** Prevents operations after this controller has released its resources. */
  private readonly disposed: ShallowRef<boolean, boolean>;

  /** Reactive projection of current registrations and effective presentation preferences. */
  readonly items: ComputedRef<readonly MenuItem[]>;

  /** Connects the controller to its existing per-Frame services and configuration. */
  constructor(services: MenuServices) {
    this.services = services;
    this.find = this.find.bind(this);
    this.register = this.register.bind(this);
    this.removeSeparator = this.removeSeparator.bind(this);
    this.getItemState = this.getItemState.bind(this);
    this.enabled = this.enabled.bind(this);
    this.activate = this.activate.bind(this);
    this.moveItem = this.moveItem.bind(this);
    this.setItemVisible = this.setItemVisible.bind(this);
    this.setBadgeVisible = this.setBadgeVisible.bind(this);
    this.setBadge = this.setBadge.bind(this);
    this.dispose = this.dispose.bind(this);
    this.roots = shallowReactive<MenuItem[]>([]);
    this.index = shallowReactive(
      new Map<
        string,
        {
          item: MenuItem;
          parent?: string;
        }
      >()
    );
    this.visibility = shallowReactive(new Map<string, boolean>());
    this.badges = shallowReactive(new Map<string, boolean>());
    this.values = shallowReactive(new Map<string, ItemBadge | undefined>());
    this.removers = new Map<string, () => void>();
    this.disposed = shallowRef(false);
    this.items = computed<readonly MenuItem[]>(() =>
      this.disposed.value
        ? []
        : Object.freeze(this.roots.map((item) => this.project(item)))
    );
  }

  /** Looks up a current registration without creating or replacing its identity. */
  find(id: string) {
    if (this.disposed.value) return undefined;
    const item = this.index.get(id)?.item;
    const update = this.updates.get(id);
    return item && update
      ? (Object.freeze({...item, ...update}) as MenuItem)
      : item;
  }

  /** Registers a contribution and returns cleanup scoped to that exact registration. */
  register(input: MenuItem) {
    const owner = this;
    if (owner.disposed.value) throw new Error('Frame is disposed');
    const pending = new Map<
      string,
      {
        item: MenuItem;
        parent?: string;
      }
    >();
    const visiting = new Set<MenuItem>();
    function copy(item: MenuItem, parent?: string): MenuItem {
      if (
        !item ||
        typeof item.id !== 'string' ||
        !item.id ||
        visiting.has(item) ||
        pending.has(item.id) ||
        owner.index.has(item.id)
      )
        throw new Error(`Invalid or duplicate menu item: ${item?.id}`);
      if (
        ![
          'action',
          'link',
          'destination',
          'dropdown',
          'separator',
          'title',
          'custom',
        ].includes(item.type)
      )
        throw new Error(`Unknown menu item type: ${item.id}`);
      const allowed = new Set([
        'id',
        'type',
        'label',
        'visible',
        'available',
        'draggable',
        ...(item.type === 'separator'
          ? ['allowRemove']
          : item.type === 'title'
            ? []
            : item.type === 'custom'
              ? ['disabled']
              : ['icon', 'badge', 'disabled']),
        ...(item.type === 'action'
          ? ['run', 'active']
          : item.type === 'link' || item.type === 'destination'
            ? ['href', 'target', 'rel', 'onNavigate', 'active']
            : item.type === 'dropdown'
              ? ['items']
              : item.type === 'custom'
                ? ['component', 'props']
                : []),
      ]);
      if (Object.keys(item).some((key) => !allowed.has(key)))
        throw new Error(`Mixed or unknown navigation fields: ${item.id}`);
      if (
        (item.type !== 'custom' && 'component' in item) ||
        'region' in item ||
        'bar' in item
      )
        throw new Error('Menu items cannot contain panel placement or content');
      if (item.type !== 'separator' && typeof item.label !== 'string')
        throw new Error(`Menu item requires a label: ${item.id}`);
      if (
        (item.type === 'action' && typeof item.run !== 'function') ||
        ((item.type === 'link' || item.type === 'destination') &&
          typeof item.href !== 'string') ||
        (item.type === 'dropdown' && !Array.isArray(item.items))
      )
        throw new Error(`Invalid menu behavior: ${item.id}`);
      if (
        item.type === 'custom' &&
        (!item.component ||
          !['function', 'object'].includes(typeof item.component) ||
          (item.props !== undefined &&
            (!item.props ||
              typeof item.props !== 'object' ||
              Array.isArray(item.props))))
      )
        throw new TypeError(
          `Custom menu item requires a Vue component and optional props: ${item.id}`
        );
      for (const key of [
        'visible',
        'available',
        'draggable',
        'disabled',
      ] as const) {
        if (
          key in item &&
          typeof item[key as keyof MenuItem] !== 'boolean' &&
          item[key as keyof MenuItem] !== undefined
        )
          throw new TypeError(`Menu item ${key} must be boolean: ${item.id}`);
      }
      if (
        'onNavigate' in item &&
        item.onNavigate !== undefined &&
        typeof item.onNavigate !== 'function'
      )
        throw new TypeError(`Menu onNavigate must be a function: ${item.id}`);
      if (
        'active' in item &&
        item.active !== undefined &&
        typeof item.active !== 'boolean' &&
        typeof item.active !== 'function'
      )
        throw new TypeError(
          `Menu active must be boolean or a getter: ${item.id}`
        );
      visiting.add(item);
      const definition = {...item} as MenuItem;
      pending.set(item.id, {item: definition, parent});
      if (
        'icon' in definition &&
        definition.icon &&
        typeof definition.icon !== 'string'
      )
        definition.icon = markRaw(definition.icon);
      if (definition.type === 'custom')
        definition.component = markRaw(definition.component);
      if (definition.type === 'dropdown' && item.type === 'dropdown')
        definition.items = Object.freeze(
          Array.from(item.items, (child) => copy(child, item.id))
        );
      visiting.delete(item);
      return Object.freeze(definition);
    }
    const root = copy(input);
    pending.forEach((entry, id) => owner.index.set(id, entry));
    owner.roots.push(root);
    const remove = () => {
      if (owner.index.get(root.id)?.item !== root) return;
      const at = owner.roots.indexOf(root);
      if (at >= 0) owner.roots.splice(at, 1);
      owner.removers.delete(root.id);
      pending.forEach((_entry, id) => {
        owner.index.delete(id);
        owner.updates.delete(id);
        owner.visibility.delete(id);
        owner.badges.delete(id);
        owner.values.delete(id);
      });
    };
    owner.removers.set(root.id, remove);
    return remove;
  }

  /** Removes a registered separator when its editing permissions allow removal. */
  removeSeparator(id: string) {
    const item = this.find(id);
    if (
      item?.type !== 'separator' ||
      !item.allowRemove ||
      !this.removers.has(id)
    )
      return false;
    this.removers.get(id)!();
    return true;
  }

  /** Reads effective item visibility and badge preferences without exposing mutable maps. */
  getItemState(id: string): MenuItemState | undefined {
    const item = this.find(id);
    if (!item) return undefined;
    return Object.freeze({
      visible: this.visibility.get(id) ?? item.visible !== false,
      available: item.available !== false,
      disabled: 'disabled' in item && !!item.disabled,
      active:
        item.type === 'dropdown'
          ? item.items.some((child) => {
              const state = this.getItemState(child.id);
              return state?.visible && state.available && state.active;
            })
          : (item.type === 'action' ||
              item.type === 'link' ||
              item.type === 'destination') &&
            (typeof item.active === 'function' ? item.active() : !!item.active),
      badgeVisible:
        item.type !== 'separator' &&
        item.type !== 'title' &&
        item.type !== 'custom' &&
        (this.badges.get(id) ?? true),
      badge:
        item.type === 'separator' ||
        item.type === 'title' ||
        item.type === 'custom'
          ? undefined
          : this.values.has(id)
            ? this.values.get(id)
            : item.badge,
    });
  }

  /** Checks this item and its ancestors before allowing activation. */
  enabled(id: string): boolean {
    const entry = this.index.get(id);
    return (
      !this.disposed.value &&
      !!entry &&
      !!this.getItemState(id)?.visible &&
      !!this.getItemState(id)?.available &&
      !this.getItemState(id)?.disabled &&
      (!entry.parent || this.enabled(entry.parent))
    );
  }

  /** Executes an available item through its registered action or host navigation service. */
  async activate(id: string) {
    const item = this.find(id);
    const registration = this.index.get(id);
    if (
      !item ||
      !this.enabled(id) ||
      item.type === 'dropdown' ||
      item.type === 'separator' ||
      item.type === 'title' ||
      item.type === 'custom'
    )
      return false;
    try {
      if (item.type === 'action') await item.run();
      else if (item.onNavigate) await item.onNavigate(item.href);
      else if (item.type === 'destination' && this.services.destination)
        await this.services.destination(item);
      else await this.services.navigate(item.href, item.target, item.rel);
      return !this.disposed.value && this.index.get(id) === registration;
    } catch (error) {
      if (!this.disposed.value) this.services.reportError(item.label, error);
      return false;
    }
  }

  /** Atomically updates one contribution without replacing its registration ownership. */
  update(id: string, patch: MenuItemUpdate): boolean {
    const item = this.find(id);
    if (!item) return false;
    if (!patch || ['id', 'type', 'items'].some((key) => key in patch))
      throw new TypeError(
        'Menu updates cannot change identity, kind or child registrations'
      );
    const update = {...this.updates.get(id), ...patch};
    const candidate = {...item, ...update} as MenuItem;
    const probe = new MenuItems({navigate() {}, reportError() {}});
    try {
      probe.register(candidate);
    } finally {
      probe.dispose();
    }
    this.updates.set(id, Object.freeze(update));
    return true;
  }

  /** Synchronizes active state after the host router confirms its current page. */
  setItemActive(id: string, active: boolean): boolean {
    return this.update(id, {active});
  }

  /** Changes transient activation permission without removing a contribution. */
  setItemDisabled(id: string, disabled: boolean): boolean {
    return this.update(id, {disabled});
  }

  /** Changes host availability independently of retained registration and state. */
  setItemAvailable(id: string, available: boolean): boolean {
    return this.update(id, {available});
  }

  /** Projects metadata overlays through nested collections without rebuilding ownership. */
  private project(item: MenuItem): MenuItem {
    const current = this.find(item.id)!;
    return current.type === 'dropdown'
      ? Object.freeze({
          ...current,
          items: Object.freeze(
            current.items.map((child) => this.project(child))
          ),
        })
      : current;
  }

  /** Reorders a registered root item while respecting drag restrictions. */
  moveItem(id: string, beforeId?: string, source: 'host' | 'user' = 'user') {
    const at = this.roots.findIndex((item) => item.id === id),
      before =
        beforeId === undefined
          ? this.roots.length
          : this.roots.findIndex((item) => item.id === beforeId);
    if (
      this.disposed.value ||
      at < 0 ||
      before < 0 ||
      (source === 'user' && this.roots[at]!.draggable === false)
    )
      return false;
    if (id === beforeId) return true;
    const next = [...this.roots];
    const [item] = next.splice(at, 1);
    next.splice(before > at ? before - 1 : before, 0, item!);
    this.roots.splice(0, this.roots.length, ...next);
    return true;
  }

  /** Updates the visibility preference for a registered menu item. */
  setItemVisible(id: string, value: boolean) {
    if (!this.find(id)) return false;
    this.visibility.set(id, value);
    return true;
  }

  /** Updates the badge visibility preference for an existing contribution. */
  setBadgeVisible(id: string, value: boolean) {
    const item = this.find(id);
    if (
      !item ||
      item.type === 'separator' ||
      item.type === 'title' ||
      item.type === 'custom'
    )
      return false;
    this.badges.set(id, value);
    return true;
  }

  /** Overrides the badge value without changing contribution registration. */
  setBadge(id: string, value?: ItemBadge) {
    const item = this.find(id);
    if (
      !item ||
      item.type === 'separator' ||
      item.type === 'title' ||
      item.type === 'custom'
    )
      return false;
    this.values.set(id, value);
    return true;
  }

  /** Releases resources owned by this controller and prevents subsequent state changes. */
  dispose() {
    this.disposed.value = true;
    this.roots.splice(0);
    this.updates.clear();
    this.removers.clear();
    this.index.clear();
    this.visibility.clear();
    this.badges.clear();
    this.values.clear();
  }
}

/** Apply visibility before removing leading, trailing and adjacent separators. */
export function normalizeMenuItems(
  items: readonly MenuItem[],
  visible: (id: string) => boolean
): MenuItem[] {
  const result: MenuItem[] = [];
  for (const item of items)
    if (
      visible(item.id) &&
      (item.type !== 'separator' ||
        (result.length && result[result.length - 1]!.type !== 'separator'))
    )
      result.push(item);
  if (result[result.length - 1]?.type === 'separator') result.pop();
  return result;
}

/** Opens a browser link with opener isolation for external targets. */
export function navigateBrowserLink(
  href: string,
  target?: string,
  rel?: string
): void {
  if (typeof window === 'undefined') return;
  if (target && target !== '_self')
    window.open(
      href,
      target,
      rel?.split(/\s+/).includes('noreferrer')
        ? 'noopener,noreferrer'
        : 'noopener'
    );
  else window.location.assign(href);
}
