import type {Frame} from '../frame';
import type {CommandOptions as Command} from './command';
import {stepUIZoom, UI_ZOOM_LEVELS} from '../layout/shellAppearance';

/**
 * Installs Frame-owned actions with feature and context guards.
 * Captures original presentation methods before command routing is connected.
 */
export class BuiltinCommands {

  /** Frame whose registries and controllers own these actions. */
  private readonly frame: Frame;

  /** Human-readable context conditions used by shortcut discovery. */
  private readonly contextLabels: Record<string, string> = {
    'frame.workspace.tab.create': 'workspaceCanCreateTab',
    'frame.workspace.tab.close': 'workspaceCanCloseActiveTab',
    'frame.workspace.close': 'workspaceHasMultiplePanes',
    'frame.banner.toggle': 'bannerRegistered',
    'frame.fullscreen': 'hostSupportsFullscreen',
    'frame.settings.openInTab': 'settingsCanOpenInTab',
    'frame.settings.json': 'settingsEditorInstalled',
    'frame.navigation.back': 'navigationCanGoBack',
    'frame.navigation.forward': 'navigationCanGoForward',
    'frame.window.minimize': 'hostSupportsMinimize',
    'frame.window.maximize': 'hostSupportsMaximize',
    'frame.window.close': 'hostSupportsClose',
  };

  /** Creates the installer for one Frame instance. */
  constructor(frame: Frame) {
    this.frame = frame;
  }

