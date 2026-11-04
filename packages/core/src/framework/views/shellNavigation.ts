import type {Workspace} from '../workspace/workspace';
import type {FeatureRegistry} from '../features/featureRegistry';
import type {WorkspacePane} from '../workspace/workspaceTypes';
import type {WorkspacePaneContent} from '../workspace/workspaceTypes';
import type {WatchHandle} from 'vue';
import type {
  WorkspaceOperationSource,
  WorkspaceResult,
} from '../workspace/workspaceTypes';
import {effectScope, watch} from 'vue';
import {Navigation} from './navigation';
import type {FrameOptions} from '../frame';
import type {PanelRegistry} from './panelRegistry';
import type {PanelContainer} from './panelContainer';

/** Snapshot retained by Frame's navigation history, independent of presentation instances. */
export interface FrameNavigationLocation {

  /** Retained pane definitions used when restoring plain workspace content. */
  panes: WorkspacePane[];

  /** Focused workspace pane identifier. */
  active: string;

  /** Active tab identifier for each workspace pane. */
  activeTabs: Record<string, string | undefined>;

  /** Registered panel selections and visibility, independent of geometry. */
  panels: Record<string, {visible: boolean; selectedItemId: string | null}>;

  /** Retained expansion preferences for registered groups. */
  collapsed: Record<string, boolean>;
}

/** Narrow dependencies connected by the owning Frame instance. */
export interface ShellNavigationServices {

  /** Initial configuration shared by the owning service constructors. */
  readonly options: FrameOptions;

  /** Feature availability shared by shell presentation and execution guards. */
  readonly features: FeatureRegistry;

  /** Workspace panes, tabs, focus, and content registration. */
  readonly workspace: Workspace;

  /** Owns registered shell views, hierarchy, visibility, selection, and movement. */
  readonly panels: PanelRegistry;
}

/**
 * Connects generic navigation history to workspace and view state.
 * Captured locations preserve content identity and restore selection without undoing pane geometry.
 */
export class ShellNavigation {

  /** Observers belong to this service rather than a caller's temporary scope. */
  private readonly scope = effectScope(true);

  /** Explicit peer services; domain state remains owned by this class. */
  private readonly services: ShellNavigationServices;

  /** History capture and restoration using the existing workspace and views. */
  readonly navigation: Navigation<FrameNavigationLocation>;

  /** Original workspace pane setter used inside navigation restoration. */
  private readonly setPane: (id: string, content: WorkspacePaneContent) => void;

  /** Original tab activation callback captured before history wrapping. */
  private readonly activateWorkspaceTab: (
    id: string,
    source?: WorkspaceOperationSource
  ) => WorkspaceResult;

  /** Resets workspace content through navigation history. */
  readonly resetWorkspace: () => void;

  /** Releases feature-driven navigation history cleanup. */
  private readonly stopNavigationWatch: WatchHandle;

  /** Tracks exact panel objects without retaining unregistered resources. */
  private readonly trackedPanels = new WeakSet<PanelContainer>();

  /** Creates this service with explicit dependencies supplied by Frame. */
  constructor(services: ShellNavigationServices) {
    this.services = services;
    this.dispose = this.dispose.bind(this);
    this.captureLocation = this.captureLocation.bind(this);

    this.navigation = new Navigation({
      adapter:
        typeof this.services.options.navigation === 'object'
          ? this.services.options.navigation
          : undefined,
      enabled: () => this.services.features.navigation,
      capture: this.captureLocation,
      equal: (a, b) =>
        a.active === b.active &&
        JSON.stringify(a.activeTabs) === JSON.stringify(b.activeTabs) &&
        JSON.stringify(a.panels) === JSON.stringify(b.panels) &&
        a.panes.length === b.panes.length &&
        a.panes.every((pane, i) => {
          const other = b.panes[i];
          return (
            other &&
            pane.id === other.id &&
            pane.component === other.component &&
            pane.label === other.label &&
            Object.keys(pane.props ?? {}).length ===
              Object.keys(other.props ?? {}).length &&
            Object.entries(pane.props ?? {}).every(([key, value]) =>
              Object.is(value, other.props?.[key])
            )
          );
        }) &&
        Object.keys(a.collapsed).every(
          (id) => a.collapsed[id] === b.collapsed[id]
        ),
      restore: (location) => {
        // Navigate content without undoing splits, resizing, or closing panes.
        for (const pane of location.panes)
          if (
            this.services.workspace.panes.value.some(
              (current) => current.id === pane.id
            ) &&
            this.services.workspace.paneMode(pane.id) === 'plain'
          )
            this.setPane(pane.id, pane);
        for (const [paneId, tabId] of Object.entries(location.activeTabs))
          if (
            tabId &&
            this.services.workspace.tabs.value.some(
              (tab) => tab.id === tabId && tab.paneId === paneId
            )
          )
            this.services.workspace.activateTab(tabId);
        this.services.workspace.focus(location.active);
        for (const [id, state] of Object.entries(location.panels))
          this.services.panels.get(id)?.restorePresentation(state);
        for (const [id, collapsed] of Object.entries(location.collapsed))
          this.services.panels
            .getItemPanel(id)
            ?.setItemCollapsed(id, collapsed);
      },
    });
    this.setPane = this.services.workspace.setPane;
    this.activateWorkspaceTab = this.services.workspace.activateTab;
    this.resetWorkspace = () =>
      this.navigation.record(this.services.workspace.reset);
    this.stopNavigationWatch = this.scope.run(() =>
      watch(
        () => this.services.features.navigation,
        (enabled) => {
          if (!enabled) this.navigation.clear();
        },
        {flush: 'sync'}
      )
    )!;
    this.scope.run(() =>
      watch(
        () => this.services.panels.items.value,
        (panels) => {
          for (const panel of panels) {
            if (this.trackedPanels.has(panel)) continue;
            this.trackedPanels.add(panel);
            const open = panel.open.bind(panel);
            const close = panel.close.bind(panel);
            const select = panel.select.bind(panel);
            const collapse = panel.setItemCollapsed.bind(panel);
            panel.open = (id) => this.navigation.record(() => open(id));
            panel.close = () => this.navigation.record(close);
            panel.select = (id) => this.navigation.record(() => select(id));
            panel.setItemCollapsed = (id, value) =>
              this.navigation.record(() => collapse(id, value));
          }
        },
        {flush: 'sync', immediate: true}
      )
    );
    this.services.workspace.activateTab = (id, source) =>
      this.navigation.record(() => this.activateWorkspaceTab(id, source));
    this.services.workspace.setPane = (id, content) =>
      this.navigation.record(() => this.setPane(id, content));
  }

  /** Captures navigation state without duplicating workspace ownership. */
  captureLocation(): FrameNavigationLocation {
    return {
      panes: [...this.services.workspace.panes.value],
      active: this.services.workspace.activePane.value,
      activeTabs: {...this.services.workspace.activeTabs.value},
      panels: Object.fromEntries(
        this.services.panels.items.value.map((panel) => [
          panel.id,
          panel.presentationState(),
        ])
      ),
      collapsed: Object.fromEntries(
        this.services.panels.allItems.value.map((item) => [
          item.id,
          item.collapsed === true,
        ])
      ),
    };
  }

  /** Releases state and subscriptions owned by this service. */
  dispose(): void {
    this.stopNavigationWatch();
    this.navigation.dispose();
    this.scope.stop();
  }
}
