import {FrameShell, validateShellOptions} from './shell/frameShell';
import type {FrameShellOptions} from './shell/shellTypes';
import type {MenuItem} from './views/menuItems';
import {navigateBrowserLink} from './views/menuItems';
import {ManageMenu} from './views/manageMenu';
import type {FramePickerRequest} from './commands/quickInputController';
import type {FrameNavigationLocation} from './views/shellNavigation';
import type {WorkspaceBannerDefinition} from './workspace/workspaceBanner';
import type {ActivityEntry} from './configuration/activityLog';
import {PreferenceLauncher} from './preferences/preferenceLauncher';
import {QuickInputController} from './commands/quickInputController';
import {ShellLayout} from './layout/shellLayout';
import {ResourceCommands} from './commands/resourceCommands';
import {ShellNavigation} from './views/shellNavigation';
import {ToolbarContributions} from './views/toolbarContributions';
import {WorkspaceBanner} from './workspace/workspaceBanner';
import {ModalRegistry} from './views/modalRegistry';
import {ActivityLog} from './configuration/activityLog';
import type {StatusOptions} from './views/status';
import type {ModalOptions} from '../components/framework/modal';
import type {WorkspaceOptions} from './workspace/workspaceTypes';
import type {ToolbarOptions} from './views/toolbar';
import type {NavigationOptions} from './views/navigation';
import type {FrameMenuItem} from '../components/navigation/generalMenu';
import type {CommandOptions as Command} from './commands/command';
import type {
  QuickMenuItem,
  QuickPickOptions,
} from '../components/framework/quickPick';
import type {ToolbarAction} from './views/toolbar';
import type {ModalDefinition} from '../components/framework/modal';
import {FrameThemeController} from '../themes/runtime/frameThemeController';
import type {ComputedRef, ShallowReactive, ShallowRef} from 'vue';
import type {CommandRegistration} from './commands/command';
import {Keybindings} from './keybindings/keybindings';
import {ModuleRegistry, type FrameModule} from './configuration/moduleRegistry';
import {CommandCenter} from './commands/commandCenter';
import {PermissionRegistry} from './permissions/permissions';
import {HostController} from './configuration/host';
import {effectScope, markRaw, watch} from 'vue';
import {FeatureRegistry} from './features/featureRegistry';
import {ShellPresentation} from './views/shellPresentation';
import {CommandRegistry} from './commands/commandRegistry';
import {BuiltinCommands} from './commands/builtinCommands';
import {Toolbar} from './views/toolbar';
import {ToolbarStatus} from './views/toolbarStatus';
import {Settings} from './settings/settings';
import {SettingsCommands} from './settings/settingsCommands';
import {Status} from './views/status';
import {Notifications} from './views/notifications';
import {Workspace} from './workspace/workspace';
import type {Navigation} from './views/navigation';
import type {ShellLayoutState} from './layout/shellLayout';
import {
  PlacementLayout,
  type PlacementPolicies,
} from './layout/placementLayout';
import type {LayoutNode, LayoutSurfaceRef} from './layout/layoutTree';
import {PanelRegistry} from './views/panelRegistry';
import {ShellSurfaces} from './views/shellSurfaces';
import {validatePlacementSnapshot} from './layout/placementGeometry';
import {
  validateSurfaceLayoutState,
  type FrameLayoutSnapshot,
} from './configuration/frameLayoutSnapshot';

/** Initial services, optional features, and presentation defaults for one Frame instance. */
export interface FrameOptions {

  /** Developer-selected application shell; omitted means desktop. */
  shell?: FrameShellOptions;

  /** Generic reserved layout and user interaction grants; fixed by default. */
  layout?: {
    /** Initial shell spacing; Comfortable keeps normal typography with roomier controls. */
    density?: import('./layout/shellAppearance').LayoutDensity;
    /** Initial UI scale multiplier, between 0.8 and 1.5; defaults to 1. */
    zoom?: number;
    root?: LayoutNode;
    placements?: readonly {
      surface: LayoutSurfaceRef;
      edge: 'left' | 'right' | 'top' | 'bottom';
    }[];
    user?: PlacementPolicies['user'];
    /** Enable dragging and movement context menus independently. */
    interactions?: PlacementPolicies['interactions'];
    /** Source preview shared by all unified-shell movement gestures. */
    dragPreview?: PlacementPolicies['dragPreview'];
    floating?: boolean;
  };

  /** Default sizing and interaction options for shell modals. */
  modal?: ModalOptions;

  /** Initial availability overrides keyed by feature identity. */
  features?: Readonly<Record<string, boolean>>;

  /** Explicit window, file, and external service adapters for this instance. */
  host?: import('./configuration/host').FrameHost;

  /** Initial per-instance theme. Omitted: inherit document CSS tokens. */
  theme?:
    | import('../themes/theme').FrameTheme
    | import('../themes/theme').FrameThemeDefinition;

  /** Initial workspace creation, tab, and interaction policies. */
  workspace?: WorkspaceOptions;

  /** Status contributions and separator interaction defaults. */
  status?: StatusOptions;

  /** Manage button location. Default: bottom (status bar). */
  manageButtonPosition?: 'top' | 'bottom';

