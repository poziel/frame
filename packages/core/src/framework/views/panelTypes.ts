import type {Component, ComputedRef} from 'vue';
import type {PanelContainer} from './panelContainer';
import type {LayoutSplitSide} from '../layout/layoutTreeMove';
import type {PlacementResult} from '../layout/placementLayout';

/** Content contribution owned by a stable view registration. */
export interface PanelViewDefinition {

  /** Unique identity across all panels of a Frame. */
  id: string;

  /** Host-provided accessible name; reactive getters remain supported. */
  label: string;

  /** Application component retained independently of its presentation. */
  component: Component;

  /** Properties passed to the application component. */
  props?: Record<string, unknown>;

  /** Optional selector icon. */
  icon?: Component;

  /** Initial content visibility, independent of selector preferences. */
  visible?: boolean;

  /** Initial feature availability. */
  available?: boolean;
}

/** Panel-local selector presentation; selection always belongs to the panel. */
export interface PanelBarDefinition {

  /** Identity unique within the owning panel. */
  id: string;

  /** Physical panel-frame edge; defaults to top. */
  edge?: 'left' | 'right' | 'top' | 'bottom';

  /** Initial selector visibility; defaults to true. */
  visible?: boolean;

  /** Selector label treatment; defaults to both. */
  display?: 'icons' | 'text' | 'both';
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
}

/** Exact-registration cleanup with convenient access to its controller. */
export type PanelRegistration<T> = (() => void) & {readonly controller: T};

/** Destination for an explicit view transfer or reordering. */
export interface PanelViewDestination {

  /** Stable destination panel identity. */
  panelId: string;

  /** Insert before this view; omission appends. Unknown IDs are rejected. */
  before?: string;

  /** Reveal/select on transfer; defaults to true. */
  activate?: boolean;
}

/** Narrow registry services used by panel instances, with no placement storage. */
export interface PanelContainerServices {

  /** Moves this panel through the single reserved placement owner. */
  move(
    panel: PanelContainer,
    targetId: string,
    side: LayoutSplitSide
  ): PlacementResult;

  /** Current view definitions in panel order. */
  views(panelId: string): readonly PanelViewDefinition[];

  /** Registers content and returns exact-registration cleanup. */
  registerView(panel: PanelContainer, view: PanelViewDefinition): () => void;

  /** Tests whether a view can be selected in this panel. */
  selectable(panelId: string, viewId: string): boolean;

  /** Reveals or hides a registered view. */
  setViewVisible(panelId: string, viewId: string, visible: boolean): boolean;

  /** Updates view availability without unregistering it. */
  setViewAvailable(
    panelId: string,
    viewId: string,
    available: boolean
  ): boolean;
}

/** Shared panel selection projection supplied to its selector bars. */
export interface PanelSelectorSource {

  /** Effective availability of the owning panel. */
  available: ComputedRef<boolean>;

  /** Content owned by the panel, in authoritative order. */
  views: ComputedRef<readonly PanelViewDefinition[]>;

  /** One selected view identity shared by every bar. */
  selectedViewId: ComputedRef<string | null>;

  /** Activates through the owning content controller. */
  open(id?: string): boolean;
}

/** Validates host-supplied registration identities. */
export function assertPanelIdentity(id: string): void {
  if (typeof id !== 'string' || !id.trim())
    throw new Error('A nonempty registration ID is required');
}