  /** Registers built-in shell commands during Frame initialization. */
  install(): void {
    const frame = this.frame;
    frame.commandCenter.register({
      id: 'frame.theme.change',
      label: 'Change theme…',
      feature: 'theme',
      scope: 'frame',
      get items() {
        return [
          {
            id: 'frame.theme.reset',
            label: 'Frame default',
            sectionLabel: 'Default',
            closeOnAccept: false,
            get selected() {
              return frame.theme.current.value === null;
            },
            get disabled() {
              return !frame.commands.isEnabled('frame.theme.reset');
            },
            run: () => frame.commands.execute('frame.theme.reset'),
          },
          ...frame.theme.available.value.map((definition) => {
            const id = 'frame.theme.select.' + definition.id;
            return {
              id,
              label: definition.name,
              closeOnAccept: false,
              get selected() {
                return frame.theme.current.value?.id === definition.id;
              },
              get disabled() {
                return !frame.commands.isEnabled(id);
              },
              run: () => frame.commands.execute(id),
            };
          }),
        ];
      },
    });

    const builtins: Command[] = [
      {
        id: 'frame.theme.reset',
        label: 'Theme: Frame default',
        feature: 'theme',
        commandCenter: false,
        run: frame.theme.reset,
      },
      {
        id: 'frame.keybindings',
        feature: 'keybindings',
        label: 'Keyboard Shortcuts: Open',
        shortcut: 'Ctrl+Shift+,',
        run: frame.openKeybindings,
      },
      {
        id: 'frame.keybindings.openInTab',
        feature: 'keybindings',
        label: 'Keyboard Shortcuts: Open in editor tab',
        enabled: () => frame.canOpenKeybindingsInTab.value,
        run: () => {
          frame.openKeybindingsInTab();
        },
      },
      {
        id: 'frame.keybindings.json',
        feature: 'keybindings',
        label: 'Keyboard Shortcuts: Open keybindings JSON',
        available: () => !!frame.keybindings.editor.value,
        run: () => {
          frame.openKeybindingsJSON();
        },
      },
      {
        id: 'frame.settings.openInTab',
        label: 'Settings: Open in editor tab',
        enabled: () => frame.canOpenSettingsInTab.value,
        run: () => {
          frame.openSettingsInTab();
        },
      },
      {
        id: 'frame.settings.json',
        label: 'Settings: Open settings JSON',
        available: () => !!frame.settings.editor.value,
        run: () => {
          frame.openSettingsJSON();
        },
      },
      {
        id: 'frame.settings',
        label: 'Settings: Open application settings',
        shortcut: 'Ctrl+,',
        enabled: () => frame.features.settings,
        run: frame.openSettings,
      },
      {
        id: 'frame.layout.customize',
        label: 'Layout: Customize layout',
        shortcut: 'Ctrl+Alt+P',
        run: () => {
          frame.openLayoutCustomizer();
        },
      },
      ...(['left', 'right', 'up', 'down'] as const).map((direction) => ({
        id: `frame.workspace.split.${direction}`,
        label: `Workspace: Split ${direction}`,
        visible: () => !!frame.workspace.options.allowPaneCreation,
        enabled: () => frame.workspace.canSplit(),
        run: () => {
          frame.splitWorkspace(direction);
        },
      })),
      {
        id: 'frame.workspace.tab.create',
        label: 'Workspace: New tab',
        shortcut: 'Ctrl+T',
        enabled: () => frame.workspace.canCreateTab(),
        run: async () => {
          await frame.workspace.requestTab(undefined, 'shortcut');
        },
      },
      {
        id: 'frame.workspace.tab.close',
        label: 'Workspace: Close active tab',
        shortcut: 'Ctrl+W',
        enabled: () =>
          frame.workspace.canCloseTab(
            frame.workspace.activeTabs.value[
              frame.workspace.activePane.value
            ] ?? ''
          ),
        run: async () => {
          const id =
            frame.workspace.activeTabs.value[frame.workspace.activePane.value];
          if (id) await frame.workspace.closeTabs([id], 'shortcut');
        },
      },
      {
        id: 'frame.workspace.close',
        label: 'Workspace: Close active pane',
        visible: () =>
          !!frame.workspace.options.allowPaneCreation ||
          frame.workspace.panes.value.length > 1,
        enabled: () => frame.workspace.panes.value.length > 1,
        run: async () => {
          await frame.workspace.requestClosePane();
        },
      },
      {
        id: 'frame.banner.toggle',
        label: 'Layout: Toggle banner',
        enabled: () => !!frame.workspaceBanner.value,
        run: frame.toggleWorkspaceBanner,
      },
      {
        id: 'frame.zen.toggle',
        label: 'Layout: Toggle Zen Mode',
        run: () => frame.setZenMode(!frame.layout.zenMode),
      },
      {
        id: 'frame.fullscreen',
        label: 'Window: Toggle full screen',
        shortcut: 'F11',
        enabled: () => frame.host.window.supports('fullscreen'),
        run: () => frame.host.window.toggleFullscreen(),
      },
      {
        id: 'frame.layout.reset',
        label: 'Layout: Reset layout',
        run: async () => {
          if (frame.host.window.state.value.fullscreen)
            await frame.host.window.toggleFullscreen();
          frame.resetLayout();
          frame.record('Layout reset');
        },
      },
      {
        id: 'frame.commands',
        label: 'Show all commands',
        shortcut: 'Ctrl+Shift+P',
        run: frame.openCommands,
      },
      ...(['minimize', 'maximize', 'close'] as const).map((action) => ({
        id: `frame.window.${action}`,
        label: `Window: ${action === 'maximize' ? 'Maximize or restore' : action === 'minimize' ? 'Minimize' : 'Close application'}`,
        enabled: () => frame.host.window.supports(action),
        run: () => frame.host.window.execute(action),
      })),
    ];
    for (const [key, label] of [
      ['menuBarVisible', 'menu bar'],
      ['statusBarVisible', 'status bar'],
    ] as const) {
      builtins.push({
        id: `frame.layout.${key}`,
        label: `Layout: Toggle ${label}`,
        available: () =>
          key !== 'menuBarVisible' || frame.shell.mode.value === 'desktop',
        run: () => {
          frame.layout[key] = !frame.layout[key];
        },
      });
    }
    for (const mode of ['desktop', 'web'] as const)
      builtins.push({
        id: `frame.shell.${mode}`,
        label: `Shell: Use ${mode}`,
        feature: 'shell',
        available: () => frame.shell.switchingAllowed.value,
        enabled: () => frame.shell.canSetMode(mode),
        run: () => {
          frame.shell.setMode(mode);
        },
      });
    for (const value of ['top', 'center'] as const)
      builtins.push({
        id: `frame.layout.quick.${value}`,
        label: `Layout: Position quick input ${value}`,
        run: () => {
          frame.layout.quickInputPosition = value;
        },
      });
    for (const value of ['default', 'compact', 'comfortable'] as const)
      builtins.push({
        id: `frame.layout.density.${value}`,
        label: `Layout: Use ${value} density`,
        run: () => {
          frame.layout.density = value;
        },
      });
    for (const value of UI_ZOOM_LEVELS)
      builtins.push({
        id: `frame.layout.zoom.${Math.round(value * 100)}`,
        label: `Layout: Set UI zoom to ${Math.round(value * 100)}%`,
        run: () => {
          frame.layout.zoom = value;
        },
      });
    builtins.push(
      {
        id: 'frame.layout.zoom.in',
        label: 'Layout: Zoom UI in',
        shortcut: 'Ctrl+Shift++',
        run: () => {
          frame.layout.zoom = stepUIZoom(frame.layout.zoom, 1);
        },
      },
      {
        id: 'frame.layout.zoom.out',
        label: 'Layout: Zoom UI out',
        shortcut: 'Ctrl+Shift+-',
        run: () => {
          frame.layout.zoom = stepUIZoom(frame.layout.zoom, -1);
        },
      },
      {
        id: 'frame.layout.zoom.reset',
        label: 'Layout: Reset UI zoom',
        shortcut: 'Ctrl+0',
        run: () => {
          frame.layout.zoom = 1;
        },
      }
    );
    for (const command of builtins)
      this.register({
        ...command,
        feature: this.featureFor(command.id),
        quickInput: '>',
        scope: 'frame',
      });

    for (const direction of ['back', 'forward'] as const)
      this.register({
        id: 'frame.navigation.' + direction,
        feature: 'navigation',
        label: 'Navigation: ' + direction,
        quickInput: '>',
        enabled: () =>
          direction === 'back'
            ? frame.navigation.canGoBack
            : frame.navigation.canGoForward,
        run: async () => {
          await frame.navigation[direction]();
        },
      });
    this.register({
      id: 'frame.layout.navigationVisible',
      feature: 'navigation',
      label: 'Layout: Toggle navigation history',
      quickInput: '>',
      run: () => {
        frame.layout.navigationVisible = !frame.layout.navigationVisible;
      },
    });
    this.register({
      id: 'frame.quickInput',
      feature: 'shell',
      label: 'Quick pick',
      quickInput: false,
      shortcut: 'Ctrl+P',
      run: () => frame.openQuickInput(),
    });
  }