  /** Toolbar controls and initial contribution placement. */
  toolbar?: ToolbarOptions;

  /** Field definitions registered within this section. */
  settings?: boolean | import('./settings/settingsTypes').SettingsOptions;

  /** Enables shortcut preferences or supplies their host storage integration. */
  keybindings?: boolean | import('./settings/settingsTypes').SettingsOptions;

  /** Whether transient notification presentation is enabled. */
  notifications?: boolean;

  /** Enable application navigation history and title-bar arrows. Default: false. */
  navigation?: boolean | NavigationOptions;
}

/**
 * Owns one isolated Frame application and coordinates its shell services.
 *
 * Services retain their focused implementations. The root connects registration,
 * commands, layout, presentation, module installation, and disposal. Instance
 * methods remain bound when passed to menus, lifecycle hooks, or host callbacks.
 *
 * @example
 * ```ts
 * const frame = new Frame({settings: true});
 * frame.settings.register({id: 'app', title: 'Application', settings: []});
 * frame.dispose();
 * ```
 */
export class Frame {

  /** Shell identity and navigation, independent of movable content placement. */
  readonly shell: FrameShell;

  /** Single generic shell placement authority, separate from chrome preferences. */
  readonly placement!: PlacementLayout;

  /** Position-independent registered view containers. */
  readonly panels!: PanelRegistry;

  /** Arbitrary docks and independent navigation bars sharing shell placement. */
  readonly surfaces!: ShellSurfaces;

  /** Explicit host default; never automatically persisted. */
  private defaultUnifiedLayout: FrameLayoutSnapshot | undefined;

  /** Restored surface preferences waiting for optional late registrations. */
  private pendingLayoutSurfaces:
    Pick<FrameLayoutSnapshot, 'docks' | 'navigationBars'> | undefined;

  /** Prevents observer callbacks from recursively applying a layout restore. */
  private restoringLayout = false;

  /** Snapshot bar metadata is applied once while late items keep pending slots. */
  private appliedNavigationLayout = new WeakSet<object>();

  /** Distinguishes late registration from ordinary root reordering. */
  private appliedNavigationItems = new WeakMap<object, Set<string>>();

  /** Manage menu content and its status-bar registration. */
  private readonly manageMenu: ManageMenu;

  /** Presentation requests for the settings editor. */
  private readonly settingsLauncher: PreferenceLauncher;

  /** Presentation requests for keyboard shortcut preferences. */
  private readonly keybindingsLauncher: PreferenceLauncher;

  /** Owns command discovery and explicit picker requests. */
  private readonly quickInputController: QuickInputController;

  /** Owns feature-gated layout state, Zen restoration, and presentation reset. */
  private readonly shellLayout: ShellLayout;

  /** Owns resource-derived command definitions and their presentation labels. */
  private readonly resourceCommands: ResourceCommands;

  /** Connects generic navigation history to workspace and view state. */
  private readonly shellNavigation: ShellNavigation;

  /** Owns application toolbar action registrations and their command/status bindings. */
  private readonly toolbarContributions: ToolbarContributions;

  /** Owns the host banner registration and its retained presentation lifecycle. */
  private readonly workspaceBannerController: WorkspaceBanner;

  /** Owns modal registrations, stacking, and presentation activation. */
  private readonly modalRegistry: ModalRegistry;

  /** Owns the bounded, timestamped application session log. */
  private readonly activityLog: ActivityLog;

  /** Initial configuration shared by the owning service constructors. */
  private readonly options: FrameOptions;

  /** Reactive observers belong to this instance rather than a caller's Vue scope. */
  private readonly scope = effectScope(true);

  /** Optional module installation and reverse-order cleanup ownership. */
  private readonly modules!: ModuleRegistry;

  /** Makes application disposal idempotent and rejects later module installation. */
  private disposed = false;

  /** Theme selection, token application, and owned theme attachments. */
  readonly theme!: FrameThemeController;

  /** Explicit window, file, and external host capabilities for this instance. */
  readonly host!: HostController;

  /** Contextual permissions used by commands and application UI. */
  readonly permissions!: PermissionRegistry;

  /** Feature availability shared by shell presentation and execution guards. */
  readonly features!: FeatureRegistry;

  /** Application settings registration, effective values, and persistence. */
  readonly settings!: Settings;

  /** Instance-local notifications and their owned lifetime. */
  readonly notifications!: Notifications;

  /** Monotonic request ID observed by the settings presentation. */
  get settingsRequest(): ShallowRef<number> {
    return this.settingsLauncher.request;
  }

  /** Requested modal or tab destination for settings. */
  get settingsTarget(): ShallowRef<'modal' | 'tab'> {
    return this.settingsLauncher.target;
  }

  /** Monotonic request ID for opening or switching to settings JSON. */
  get settingsJsonRequest(): ShallowRef<number> {
    return this.settingsLauncher.jsonRequest;
  }

  /** Reactive availability of a workspace destination for settings. */
  get canOpenSettingsInTab(): ComputedRef<boolean> {
    return this.settingsLauncher.canOpenInTab;
  }

  /** Monotonic request ID observed by the keyboard-shortcut presentation. */
  get keybindingsRequest(): ShallowRef<number> {
    return this.keybindingsLauncher.request;
  }

