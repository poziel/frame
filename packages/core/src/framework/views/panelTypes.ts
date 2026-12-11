import type {ComponentSource} from '../../components/shared/componentSource';
import type {IconProps} from '../../components/data-display/Icon.vue';
import type {Component, ComputedRef} from 'vue';
import type {PanelContainer} from './panelContainer';
import type {LayoutSplitSide} from '../layout/layoutTreeMove';
import type {PlacementResult} from '../layout/placementLayout';
import type {SurfacePlacement, LayoutAction} from '../layout/placementLayout';
import type {BarSeparatorOptions} from '../layout/barSeparators';
import type {ItemBadge} from '../layout/barTypes';
import type {PanelAction} from './panelAction';

/** Retained item-owned content at one fixed edge of the main content. */
export interface PanelItemContent {

  /** Contributed Vue component, never recreated by geometry changes. */
  component: Component;

  /** Host-owned reactive properties forwarded to that component. */
  props?: Record<string, unknown>;

  /** Theme spacing, independently configurable for this fixed region. */
  padding?: boolean;
}

/** Content contribution owned by a stable item registration. */
export interface PanelItemBase {

  /** Shows the title/action row; fixed regions and panel bars remain separate. */
  showHeader?: boolean;

  /** Action buttons and menus displayed beside this item's title. */
  actions?: readonly PanelAction[];

  /** Adds theme content spacing; defaults to true. */
  padding?: boolean;

  /** Header and selector text color, without changing the background. */
  titleColor?: string;

  /** Selector and section glyph color, independent of title text. */
  iconColor?: string;

  /** Allows this selected item to fill the shell between title and status. */
  maximizable?: boolean;

  /** Stationary regions surrounding the independently scrolling main content. */
  fixed?: Partial<
    Record<'top' | 'bottom' | 'left' | 'right', PanelItemContent>
  >;

  /** Unique identity across all panels of a Frame. */
  id: string;

  /** Host-provided accessible name; reactive getters remain supported. */
  label: string;

  /** Retained expansion preference for grouped section content. */
  collapsed?: boolean;

  /** Optional selector badge. */
  badge?: ItemBadge;

  /** Properties passed to the application component. */
  props?: Record<string, unknown>;

  /** Optional selector icon. */
  icon?: ComponentSource<IconProps>;

  /** Initial content visibility, independent of selector preferences. */
  visible?: boolean;

  /** Initial feature availability. */
  available?: boolean;

  /** Restricts user transfers without blocking trusted host APIs. */
  movable?: boolean;

  /** Restricts user item ordering. */
  reorderable?: boolean;
}

/** Exactly one retained component or an ordered group of child registrations. */
export type PanelItemDefinition = PanelItemBase &
  (
    | {component: Component; children?: never}
    | {children: readonly PanelItemDefinition[]; component?: never}
  );

/** Panel-local selector presentation; selection always belongs to the panel. */
export interface PanelBarDefinition extends BarSeparatorOptions {

  /** Allows user density changes; trusted setters remain available. */
  allowSizeChange?: boolean;

  /** Allows user icon/text changes independently of density. */
  allowDisplayChange?: boolean;

  /** Identity unique within the owning panel. */
  id: string;

  /** Physical panel-frame edge; defaults to top. */
  edge?: 'left' | 'right' | 'top' | 'bottom';

  /** Initial selector visibility; defaults to true. */
  visible?: boolean;

  /** Selector label treatment; defaults to both. */
  display?: 'icons' | 'text' | 'both';

  /** Initial selector density. */
  size?: 'default' | 'compact';

  /** Independent selector availability narrows panel availability. */
  available?: boolean;

  /** Initially hidden selector identities. */
  hidden?: readonly string[];

  /** Initially hidden badge identities. */
  hiddenBadges?: readonly string[];
}

/** Host-defined container identity and initial presentation. */
export interface PanelContainerDefinition {

  /** Position-independent registration identity. */
  id: string;

  /** Accessible label supplied by the host. */
  label: string;

  /** Omit for the main selector, or use an empty array for no selectors. */
  bars?: readonly PanelBarDefinition[];

  /** Initial availability; defaults to true without opening content. */
  available?: boolean;

  /** Initial placement; omission retains a configured dormant reference. */
  placement?: SurfacePlacement;

  /** Surface restrictions narrow globally granted user operations. */
  permissions?: Partial<Record<LayoutAction, boolean>>;

  /** Structural acceptance enforced for all transferred items. */
  acceptsItems?: boolean;
}

/** Exact-registration cleanup with convenient access to its controller. */
export type PanelRegistration<T> = (() => void) & {readonly controller: T};

/** Destination for an explicit item transfer or reordering. */
export interface PanelItemDestination {

  /** Stable destination panel identity. */
  panelId: string;

  /** Insert before this item; omission appends. Unknown IDs are rejected. */
  before?: string;

  /** Reveal/select on transfer; defaults to true. */
  activate?: boolean;

  /** Optional destination group; omission inserts at the panel root. */
  parentId?: string;
}

/** Narrow registry services used by panel instances, with no placement storage. */
export interface PanelContainerServices {

  /** Returns whether this exact panel owns the maximized presentation. */
  maximized?(panelId: string): boolean;

  /** Updates shell-local presentation without mutating intended geometry. */
  maximize?(panelId: string | null): boolean;

  /** Dynamic shell/feature gate supplied by the owning Frame. */
  available?(): boolean;

  /** Moves this panel through the single reserved placement owner. */
  move(
    panel: PanelContainer,
    targetId: string,
    side: LayoutSplitSide
  ): PlacementResult;

  /** Current item definitions in panel order. */
  items(panelId: string): readonly PanelItemDefinition[];

  /** Registers content and returns exact-registration cleanup. */
  registerItem(panel: PanelContainer, item: PanelItemDefinition): () => void;

  /** Tests whether a item can be selected in this panel. */
  selectable(panelId: string, itemId: string): boolean;

  /** Resolves a descendant to its selectable root in this panel. */
  rootItem(panelId: string, itemId: string): string | undefined;

  /** Changes retained group expansion without altering selection. */
  setItemCollapsed(
    panelId: string,
    itemId: string,
    collapsed: boolean
  ): boolean;

  /** Reveals or hides a registered item. */
  setItemVisible(panelId: string, itemId: string, visible: boolean): boolean;

  /** Updates item availability without unregistering it. */
  setItemAvailable(
    panelId: string,
    itemId: string,
    available: boolean
  ): boolean;
}

/** Shared panel selection projection supplied to its selector bars. */
export interface PanelBarSource {

  /** Effective availability of the owning panel. */
  available: ComputedRef<boolean>;

  /** Content owned by the panel, in authoritative order. */
  items: ComputedRef<readonly PanelItemDefinition[]>;

  /** One selected item identity shared by every bar. */
  selectedItemId: ComputedRef<string | null>;

  /** Activates through the owning content controller. */
  open(id?: string): boolean;

  /** Optional interaction path for toggling a selected item's content. */
  activate?(id: string): boolean;
}

/** Validates host-supplied registration identities. */
export function assertPanelIdentity(id: string): void {
  if (typeof id !== 'string' || !id.trim())
    throw new Error('A nonempty registration ID is required');
}