  /** Resolves feature ownership from a built-in command identifier. */
  private featureFor(id: string): string {
    if (id === 'frame.layout.menuBarVisible') return 'menuBar';
    if (id === 'frame.layout.statusBarVisible') return 'statusBar';
    if (
      id === 'frame.layout.navigationVisible' ||
      id.startsWith('frame.navigation.')
    )
      return 'navigation';
    if (id.startsWith('frame.banner.') || id.startsWith('frame.layout.banner.'))
      return 'banner';
    if (id.startsWith('frame.theme.')) return 'theme';
    if (id.startsWith('frame.workspace.')) return 'workspace';
    if (id.startsWith('frame.settings')) return 'settings';
    if (id.startsWith('frame.keybindings')) return 'keybindings';
    return 'shell';
  }

  /** Registers an action with its feature and discoverable context conditions. */
  private register(command: Command) {
    const feature = command.feature ?? this.featureFor(command.id);
    const featureId = () =>
      typeof feature === 'function' ? feature() : feature;
    const label =
      this.contextLabels[command.id] ??
      (command.id === 'frame.settings'
        ? ''
        : command.enabled || command.available
          ? 'commandEnabled'
          : '');
    return this.frame.commands.register({
      ...command,
      feature,
      when: () =>
        this.frame.features.isAvailable(featureId()) &&
        (typeof command.available === 'function'
          ? command.available()
          : command.available !== false) &&
        (typeof command.enabled === 'function'
          ? command.enabled()
          : command.enabled !== false) &&
        (!command.when || command.when()),
      whenLabel:
        command.whenLabel ??
        featureId() + 'Available' + (label ? ' && ' + label : ''),
    });
  }
}