  /** Requested modal or tab destination for keyboard shortcuts. */
  get keybindingsTarget(): ShallowRef<'modal' | 'tab'> {
    return this.keybindingsLauncher.target;
  }

  /** Monotonic request ID for opening shortcut JSON. */
  get keybindingsJsonRequest(): ShallowRef<number> {
    return this.keybindingsLauncher.jsonRequest;
  }

  /** Reactive availability of a workspace destination for shortcut preferences. */
  get canOpenKeybindingsInTab(): ComputedRef<boolean> {
    return this.keybindingsLauncher.canOpenInTab;
  }

  /** Host-configurable actions displayed by the shell Manage menu. */
  get manageMenuItems(): ShallowRef<
    readonly FrameMenuItem[],
    readonly FrameMenuItem[]
  > {
    return this.manageMenu.items;
  }

  /** Workspace panes, tabs, focus, and content registration. */
  readonly workspace!: Workspace;

  /** Retained host banner definition, independent of its visibility. */
  get workspaceBanner(): ShallowRef<
    WorkspaceBannerDefinition | undefined,
    WorkspaceBannerDefinition | undefined
  > {
    return this.workspaceBannerController.workspaceBanner;
  }

  /** Ordered modal definitions; the last entry is the active presentation. */
  get modals(): ShallowReactive<ModalDefinition[]> {
    return this.modalRegistry.modals;
  }

  /** Registered toolbar contributions retained across presentation changes. */
  get toolbarActions(): ShallowReactive<ToolbarAction[]> {
    return this.toolbarContributions.toolbarActions;
  }

  /** Toolbar placement, presentation, and registration policy. */
  readonly toolbar!: Toolbar;

  /** Reactive shell arrangement guarded by feature availability. */
  get layout(): ShellLayoutState {
    return this.shellLayout.layout;
  }

  /** Status contributions, separators, and transient messages. */
  readonly status!: Status;

  /** Shared activity and status projection; panel state belongs to its controller. */
  get state(): {entries: ActivityEntry[]; message: string} {
    return {
      entries: this.activityLog.entries,
      message: this.status.message.value.text,
    };
  }

  /** Menu-bar visibility and feature availability. */
  readonly menuBar!: ShellPresentation;

  /** History capture and restoration using the existing workspace and views. */
  get navigation(): Navigation<FrameNavigationLocation> {
    return this.shellNavigation.navigation;
  }

  /** Resets workspace content through navigation history. */
  get resetWorkspace(): () => void {
    return this.shellNavigation.resetWorkspace;
  }

  /** Current picker request and its completion callback, or null. */
  get quickInput(): ShallowRef<FramePickerRequest | null> {
    return this.quickInputController.quickInput;
  }

  /** Combined host and generated definitions supplied to the command registry. */
  private get commandDefinitions(): ComputedRef<Command[]> {
    return this.resourceCommands.commandDefinitions;
  }

  /** Authoritative command registration, discovery, and guarded execution. */
  readonly commands!: CommandRegistry;

  /** Shortcut overrides and shared preference editing state. */
  readonly keybindings!: Keybindings;

  /** Command selection and nested submenu navigation. */
  readonly commandCenter!: CommandCenter;

  /** Bound command registration shared by host and shell APIs. */
  readonly registerCommand!: (command: Command) => CommandRegistration;

  /** Live picker rows for the current category or explicit choice request. */
  get quickInputItems(): ComputedRef<QuickMenuItem[]> {
    return this.quickInputController.quickInputItems;
  }

  /** Bound registry execution path shared by picker and host calls. */
  readonly executeCommand!: (id: string) => Promise<void>;

  /** Whether the shell layout customization overlay is open. */
  get layoutCustomizerOpen(): ShallowRef<boolean> {
    return this.shellLayout.layoutCustomizerOpen;
  }

  /** Releases setting-field command bindings on disposal. */
  private readonly stopSettingsCommands!: () => void;

  /** Coordinates toolbar actions with their status-bar presentations. */
  private readonly toolbarStatus!: ToolbarStatus;

  /** Shares the existing settings.register operation or state with the public shell API. */
  readonly registerSettingsSection!: Frame['settings']['register'];

  /** Shares the existing notifications.notify operation or state with the public shell API. */
  readonly notify!: Frame['notifications']['notify'];

  /** Shares the existing workspaceBanner operation or state with the public shell API. */
  readonly banner!: Frame['workspaceBanner'];

  /** Shares the existing registerWorkspaceBanner operation or state with the public shell API. */
  readonly registerBanner!: Frame['registerWorkspaceBanner'];

  /** Shares the existing openWorkspaceBanner operation or state with the public shell API. */
  readonly openBanner!: Frame['openWorkspaceBanner'];

  /** Shares the existing closeWorkspaceBanner operation or state with the public shell API. */
  readonly closeBanner!: Frame['closeWorkspaceBanner'];

  /** Shares the existing toggleWorkspaceBanner operation or state with the public shell API. */
  readonly toggleBanner!: Frame['toggleWorkspaceBanner'];

  /** Shares the existing workspace.split operation or state with the public shell API. */
  readonly splitWorkspace!: Frame['workspace']['split'];

