import {computed, shallowRef, type ComputedRef} from 'vue';
import {MenuItems, type MenuServices} from '../views/menuItems';
import type {BarDisplay} from '../layout/barTypes';
import type {
  FrameShellOptions,
  ShellMode,
  ShellNavigationPlacement,
  ShellChromeState,
  ShellNavigationSubmenu,
  ShellNavigationTrigger,
} from './shellTypes';

/** Validates required shell configuration before Frame allocates other services. */
export function validateShellOptions(options?: FrameShellOptions): void {
  if (options === undefined) return;
  if (
    !options ||
    typeof options !== 'object' ||
    !['desktop', 'web'].includes(options.mode ?? 'desktop')
  ) {
    throw new TypeError('shell.mode must be desktop or web');
  }
  if (
    options.allowRuntimeSwitching !== undefined &&
    typeof options.allowRuntimeSwitching !== 'boolean'
  )
    throw new TypeError('shell.allowRuntimeSwitching must be boolean');
  if (options.header !== undefined && typeof options.header !== 'boolean')
    throw new TypeError('shell.header must be boolean');
  if ((options.mode ?? 'desktop') === 'desktop' && options.header === false)
    throw new TypeError('Desktop shells require a visible header');
  if (options.footer !== undefined && typeof options.footer !== 'boolean')
    throw new TypeError('shell.footer must be boolean');
  if (options.mode === 'web' && !options.navigation)
    throw new TypeError('Web shell requires shell.navigation configuration');
  if (options.headerMenus !== undefined) {
    if (
      !options.headerMenus ||
      typeof options.headerMenus !== 'object' ||
      Array.isArray(options.headerMenus) ||
      Object.keys(options.headerMenus).some(
        (key) => !['leading', 'trailing'].includes(key)
      )
    )
      throw new TypeError(
        'shell.headerMenus requires leading and/or trailing item arrays'
      );
    for (const edge of ['leading', 'trailing'] as const) {
      const probe = new MenuItems({navigate() {}, reportError() {}});
      try {
        const items = options.headerMenus[edge];
        if (items === undefined) continue;
        if (!Array.isArray(items))
          throw new TypeError(`shell.headerMenus.${edge} must be an array`);
        for (const item of items) probe.register(item);
      } finally {
        probe.dispose();
      }
    }
  }
  if (options.navigation !== undefined) {
    if (
      !options.navigation ||
      !Array.isArray(options.navigation.items) ||
      (options.navigation.label !== undefined &&
        (typeof options.navigation.label !== 'string' ||
          !options.navigation.label.trim()))
    ) {
      throw new TypeError(
        'shell.navigation requires items and a nonempty optional label'
      );
    }
    if (
      options.navigation.adapter !== undefined &&
      (!options.navigation.adapter ||
        typeof options.navigation.adapter.navigate !== 'function')
    )
      throw new TypeError('shell.navigation.adapter requires navigate');
    const placement = options.navigation.placement ?? 'header';
    const {submenu, submenuTrigger, allowSubmenuCustomization} =
      options.navigation;
    if (submenu !== undefined && !['popup', 'inline'].includes(submenu))
      throw new TypeError('shell.navigation.submenu must be popup or inline');
    if (
      submenuTrigger !== undefined &&
      !['click', 'hover'].includes(submenuTrigger)
    )
      throw new TypeError(
        'shell.navigation.submenuTrigger must be click or hover'
      );
    if (
      allowSubmenuCustomization !== undefined &&
      typeof allowSubmenuCustomization !== 'boolean'
    )
      throw new TypeError(
        'shell.navigation.allowSubmenuCustomization must be boolean'
      );
    if (
      options.navigation.display !== undefined &&
      !['icons', 'text', 'both'].includes(options.navigation.display)
    )
      throw new TypeError(
        'shell.navigation.display must be icons, text or both'
      );
    if (!['header', 'left', 'right'].includes(placement))
      throw new TypeError(
        'shell.navigation.placement must be header, left or right'
      );
    if (
      options.navigation.collapsed !== undefined &&
      typeof options.navigation.collapsed !== 'boolean'
    )
      throw new TypeError('shell.navigation.collapsed must be boolean');
    if (
      options.mode === 'web' &&
      placement === 'header' &&
      options.header === false
    )
      throw new TypeError('Header navigation requires shell.header');
    const menu = new MenuItems({navigate() {}, reportError() {}});
    try {
      for (const item of options.navigation.items) menu.register(item);
    } finally {
      menu.dispose();
    }
  }
}

/** Frame-owned chrome bridge; routing and menu callbacks retain their existing owner. */
export interface FrameShellServices extends MenuServices {

