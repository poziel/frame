import type {ComponentSource} from '../../components/shared/componentSource';
import type {Workspace} from '../workspace/workspace';
import type {IconProps} from '../../components/data-display/Icon.vue';
import type {FrameThemeController} from '../../themes/runtime/frameThemeController';
import type {CommandRegistry} from './commandRegistry';
import type {CommandOptions as Command} from './command';
import type {ComputedRef, ShallowReactive} from 'vue';
import {computed, effectScope, shallowReactive} from 'vue';
import type {PanelRegistry} from '../views/panelRegistry';

/** Peer services connected by the owning Frame instance. */
export interface ResourceCommandsServices {

  /** Registered panels and retained content. */
  readonly panels: PanelRegistry;

  /** Authoritative command registration and guarded execution. */
  readonly commands: CommandRegistry;

  /** Theme selection and owned theme attachments. */
  readonly theme: FrameThemeController;

  /** Workspace panes, tabs and focus. */
  readonly workspace: Workspace;
}

/** Projects owned resources into the shared command discovery registry. */
export class ResourceCommands {

  /** Observers owned independently from caller component scopes. */
  private readonly scope = effectScope(true);

  /** Peer services supplied by Frame. */
  private readonly services: ResourceCommandsServices;

  /** Registered host commands awaiting presentation projection. */
  readonly commandMap: ShallowReactive<Map<string, Command>>;

  /** Resource-derived commands. */
  readonly generatedCommands: ComputedRef<Command[]>;

  /** Combined host and generated definitions. */
  readonly commandDefinitions: ComputedRef<Command[]>;

  /** Connects resources without creating content or opening panels. */
  constructor(services: ResourceCommandsServices) {
    this.services = services;
    this.dispose = this.dispose.bind(this);
    this.registerCommandDefinition = this.registerCommandDefinition.bind(this);
    this.commandMap = shallowReactive(new Map<string, Command>());
    this.generatedCommands = this.scope.run(() =>
      computed<Command[]>(() => [
        ...this.services.panels.items.value.flatMap((panel) =>
          (['open', 'close', 'toggle', 'maximize'] as const).map((action) => ({
            id: `frame.panels.${encodeURIComponent(panel.id)}.${action}`,
            label: `Panel: ${action} ${panel.label}`,
            feature: panel.featureId,
            scope: 'frame' as const,
            enabled: () =>
              panel.available.value &&
              (action === 'maximize' ? panel.canMaximize.value : true),
            run: () => {
              panel[action === 'maximize' ? 'toggleMaximized' : action]();
            },
          }))
        ),
        ...this.services.theme.available.value.map((definition) => ({
          id: `frame.theme.select.${definition.id}`,
          label: `Theme: ${definition.name}`,
          commandCenter: false,
          feature: 'theme',
          scope: 'frame' as const,
          run: () => this.services.theme.set(definition),
        })),
        ...this.services.workspace.tabs.value.map((tab) => ({
          id: `frame.workspace.activate.${tab.id}`,
          label: `Workspace: Activate ${tab.title}`,
          icon: tab.icon,
          feature: 'workspace',
          scope: 'frame' as const,
          run: () => {
            this.services.workspace.activateTab(tab.id, 'api');
          },
        })),
      ])
    )!;
    this.commandDefinitions = this.scope.run(() =>
      computed(() => {
        const names = new Map<string, number>();
        for (const view of this.services.panels.allItems.value) {
          const name = view.label.trim().toLowerCase();
          names.set(name, (names.get(name) ?? 0) + 1);
        }
        const presentations = new Map<
          string,
          {label: string; icon?: ComponentSource<IconProps>}
        >();
        for (const view of this.services.panels.allItems.value) {
          const panel = this.services.panels.getItemPanel(view.id);
          const suffix =
            names.get(view.label.trim().toLowerCase())! > 1
              ? ` (${panel?.label ?? 'Unassigned'} / ${view.id})`
              : '';
          const command = this.services.panels.getItemCommand(view.id);
          if (command)
            presentations.set(command, {
              label: `View: ${view.label}${suffix}`,
              icon: view.icon,
            });
        }
        return [...this.commandMap.values()]
          .map((command) => ({...command, ...presentations.get(command.id)}))
          .concat(
            this.generatedCommands.value.filter(
              (command) => !this.commandMap.has(command.id)
            )
          );
      })
    )!;
  }

  /** Registers a host command with exact-registration cleanup. */
  registerCommandDefinition(command: Command) {
    if (this.commandMap.has(command.id))
      throw new Error(`Command already registered: ${command.id}`);
    const definition = {...command, feature: command.feature ?? 'application'};
    this.commandMap.set(command.id, definition);
    return () => {
      if (this.commandMap.get(command.id) === definition)
        this.commandMap.delete(command.id);
    };
  }

  /** Releases command definitions and owned subscriptions. */
  dispose(): void {
    this.commandMap.clear();
    this.scope.stop();
  }
}