  /** Shares the existing workspace.close operation or state with the public shell API. */
  readonly closeWorkspacePane!: Frame['workspace']['close'];

  /** Shares the existing workspace.setPane operation or state with the public shell API. */
  readonly setWorkspacePane!: Frame['workspace']['setPane'];

  /**
   * Creates the services and shell wiring for one application instance.
   *
   * @param options - Explicit host adapters, optional features, and shell defaults.
   */
  constructor(options: FrameOptions = {}) {
    validateShellOptions(options.shell);
    markRaw(this);
    this.options = {
      ...options,
      shell: options.shell ? {...options.shell} : undefined,
    };
    this.use = this.use.bind(this);
    this.dispose = this.dispose.bind(this);
    this.openSettingsInTab = this.openSettingsInTab.bind(this);
    this.openSettingsJSON = this.openSettingsJSON.bind(this);
    this.openSetting = this.openSetting.bind(this);
    this.openKeybindings = this.openKeybindings.bind(this);
    this.openKeybindingsInTab = this.openKeybindingsInTab.bind(this);
    this.openKeybindingsInModal = this.openKeybindingsInModal.bind(this);
    this.openKeybindingsJSON = this.openKeybindingsJSON.bind(this);
    this.openSettingsInModal = this.openSettingsInModal.bind(this);
    this.openSettings = this.openSettings.bind(this);
    this.registerWorkspaceBanner = this.registerWorkspaceBanner.bind(this);
    this.openWorkspaceBanner = this.openWorkspaceBanner.bind(this);
    this.closeWorkspaceBanner = this.closeWorkspaceBanner.bind(this);
    this.toggleWorkspaceBanner = this.toggleWorkspaceBanner.bind(this);
    this.closeModal = this.closeModal.bind(this);
    this.openModal = this.openModal.bind(this);
    this.registerToolbarAction = this.registerToolbarAction.bind(this);
    this.record = this.record.bind(this);
    this.setZenMode = this.setZenMode.bind(this);
    this.resetLayout = this.resetLayout.bind(this);
    this.closeQuickInput = this.closeQuickInput.bind(this);
    this.openLayoutCustomizer = this.openLayoutCustomizer.bind(this);
    this.closeLayoutCustomizer = this.closeLayoutCustomizer.bind(this);
    this.openQuickInput = this.openQuickInput.bind(this);
    this.openCommands = this.openCommands.bind(this);
    this.setQuickInputMode = this.setQuickInputMode.bind(this);
    this.showQuickPick = this.showQuickPick.bind(this);
    this.acceptQuickInput = this.acceptQuickInput.bind(this);
    this.resolveMenuItems = this.resolveMenuItems.bind(this);
    const owner = this;
    this.theme = this.scope.run(
      () => new FrameThemeController(this.options.theme)
    )!;
    this.host = this.scope.run(() => new HostController(this.options.host))!;
    this.permissions = this.scope.run(() => new PermissionRegistry())!;
    this.features = this.scope.run(
      () =>
        new FeatureRegistry({
          settings: this.options.settings !== false,
          keybindings: this.options.keybindings !== false,
          notifications: this.options.notifications ?? true,
          navigation: !!this.options.navigation,
          ...this.options.features,
        })
    )!;
    this.settings = this.scope.run(
      () =>
        new Settings(
          typeof this.options.settings === 'object' ? this.options.settings : {}
        )
    )!;
    void this.settings.load().catch(() => {});
    this.notifications = this.scope.run(() => new Notifications())!;
    this.settingsLauncher = new PreferenceLauncher(
      'settings',
      this.features,
      () => this.workspace,
      () => this.settings,
      this.closeQuickInput
    );
    this.keybindingsLauncher = new PreferenceLauncher(
      'keybindings',
      this.features,
      () => this.workspace,
      () => this.keybindings,
      this.closeQuickInput
    );

    this.manageMenu = new ManageMenu();
    this.workspace = this.scope.run(
      () => new Workspace(this.options.workspace)
    )!;
    this.workspaceBannerController = new WorkspaceBanner({
      get shellLayout() {
        return owner.shellLayout;
      },
    });
    this.modalRegistry = new ModalRegistry({
      get quickInputController() {
        return owner.quickInputController;
      },
      get options() {
        return owner.options;
      },
    });
    this.activityLog = new ActivityLog();
    this.toolbarContributions = new ToolbarContributions({
      get commands() {
        return owner.commands;
      },
      get toolbarStatus() {
        return owner.toolbarStatus;
      },
      get toolbar() {
        return owner.toolbar;
      },
    });
    this.toolbar = this.scope.run(
      () => new Toolbar(this.options.toolbar, () => this.toolbarActions)
    )!;
    this.shellLayout = new ShellLayout({
      get features() {
        return owner.features;
      },
      get modalRegistry() {
        return owner.modalRegistry;
      },
      get options() {
        return owner.options;
      },
      get status() {
        return owner.status;
      },
      get toolbar() {
        return owner.toolbar;
      },
    });
    this.status = this.scope.run(
      () =>
        new Status(
          this.layout,
          {
            ...this.options.status,
            visible:
              this.options.shell?.footer ??
              this.options.status?.visible ??
              this.options.shell?.mode !== 'web',
          },
          (id) => {
            this.manageMenu.onStatusRemove(id, this.layout);
          }
        )
    )!;
    this.manageMenu.connect(this.status, this.layout, this.features);
    if (options.layout?.root && options.layout.placements)
      throw new Error('Configure root or placements, not both');
    this.placement = this.scope.run(
      () =>
        new PlacementLayout(
          options.layout?.root ?? {id: 'workspace', kind: 'workspace'},
          {
            user: options.layout?.user,
            interactions: options.layout?.interactions,
            dragPreview: options.layout?.dragPreview,
            floating: options.layout?.floating,
          }
        )
    )!;
    this.panels = this.scope.run(
      () =>
        new PanelRegistry(this.placement, {
          registerCommand: (command) => this.registerCommand(command),
          available: (id) =>
            this.features.isAvailable('shell') &&
            this.features.isAvailable(`frame.panel.${encodeURIComponent(id)}`),
        })
    )!;
    this.surfaces = this.scope.run(
      () =>
        new ShellSurfaces(
          this.placement,
          {
            get commands() {
              return owner.commands;
            },
            navigate: navigateBrowserLink,
            reportError: (label, error) => {
              this.status.show(`Could not run ${label}`, {severity: 'error'});
              this.record(String(error));
            },
          },
          (ref) =>
            this.features.isAvailable('shell') &&
            this.features.isAvailable(
              `frame.${ref.kind}.${encodeURIComponent(ref.id)}`
            )
        )
    )!;
    const node = (id: string): LayoutNode | undefined => {
      const find = (current: LayoutNode): LayoutNode | undefined =>
        current.id === id
          ? current
          : current.kind === 'split'
            ? current.children.map((child) => find(child.node)).find(Boolean)
            : undefined;
      return find(this.placement.root.value);
    };
    const controller = (current: LayoutNode | undefined) =>
      current?.kind === 'surface'
        ? current.surface.kind === 'panel'
          ? this.panels.get(current.surface.id)
          : current.surface.kind === 'dock'
            ? this.surfaces.docks.get(current.surface.id)
            : this.surfaces.menus.get(current.surface.id)
        : undefined;
    this.placement.configure({
      available: (id) =>
        this.features.isAvailable('shell') &&
        (node(id)?.kind === 'workspace'
          ? this.features.isAvailable('workspace')
          : (controller(node(id))?.available.value ?? true)),
      allows: (id, action) =>
        controller(node(id))?.permissions[action] !== false,
    });
    for (const entry of options.layout?.placements ?? []) {
      const result = this.placement.initialize(entry.surface, {
        edge: entry.edge,
      });
      if (!result.ok) throw new Error(result.reason);
    }
    this.placement.setDefault(this.placement.exportSnapshot());
    this.scope.run(() =>
      watch(
        () => [
          this.surfaces.docks.items.value,
          this.surfaces.menus.items.value.map((bar) => [bar, bar.items.value]),
        ],
        () => this.applyPendingSurfaces(),
        {flush: 'sync'}
      )
    );
    this.resourceCommands = new ResourceCommands({
      get panels() {
        return owner.panels;
      },
      get commands() {
        return owner.commands;
      },
      get theme() {
        return owner.theme;
      },
      get workspace() {
        return owner.workspace;
      },
    });
    this.menuBar = this.scope.run(
      () =>
        new ShellPresentation(
          this.features,
          'menuBar',
          () =>
            this.shell.mode.value === 'desktop' && this.layout.menuBarVisible,
          () => {
            this.layout.menuBarVisible = true;
          },
          () => {
            this.layout.menuBarVisible = false;
          }
        )
    )!;
    this.shellNavigation = new ShellNavigation({
      get options() {
        return owner.options;
      },
      get features() {
        return owner.features;
      },
      get workspace() {
        return owner.workspace;
      },
      get panels() {
        return owner.panels;
      },
    });
    this.quickInputController = new QuickInputController({
      submenuEntry: (id) => owner.commandCenter?.entry(id),
      get commands() {
        return owner.commands;
      },
      get features() {
        return owner.features;
      },
      get executeCommand() {
        return owner.executeCommand;
      },
    });
    this.commands = this.scope.run(
      () =>
        new CommandRegistry(
          this.commandDefinitions,
          this.resourceCommands.registerCommandDefinition,
          this.features,
          (command, error) => {
            this.status.show(`Could not run ${command.label}`, {
              severity: 'error',
            });
            this.record(
              `${this.state.message}: ${error instanceof Error ? error.message : String(error)}`
            );
          },
          this.permissions
        )
    )!;
    this.shell = new FrameShell(options.shell, {
      captureChrome: () => this.shellLayout.captureChrome(),
      applyChrome: (chrome) => this.shellLayout.applyChrome(chrome),
      defaultChrome: (mode) => this.shellLayout.defaultChrome(mode),
      available: () => this.features.isAvailable('shell'),
      navigate: navigateBrowserLink,
      reportError: (label, error) => {
        this.status.show(`Could not run ${label}`, {severity: 'error'});
        this.record(String(error));
      },
    });
    this.keybindings = this.scope.run(
      () =>
        new Keybindings(
          this.commands,
          typeof this.options.keybindings === 'object'
            ? this.options.keybindings
            : {}
        )
    )!;
    void this.keybindings.load().catch(() => {});
    this.commandCenter = this.scope.run(
      () =>
        new CommandCenter(
          this.commands,
          this.showQuickPick,
          () => this.openQuickInput(),
          this.closeQuickInput
        )
    )!;

    this.registerCommand = this.commands.register;
    this.executeCommand = this.commands.execute;
    this.registerSettingsSection = this.settings.register;
    this.notify = this.notifications.notify;
    this.banner = this.workspaceBanner;
    this.registerBanner = this.registerWorkspaceBanner;
    this.openBanner = this.openWorkspaceBanner;
    this.closeBanner = this.closeWorkspaceBanner;
    this.toggleBanner = this.toggleWorkspaceBanner;
    this.splitWorkspace = this.workspace.split;
    this.closeWorkspacePane = this.workspace.close;
    this.setWorkspacePane = this.workspace.setPane;
    this.stopSettingsCommands = this.scope.run(
      () => new SettingsCommands(this.settings, this.commands).dispose
    )!;
    new BuiltinCommands(this).install();
    this.toolbarStatus = this.scope.run(() => new ToolbarStatus(this))!;
    this.modules = new ModuleRegistry(this);
    this.scope.run(() => {
      watch(
        this.layoutCustomizerOpen,
        (open) => {
          if (open) this.closeQuickInput();
        },
        {flush: 'sync'}
      );
      watch(
        this.quickInput,
        (request) => {
          if (request) this.closeLayoutCustomizer();
        },
        {flush: 'sync'}
      );
    });
    this.captureLayoutDefaults();
  }