  /** Reads underlying menu/footer preferences from the common layout controller. */
  captureChrome?: () => ShellChromeState;

  /** Applies preferences through the common controller's current feature policy. */
  applyChrome?: (chrome: ShellChromeState) => void;

  /** Produces first-visit/reset defaults for a requested mode. */
  defaultChrome?: (mode: ShellMode) => ShellChromeState;

  /** Shell availability shared with command execution. */
  available?: () => boolean;
}

/** A mode's own header and chrome preferences; never serialized into content layouts. */
interface ShellProfile {

  /** Requested header visibility in this presentation. */
  header: boolean;

  /** Underlying common preferences, excluding temporary Zen suppression. */
  chrome: ShellChromeState;
}

/** Owns the shell identity and protected navigation outside content geometry. */
export class FrameShell {

  /** Current identity, published only through the guarded transition path. */
  private readonly currentMode;

  /** Requested header visibility; changes never remove active header navigation. */
  private readonly headerRequested;

  /** Protected shell edge, separate from the content placement tree. */
  private readonly placement;

  /** Retained side presentation preference, including when header navigation is active. */
  private readonly sideCollapsed;

  /** Requested header display, retained while side navigation follows collapse. */
  private readonly headerDisplay;

  /** Prevents mutations after the owning Frame releases its shell. */
  private readonly disposed = shallowRef(false);

  /** Immutable host authorization; snapshots and commands cannot grant it. */
  private readonly switchingOptIn: boolean;

  /** Prevents synchronous observers from reentering a transition. */
  private transitioning = false;

  /** True only when the host supplied navigation configuration explicitly. */
  private readonly webConfigured: boolean;

  /** Initial shell identity used to resolve first-visit defaults. */
  private readonly initialMode: ShellMode;

  /** Initial header preference belongs to the initial presentation. */
  private readonly initialHeader: boolean;

  /** Initial web navigation location restored by an explicit reset. */
  private readonly initialPlacement: ShellNavigationPlacement;

  /** Initial collapse preference restored by an explicit reset. */
  private readonly initialCollapsed: boolean;

  /** Configured header presentation restored by reset. */
  private readonly initialDisplay: BarDisplay;

  /** Focused common-layout bridge; no parallel content geometry or route store. */
  private readonly services: FrameShellServices;

  /** Mode-specific presentation memory owned by this one Frame. */
  private readonly profiles = new Map<ShellMode, ShellProfile>();

  /** Read-only authorization; no UI selector is installed automatically. */
  readonly switchingAllowed: ComputedRef<boolean>;

  /** Effective header presentation for the current shell. */
  readonly headerVisible: ComputedRef<boolean>;

  /** Current protected navigation location. */
  readonly navigationPlacement: ComputedRef<ShellNavigationPlacement>;

  /** Requested collapse preference, retained independently of placement. */
  readonly navigationCollapsed: ComputedRef<boolean>;

  /** Collapse applies only to active web side navigation. */
  readonly effectiveNavigationCollapsed: ComputedRef<boolean>;

  /** Host-requested header icon/text presentation. */
  readonly navigationDisplay: ComputedRef<BarDisplay>;

  /** Header preference or the side's expanded/collapsed presentation. */
  readonly effectiveNavigationDisplay: ComputedRef<BarDisplay>;

  /** Read-only host-selected presentation for this Frame. */
  readonly mode: ComputedRef<ShellMode>;

  /** Shell-owned item tree; it has no move, hide, float or placement reference. */
  readonly navigation: MenuItems;

  /** Retained web header contributions, independent of movable layout surfaces. */
  readonly headerMenus: Readonly<{leading: MenuItems; trailing: MenuItems}>;

  /** Accessible shell navigation name, separate from history controls. */
  readonly navigationLabel: string;

  /** Host policy for offering side submenu settings in Customize Layout. */
  readonly allowSubmenuCustomization: boolean;

  /** Requested expanded-side submenu presentation. */
  readonly navigationSubmenu: ComputedRef<ShellNavigationSubmenu>;

  /** Requested pointer activation for side navigation. */
  readonly navigationSubmenuTrigger: ComputedRef<ShellNavigationTrigger>;

  /** Inline presentation applies only to expanded side navigation. */
  readonly effectiveNavigationSubmenu: ComputedRef<ShellNavigationSubmenu>;

  /** Host defaults restored when resetting web layout. */
  private readonly initialSubmenu: ShellNavigationSubmenu;

  /** Host default pointer interaction restored when resetting web layout. */
  private readonly initialSubmenuTrigger: ShellNavigationTrigger;

  /** Retained presentation across header placement and collapse. */
  private readonly submenu = shallowRef<ShellNavigationSubmenu>('popup');

