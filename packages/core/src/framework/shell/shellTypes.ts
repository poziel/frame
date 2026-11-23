import type {MenuItem, MenuDestinationItem} from '../views/menuItems';
import type {BarDisplay} from '../layout/barTypes';

/** Application presentation chosen by the host, independent of native hosting. */
export type ShellMode = 'desktop' | 'web';

/** Protected web navigation location, independent of movable layouts. */
export type ShellNavigationPlacement = 'header' | 'left' | 'right';

/** Presentation of submenus in expanded side navigation. */
export type ShellNavigationSubmenu = 'popup' | 'inline';

/** Pointer interaction used to open side navigation categories. */
export type ShellNavigationTrigger = 'click' | 'hover';

/** Host-owned routing integration; Frame does not install routes or a history listener. */
export interface ShellNavigationAdapter {

  /** Requests a page; the host updates active state after accepting navigation. */
  navigate(
    destination: Pick<MenuDestinationItem, 'id' | 'href'>
  ): void | Promise<void>;
}

/** Required shell-owned menu, independent of movable layout registrations. */
export interface ShellNavigationOptions {

  /** Accessible name; defaults to Application navigation. */
  label?: string;

  /** Initial contributions; an explicit empty array supports later registration. */
  items: readonly MenuItem[];

  /** Optional adapter for destination items; plain links keep browser navigation. */
  adapter?: ShellNavigationAdapter;

  /** Header by default; side navigation sits between the full-width header/footer. */
  placement?: ShellNavigationPlacement;

  /** Requested side collapse preference; header presentation always stays expanded. */
  collapsed?: boolean;

  /** Header item presentation; defaults to both. Side presentation follows collapse. */
  display?: BarDisplay;

  /** Expanded side submenu presentation; defaults to popup. */
  submenu?: ShellNavigationSubmenu;

  /** Side submenu pointer interaction; defaults to click. */
  submenuTrigger?: ShellNavigationTrigger;

  /** Exposes side submenu preferences in Customize Layout. */
  allowSubmenuCustomization?: boolean;
}

/** Menu/footer preferences bridged through the existing common layout owner. */
export interface ShellChromeState {

  /** Requested desktop menu visibility, excluding temporary Zen suppression. */
  readonly menuBarVisible: boolean;

  /** Requested footer presentation, subject to feature availability. */
  readonly statusBarVisible: boolean;
}

/** Shared initial shell preferences, separate from content placement snapshots. */
interface ShellPresentationOptions {

  /** Explicit host authorization for runtime desktop/web switching; defaults false. */
  allowRuntimeSwitching?: boolean;

  /** Initial footer visibility; desktop defaults true and web defaults false. */
  footer?: boolean;

  /** Web header menus. Header navigation temporarily replaces the leading menu. */
  headerMenus?: ShellHeaderMenusOptions;
}

/** Initial contributions for the two protected web header menu regions. */
export interface ShellHeaderMenusOptions {

  /** Actions shown with side navigation; retained while header navigation is active. */
  leading?: readonly MenuItem[];

  /** Actions and custom controls shown at the trailing edge in all web placements. */
  trailing?: readonly MenuItem[];
}

/** Desktop compatibility default or an explicitly configured web shell. */
export type FrameShellOptions = ShellPresentationOptions &
  (
    | {mode?: 'desktop'; header?: true; navigation?: ShellNavigationOptions}
    | {mode: 'web'; header?: boolean; navigation: ShellNavigationOptions}
  );