  /** Requests settings in an eligible workspace tab without duplicating it. */
  openSettingsInTab() {
    return this.settingsLauncher.openInTab();
  }

  /** Requests JSON settings when an editor and settings are available. */
  openSettingsJSON() {
    return this.settingsLauncher.openJSON();
  }

  /** Selects a registered setting and opens its settings presentation. */
  openSetting(id: string) {
    return this.settingsLauncher.reveal(id);
  }

  /** Opens shortcut preferences in their retained presentation. */
  openKeybindings() {
    return this.keybindingsLauncher.open();
  }

  /** Requests shortcut preferences in an eligible workspace tab. */
  openKeybindingsInTab() {
    return this.keybindingsLauncher.openInTab();
  }

  /** Requests shortcut preferences in the modal presentation. */
  openKeybindingsInModal() {
    return this.keybindingsLauncher.openInModal();
  }

  /** Requests shortcut JSON when its editor capability is available. */
  openKeybindingsJSON() {
    return this.keybindingsLauncher.openJSON();
  }

  /** Requests settings in the modal presentation without saving its draft. */
  openSettingsInModal() {
    return this.settingsLauncher.openInModal();
  }

  /** Opens settings in its retained modal or tab presentation. */
  openSettings() {
    return this.settingsLauncher.open();
  }