  /** Retained side pointer interaction across shell and placement changes. */
  private readonly submenuTrigger = shallowRef<ShellNavigationTrigger>('click');

  /** Constructs navigation without executing application actions or links. */
  constructor(
    options: FrameShellOptions | undefined,
    services: FrameShellServices
  ) {
    validateShellOptions(options);
    this.services = services;
    this.switchingOptIn = options?.allowRuntimeSwitching === true;
    this.webConfigured = options?.navigation !== undefined;
    this.initialMode = options?.mode ?? 'desktop';
    this.initialHeader = options?.header ?? true;
    this.initialPlacement = options?.navigation?.placement ?? 'header';
    this.initialCollapsed = options?.navigation?.collapsed ?? false;
    this.initialDisplay = options?.navigation?.display ?? 'both';
    this.initialSubmenu = this.submenu.value =
      options?.navigation?.submenu ?? 'popup';
    this.initialSubmenuTrigger = this.submenuTrigger.value =
      options?.navigation?.submenuTrigger ?? 'click';
    this.allowSubmenuCustomization =
      options?.navigation?.allowSubmenuCustomization === true;
    this.navigationSubmenu = computed(() => this.submenu.value);
    this.navigationSubmenuTrigger = computed(() => this.submenuTrigger.value);
    this.effectiveNavigationSubmenu = computed(() =>
      this.mode.value === 'web' &&
      this.placement.value !== 'header' &&
      !this.effectiveNavigationCollapsed.value
        ? this.submenu.value
        : 'popup'
    );
    this.switchingAllowed = computed(
      () => this.switchingOptIn && !this.disposed.value
    );
    this.canSetMode = this.canSetMode.bind(this);
    this.setMode = this.setMode.bind(this);
    this.resetPresentation = this.resetPresentation.bind(this);
    this.currentMode = shallowRef<ShellMode>(options?.mode ?? 'desktop');
    this.mode = computed(() => this.currentMode.value);
    this.headerRequested = shallowRef(options?.header ?? true);
    this.placement = shallowRef<ShellNavigationPlacement>(
      options?.navigation?.placement ?? 'header'
    );
    this.sideCollapsed = shallowRef(options?.navigation?.collapsed ?? false);
    this.headerDisplay = shallowRef<BarDisplay>(this.initialDisplay);
    this.navigationDisplay = computed(() => this.headerDisplay.value);
    this.effectiveNavigationDisplay = computed(() =>
      this.placement.value === 'header'
        ? this.headerDisplay.value
        : this.effectiveNavigationCollapsed.value
          ? 'icons'
          : 'both'
    );
    this.headerVisible = computed(
      () => this.mode.value === 'desktop' || this.headerRequested.value
    );
    this.navigationPlacement = computed(() => this.placement.value);
    this.navigationCollapsed = computed(() => this.sideCollapsed.value);
    this.effectiveNavigationCollapsed = computed(
      () =>
        this.mode.value === 'web' &&
        this.placement.value !== 'header' &&
        this.sideCollapsed.value
    );
    this.setHeaderVisible = this.setHeaderVisible.bind(this);
    this.setNavigationPlacement = this.setNavigationPlacement.bind(this);
    this.setNavigationCollapsed = this.setNavigationCollapsed.bind(this);
    this.setNavigationDisplay = this.setNavigationDisplay.bind(this);
    this.toggleNavigationCollapsed = this.toggleNavigationCollapsed.bind(this);
    this.navigationLabel =
      options?.navigation?.label ?? 'Application navigation';
    const adapter = options?.navigation?.adapter;
    const menuServices: MenuServices = {
      ...services,
      destination: adapter
        ? (item) => adapter.navigate({id: item.id, href: item.href})
        : services.destination,
    };
    this.navigation = new MenuItems(menuServices);
    for (const item of options?.navigation?.items ?? [])
      this.navigation.register(item);
    this.headerMenus = Object.freeze({
      leading: new MenuItems(menuServices),
      trailing: new MenuItems(menuServices),
    });
    for (const edge of ['leading', 'trailing'] as const)
      for (const item of options?.headerMenus?.[edge] ?? [])
        this.headerMenus[edge].register(item);
  }

  /** Checks immutable host policy and the complete destination profile without mutation. */
  canSetMode(mode: ShellMode): boolean {
    if (
      !this.switchingAllowed.value ||
      this.transitioning ||
      this.services.available?.() === false ||
      !['desktop', 'web'].includes(mode) ||
      (mode === 'web' && !this.webConfigured)
    )
      return false;
    const target =
      mode === this.mode.value
        ? {header: this.headerRequested.value}
        : (this.profiles.get(mode) ?? this.initialProfile(mode));
    return mode !== 'web' || this.placement.value !== 'header' || target.header;
  }