  /** Registers one host banner and returns identity-checked cleanup. */
  registerWorkspaceBanner(banner: WorkspaceBannerDefinition) {
    return this.workspaceBannerController.registerWorkspaceBanner(banner);
  }

  /** Reveals the retained banner when one is registered. */
  openWorkspaceBanner() {
    return this.workspaceBannerController.openWorkspaceBanner();
  }

  /** Hides the banner while retaining its registration. */
  closeWorkspaceBanner() {
    return this.workspaceBannerController.closeWorkspaceBanner();
  }

  /** Toggles the registered banner presentation. */
  toggleWorkspaceBanner() {
    return this.workspaceBannerController.toggleWorkspaceBanner();
  }

  /** Closes the addressed modal, defaulting to the topmost presentation. */
  closeModal(id = this.modals[this.modals.length - 1]?.id) {
    return this.modalRegistry.closeModal(id);
  }

  /** Opens or activates a modal, cancelling conflicting transient interactions. */
  openModal(modal: ModalDefinition) {
    this.closeLayoutCustomizer();
    return this.modalRegistry.openModal(modal);
  }

  /** Registers a toolbar action and its command/status integration. */
  registerToolbarAction(action: ToolbarAction) {
    return this.toolbarContributions.registerToolbarAction(action);
  }

  /** Appends a bounded session-log entry with a stable identity. */
  record(message: string) {
    return this.activityLog.record(message);
  }

  /** Enters or leaves Zen mode while retaining the layout restoration snapshot. */
  setZenMode(enabled: boolean) {
    return this.shellLayout.setZenMode(enabled);
  }

  /** Restores configured shell layout while respecting feature availability. */
  resetLayout() {
    if (this.defaultUnifiedLayout)
      this.restoreLayout(this.defaultUnifiedLayout);
    this.shell.resetPresentation();
    return this.shellLayout.resetLayout(this.shell.mode.value);
  }