  /** Switches through one guarded path; publishes identity only after its chrome is coherent. */
  setMode(mode: ShellMode): boolean {
    if (!this.canSetMode(mode)) return false;
    if (mode === this.mode.value) return true;
    const current = this.mode.value;
    const target = this.profiles.get(mode) ?? this.initialProfile(mode);
    const source = {
      header: this.headerRequested.value,
      chrome:
        this.services.captureChrome?.() ?? this.initialProfile(current).chrome,
    };
    this.transitioning = true;
    try {
      this.profiles.set(current, source);
      this.services.applyChrome?.(target.chrome);
      this.headerRequested.value = target.header;
      this.currentMode.value = mode;
      return true;
    } finally {
      this.transitioning = false;
    }
  }

  /** Resets only the active shell presentation; inactive profiles and host policy survive. */
  resetPresentation(): void {
    if (this.disposed.value || this.transitioning) return;
    const mode = this.mode.value;
    const initial = this.initialProfile(mode);
    this.transitioning = true;
    try {
      if (mode === 'web') {
        if (initial.header) this.headerRequested.value = true;
        this.placement.value = this.initialPlacement;
        this.sideCollapsed.value = this.initialCollapsed;
        this.headerDisplay.value = this.initialDisplay;
        this.submenu.value = this.initialSubmenu;
        this.submenuTrigger.value = this.initialSubmenuTrigger;
      }
      this.headerRequested.value = initial.header;
      this.services.applyChrome?.(initial.chrome);
      this.profiles.set(mode, initial);
    } finally {
      this.transitioning = false;
    }
  }

  /** Rejects hiding a desktop header or a web header that hosts navigation. */
  setHeaderVisible(visible: boolean): boolean {
    if (
      this.disposed.value ||
      this.transitioning ||
      typeof visible !== 'boolean' ||
      (!visible &&
        (this.mode.value === 'desktop' || this.placement.value === 'header'))
    )
      return false;
    this.headerRequested.value = visible;
    return true;
  }

  /** Changes the shell-owned location; invalid combinations leave preferences intact. */
  setNavigationPlacement(placement: ShellNavigationPlacement): boolean {
    if (
      this.disposed.value ||
      this.transitioning ||
      !['header', 'left', 'right'].includes(placement) ||
      (placement === 'header' &&
        this.mode.value === 'web' &&
        !this.headerRequested.value)
    )
      return false;
    this.placement.value = placement;
    return true;
  }

  /** Retains side collapse while leaving header navigation expanded and reachable. */
  setNavigationCollapsed(collapsed: boolean): boolean {
    if (
      this.disposed.value ||
      this.transitioning ||
      typeof collapsed !== 'boolean'
    )
      return false;
    this.sideCollapsed.value = collapsed;
    return true;
  }

  /** Uses the same guarded collapse path as host calls. */
  toggleNavigationCollapsed(): boolean {
    return this.setNavigationCollapsed(!this.sideCollapsed.value);
  }

  /** Updates the retained header preference without overriding side collapse behavior. */
  setNavigationDisplay(display: BarDisplay): boolean {
    if (
      this.disposed.value ||
      this.transitioning ||
      !['icons', 'text', 'both'].includes(display)
    )
      return false;
    this.headerDisplay.value = display;
    return true;
  }

  /** Changes the retained expanded side submenu presentation. */
  setNavigationSubmenu(submenu: ShellNavigationSubmenu): boolean {
    if (
      this.disposed.value ||
      this.transitioning ||
      !['popup', 'inline'].includes(submenu)
    )
      return false;
    this.submenu.value = submenu;
    return true;
  }

  /** Changes pointer activation while retaining keyboard and touch access. */
  setNavigationSubmenuTrigger(trigger: ShellNavigationTrigger): boolean {
    if (
      this.disposed.value ||
      this.transitioning ||
      !['click', 'hover'].includes(trigger)
    )
      return false;
    this.submenuTrigger.value = trigger;
    return true;
  }

  /** Releases registrations; retained controller references cannot reactivate them. */
  dispose(): void {
    this.disposed.value = true;
    this.profiles.clear();
    this.navigation.dispose();
    this.headerMenus.leading.dispose();
    this.headerMenus.trailing.dispose();
  }

  /** Resolves deterministic first-visit defaults without changing live services. */
  private initialProfile(mode: ShellMode): ShellProfile {
    return {
      header: mode === this.initialMode ? this.initialHeader : true,
      chrome: this.services.defaultChrome?.(mode) ?? {
        menuBarVisible: mode === 'desktop',
        statusBarVisible: mode === 'desktop',
      },
    };
  }
}