  /** Validates user visibility/closing policy immediately before presentation changes. */
  requestPresentation(
    ref: LayoutSurfaceRef,
    visible: boolean,
    action: 'hide' | 'close' = 'hide'
  ): boolean {
    const surface =
      ref.kind === 'panel'
        ? this.panels.get(ref.id)
        : ref.kind === 'dock'
          ? this.surfaces.docks.get(ref.id)
          : this.surfaces.menus.get(ref.id);
    if (
      this.disposed ||
      !surface?.available.value ||
      surface.permissions[action] === false ||
      !this.placement.can(action, this.placement.nodeFor(ref))
    )
      return false;
    if (ref.kind === 'panel')
      return visible
        ? this.panels.get(ref.id)!.open()
        : this.panels.get(ref.id)!.close();
    return ref.kind === 'dock'
      ? this.surfaces.docks.get(ref.id)!.setVisible(visible)
      : this.surfaces.menus.get(ref.id)!.setVisible(visible);
  }

  /** Exports framework geometry and presentation without host data or grants. */
  exportLayout(): FrameLayoutSnapshot {
    const docks = new Map(
      this.pendingLayoutSurfaces?.docks.map((state) => [
        state.id,
        structuredClone(state),
      ]) ?? []
    );
    this.surfaces.docks.items.value.forEach((dock) =>
      docks.set(dock.id, {id: dock.id, visible: dock.snapshot().visible})
    );
    const navigationBars = new Map(
      this.pendingLayoutSurfaces?.navigationBars.map((state) => [
        state.id,
        structuredClone(state),
      ]) ?? []
    );
    for (const bar of this.surfaces.menus.items.value) {
      const snapshot = bar.snapshot();
      const pending = this.pendingLayoutSurfaces?.navigationBars.find(
        (state) => state.id === bar.id
      );
      const entries: MenuItem[] = [];
      const visit = (items: readonly MenuItem[]) => {
        for (const item of items) {
          entries.push(item);
          if (item.type === 'dropdown') visit(item.items);
        }
      };
      visit(bar.items.value);
      const itemStates = new Map(
        pending?.items.map((item) => [item.id, structuredClone(item)]) ?? []
      );
      entries.forEach((item) =>
        itemStates.set(item.id, {
          id: item.id,
          ...bar.itemPresentationState(item.id)!,
        })
      );
      navigationBars.set(bar.id, {
        id: bar.id,
        visible: snapshot.visible,
        orientation: snapshot.orientation,
        justification: snapshot.justification,
        display: snapshot.display,
        size: snapshot.size,
        collapsed: snapshot.collapsed,
        order: pending
          ? [
              ...pending.order,
              ...bar.items.value
                .filter((item) => !pending.order.includes(item.id))
                .map((item) => item.id),
            ]
          : bar.items.value.map((item) => item.id),
        items: [...itemStates.values()],
      });
    }
    return {
      version: 2,
      appearance: {density: this.layout.density, zoom: this.layout.zoom},
      placement: this.placement.exportSnapshot(),
      panels: this.panels.exportState(),
      docks: [...docks.values()],
      navigationBars: [...navigationBars.values()],
    };
  }

  /** Validates all snapshot sections before applying any framework state. */
  restoreLayout(snapshot: unknown): {ok: true} | {ok: false; reason: string} {
    if (this.disposed || this.restoringLayout)
      return {
        ok: false,
        reason: 'Layout cannot be restored during disposal or another restore',
      };
    try {
      snapshot = structuredClone(snapshot);
    } catch {
      return {
        ok: false,
        reason: 'Layout snapshot must contain serializable data only',
      };
    }
    if (!validateSurfaceLayoutState(snapshot))
      return {ok: false, reason: 'Invalid framework layout snapshot'};
    const errors = [
      ...validatePlacementSnapshot(snapshot.placement),
      ...this.panels.validateState(snapshot.panels),
    ];
    if (errors.length) return {ok: false, reason: errors.join('; ')};
    this.restoringLayout = true;
    const previousPlacement = this.placement.exportSnapshot();
    try {
      const placed = this.placement.restore(snapshot.placement);
      if (!placed.ok) return {ok: false, reason: placed.reason};
      if (!this.panels.restoreState(snapshot.panels)) {
        this.placement.restore(previousPlacement);
        return {
          ok: false,
          reason: 'Panel presentation constraints rejected the snapshot',
        };
      }
      this.pendingLayoutSurfaces = structuredClone({
        docks: snapshot.docks,
        navigationBars: snapshot.navigationBars,
      });
      this.appliedNavigationLayout = new WeakSet();
      this.appliedNavigationItems = new WeakMap();
      this.layout.density = snapshot.appearance.density;
      this.layout.zoom = snapshot.appearance.zoom;
    } finally {
      this.restoringLayout = false;
    }
    this.applyPendingSurfaces();
    return {ok: true};
  }

  /** Captures completed host setup as the explicit reset destination. */
  captureLayoutDefaults(): void {
    this.defaultUnifiedLayout = this.exportLayout();
    this.placement.setDefault(this.defaultUnifiedLayout.placement);
    this.panels.setDefault(this.defaultUnifiedLayout.panels);
  }

  /** Applies optional surface preferences when their registrations arrive. */
  private applyPendingSurfaces(): void {
    if (!this.pendingLayoutSurfaces || this.restoringLayout || this.disposed)
      return;
    this.restoringLayout = true;
    try {
      this.pendingLayoutSurfaces.docks =
        this.pendingLayoutSurfaces.docks.filter((state) => {
          const dock = this.surfaces.docks.get(state.id);
          if (!dock) return true;
          dock.setVisible(state.visible);
          return false;
        });
      this.pendingLayoutSurfaces.navigationBars =
        this.pendingLayoutSurfaces.navigationBars.filter((state) => {
          const bar = this.surfaces.menus.get(state.id);
          if (!bar) return true;
          const ids = bar.items.value.map((item) => item.id);
          const previous = this.appliedNavigationItems.get(bar);
          this.appliedNavigationItems.set(bar, new Set(ids));
          if (previous && !ids.some((id) => !previous.has(id))) {
            const reordered = [...ids];
            state.order = state.order.map((id) =>
              ids.includes(id) ? reordered.shift()! : id
            );
            state.order.push(...reordered);
            return true;
          }
          if (!this.appliedNavigationLayout.has(bar)) {
            bar.setVisible(state.visible);
            bar.setDisplay(state.display);
            bar.setSize(state.size);
            bar.setCollapsed(state.collapsed);
            bar.setOrientation(state.orientation);
            bar.setJustification(state.justification);
            this.appliedNavigationLayout.add(bar);
          }
          state.order.forEach((id) => bar.moveItem(id));
          state.items = state.items.filter((item) => {
            if (!bar.find(item.id)) return true;
            bar.setItemVisible(item.id, item.visible);
            bar.setBadgeVisible(item.id, item.badgeVisible);
            bar.setBadge(item.id, item.badge);
            return false;
          });
          return (
            state.items.length > 0 ||
            state.order.some(
              (id) => !bar.items.value.some((item) => item.id === id)
            )
          );
        });
    } finally {
      this.restoringLayout = false;
    }
  }

  /** Opens layout choices in the same exclusive slot as quick input. */
  openLayoutCustomizer(): void {
    if (!this.disposed && this.features.isAvailable('shell'))
      this.layoutCustomizerOpen.value = true;
  }

  /** Dismisses layout choices without changing layout preferences. */
  closeLayoutCustomizer(): void {
    this.layoutCustomizerOpen.value = false;
  }

  /** Cancels the current picker and resolves any pending selection. */
  closeQuickInput() {
    return this.quickInputController.closeQuickInput();
  }

  /** Opens live command discovery for an application or prefix category. */
  openQuickInput(destination: string = 'application') {
    return this.quickInputController.openQuickInput(destination);
  }

  /** Opens Frame command discovery using its reserved prefix. */
  openCommands() {
    return this.quickInputController.openCommands();
  }

  /** Switches a live command request between registered prefix categories. */
  setQuickInputMode(destination: string) {
    return this.quickInputController.setQuickInputMode(destination);
  }

  /** Opens explicit typed choices and resolves selection or cancellation. */
  showQuickPick<T extends QuickMenuItem>(
    items: readonly T[],
    options: QuickPickOptions = {}
  ): Promise<T | undefined> {
    return this.quickInputController.showQuickPick(items, options);
  }

  /** Accepts an available selectable row from the current picker request. */
  acceptQuickInput(id: string, path?: readonly string[]) {
    return this.quickInputController.acceptQuickInput(id, path);
  }

  /** Projects command visibility, shortcuts, and enabled state into menu rows. */
  resolveMenuItems(items: readonly FrameMenuItem[]): FrameMenuItem[] {
    return this.commands.resolveMenuItems(items);
  }

  /**
   * Installs a module and exposes its typed capability on this same instance.
   *
   * @param module - Descriptor defining a unique ID, capability key, and installer.
   * @returns This instance, extended with the installed capability's type.
   * @throws If disposed, if a descriptor conflicts, or if its installation fails.
   */
  use<Key extends string, Capability>(
    module: FrameModule<Key, Capability>
  ): this & Record<Key, Capability> {
    this.modules.install(module);
    return this as this & Record<Key, Capability>;
  }

  /**
   * Disposes installed modules before shell services and owned reactive observers.
   * Repeated calls are harmless. A module cleanup failure still releases the shell.
   * Host-owned native windows and file services are never disposed by Frame.
   */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    try {
      this.modules.dispose();
    } finally {
      try {
        this.disposeServices();
      } finally {
        this.scope.stop();
      }
    }
  }

  /** Releases shell services and retained registrations after module disposal. */
  private disposeServices() {
    this.closeLayoutCustomizer();
    this.shell.dispose();
    this.panels.dispose();
    this.surfaces.dispose();
    this.placement.dispose();
    this.toolbarStatus.dispose();
    this.stopSettingsCommands();
    this.keybindings.dispose();
    this.commandCenter.dispose();
    this.commands.dispose();
    this.permissions.dispose();
    this.features.dispose();
    this.shellLayout.dispose();
    this.host.dispose();
    this.theme.dispose();
    this.manageMenu.dispose();
    this.status.dispose();
    this.shellNavigation.dispose();
    this.quickInputController.dispose();
    this.workspaceBannerController.dispose();
    this.workspace.dispose();
    this.settings.dispose();
    this.notifications.dispose();
    this.modalRegistry.dispose();
    this.toolbar.dispose();
    this.toolbarContributions.dispose();
    this.resourceCommands.dispose();
  }
}

/** Creates a Frame instance through the existing public factory API. */
export function createFrame(options: FrameOptions = {}): Frame {
  return new Frame(options);
}
