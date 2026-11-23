<script setup lang="ts">
import {editorModule} from '@frame/core/modules/editor';
import {
  computed,
  h,
  markRaw,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
} from 'vue';
import {
  createFrame,
  FrameRoot,
  FrameIcon,
  type FrameMenuItem,
} from '@frame/core';
import DocsCommandCenter from './shell/DocsCommandCenter.vue';
import DocsUserMenu from './shell/DocsUserMenu.vue';
import {documentationNavigation} from './shell/navigation';
import {
  frameMonokaiDark,
  frameMonokaiLight,
  frameDusk,
  vscodeLight2026,
  vscodeHighContrastBlack,
  vscodeHighContrastWhite,
} from '@frame/themes';
import {
  createNotificationHistory,
  NotificationPanel,
} from '@frame/core/modules/notifications';
import AccentPalette from './examples/AccentPalette.vue';
import ApiCatalog from './examples/ApiCatalog.vue';
import {apiViewId, openApiReference} from './examples/apiNavigation';
import {typeDocs} from './examples/typeDocs';
import ComponentCatalog from './examples/ComponentCatalog.vue';
import {createChatPlayground} from './examples/chatPlayground';
import {openChatPlayground} from './examples/chatPlaygroundNavigation';
import {openFeaturePage} from './examples/featureNavigation';
import GuideCatalog from './guides/GuideCatalog.vue';
import {openGuide, guidesViewId} from './guides/navigation';
import {isGuidePageId} from './guides/pages';

import LayoutCatalog from './layouts/LayoutCatalog.vue';
import {openLayout, resolveLayoutPageId} from './layouts/navigation';

import './examples/sample.css';
import './docs.css';
import {openDocumentation} from './markdown/navigation';

// The host application owns its contributions; Frame only renders and routes them.
const frame = createFrame({
  shell: {
    mode: 'desktop',
    allowRuntimeSwitching: true,
    navigation: {
      allowSubmenuCustomization: true,
      label: 'Documentation navigation',
      items: [],
      adapter: {
        navigate: ({href}) => {
          if (location.hash !== href) history.pushState(null, '', href);
          loadTypeReference();
        },
      },
    },
  },
  navigation: true,
  layout: {
    user: {
      resize: true,
      hide: true,
      move: true,
      moveItems: true,
      reorder: true,
    },
  },
}).use(editorModule);
const navigationRegistration = frame.panels.register({
  id: 'docs.navigation',
  label: 'Documentation',
  placement: {edge: 'left'},
  bars: [{id: 'main', edge: 'left', display: 'icons'}],
});
const navigationPanel = navigationRegistration.controller;
const notificationHistory = createNotificationHistory(frame, {statusBar: true});
const removeStatusName = frame.status.register({
  id: 'docs.name',
  kind: 'text',
  label: 'Application name',
  text: 'Frame documentation',
  side: 'left',
});
const removeStatusVersion = frame.status.register({
  id: 'docs.version',
  kind: 'text',
  label: 'Version',
  text: 'Frame 0.1',
  side: 'right',
});
const titleText = ref('Frame (Workspace)');
const showSearch = ref(true);
const desktopMenuItems = computed<FrameMenuItem[]>(() => [
  {
    id: 'view',
    label: 'View',
    children: [
      {id: 'commands', label: 'Commands…', command: 'frame.commands'},
      ...frame.panels.allItems.value.map((item) => ({
        id: item.id,
        label: item.label,
        command: frame.panels.getItemCommand(item.id),
      })),
      {id: 'docs.examples.separator', type: 'separator'},
      {
        id: 'docs.examples',
        label: 'Examples',
        icon: () => h(FrameIcon, {name: 'layout'}),
        children: [
          {
            id: 'docs.examples.docks',
            label: 'Docks playground',
            command: 'demo.docks',
          },
          {
            id: 'docs.examples.chat',
            label: 'AI chat playground',
            command: 'demo.chat.playground',
          },
        ],
      },
    ],
  },
  {
    id: 'layout',
    label: 'Layout',
    children: [
      {
        id: 'customize',
        label: 'Customize layout…',
        command: 'frame.layout.customize',
      },
      {id: 'reset', label: 'Reset layout', command: 'frame.layout.reset'},
      {id: 'fullscreen', label: 'Full screen', command: 'frame.fullscreen'},
    ],
  },
]);

const cleanups: (() => void)[] = [];
cleanups.push(
  frame.shell.headerMenus.leading.register({
    id: 'docs.help',
    type: 'dropdown',
    label: 'Help',
    icon: () => h(FrameIcon, {name: 'question'}),
    items: [
      {id: 'docs.help.title', type: 'title', label: 'Documentation'},
      {
        id: 'docs.help.start',
        type: 'link',
        label: 'Getting Started',
        href: '#/guide/getting-started',
      },
      {
        id: 'docs.help.commands',
        type: 'action',
        label: 'Command Center',
        run: () => frame.openQuickInput(),
      },
    ],
  }),
  frame.shell.headerMenus.trailing.register({
    id: 'docs.workspace',
    type: 'dropdown',
    label: 'Workspace',
    icon: () => h(FrameIcon, {name: 'layout'}),
    items: [
      {
        id: 'docs.workspace.layout',
        type: 'action',
        label: 'Customize Layout',
        icon: () => h(FrameIcon, {name: 'layout'}),
        run: frame.openLayoutCustomizer,
      },
      {id: 'docs.workspace.title', type: 'title', label: 'Example workspace'},
      {
        id: 'docs.workspace.project',
        type: 'action',
        label: 'New project (demo)',
        run: () => frame.record('Demo: New project'),
      },
      {
        id: 'docs.workspace.team',
        type: 'dropdown',
        label: 'Team',
        icon: () => h(FrameIcon, {name: 'organization'}),
        items: [
          {
            id: 'docs.workspace.invite',
            type: 'action',
            label: 'Invite member (demo)',
            run: () => frame.record('Demo: Invite member'),
          },
          {
            id: 'docs.workspace.members',
            type: 'action',
            label: 'Manage members (demo)',
            run: () => frame.record('Demo: Manage members'),
          },
        ],
      },
      {id: 'docs.workspace.separator', type: 'separator'},
      {
        id: 'docs.workspace.guide',
        type: 'link',
        label: 'Getting Started',
        href: '#/guide/getting-started',
      },
    ],
  }),
  frame.shell.headerMenus.trailing.register({
    id: 'docs.create',
    type: 'action',
    label: 'Create',
    icon: () => h(FrameIcon, {name: 'add'}),
    run: () => frame.record('Demo: Create item'),
  }),
  frame.shell.headerMenus.trailing.register({
    id: 'docs.guide',
    type: 'link',
    label: 'Guide',
    href: '#/guide/overview',
    icon: () => h(FrameIcon, {name: 'book'}),
  }),
  frame.shell.headerMenus.trailing.register({
    id: 'docs.account.separator',
    type: 'separator',
  }),
  frame.shell.headerMenus.trailing.register({
    id: 'docs.account',
    type: 'custom',
    label: 'Account menu',
    component: markRaw(DocsUserMenu),
    props: {frame},
  })
);
for (const item of documentationNavigation(frame))
  cleanups.push(frame.shell.navigation.register(item));
const showDocks = () => openLayout(frame, 'docks');
cleanups.push(
  frame.registerCommand({
    id: 'demo.docks',
    label: 'Demo: Open docks playground',
    run: showDocks,
  })
);
const chatPlayground = markRaw(createChatPlayground());
const showChatPlayground = () => openChatPlayground(frame, chatPlayground);
cleanups.push(() => chatPlayground.dispose());
cleanups.push(
  frame.registerCommand({
    id: 'demo.chat.playground',
    label: 'Demo: Open AI chat playground',
    run: showChatPlayground,
  })
);
const themePresets = [
  frameMonokaiDark,
  frameMonokaiLight,
  frameDusk,
  vscodeLight2026,
  vscodeHighContrastBlack,
  vscodeHighContrastWhite,
];
for (const theme of themePresets) cleanups.push(frame.theme.register(theme));
cleanups.push(
  frame.registerCommand({
    id: 'demo.workspace.tabs',
    label: 'Demo: Open workspace tabs',
    enabled: () => frame.workspace.canSplit(),
    run: async () => {
      frame.workspace.configure({
        tabs: {
          allowCreate: true,
          allowClose: true,
          allowMove: true,
          lastTab: 'allow-empty',
        },
      });
      const paneId = frame.splitWorkspace('right');
      frame.workspace.setPaneMode(paneId, 'tabs');
      await frame.workspace.requestTab(paneId);
    },
  })
);
cleanups.push(navigationRegistration, removeStatusName, removeStatusVersion);
cleanups.push(
  frame.registerCommand({
    id: 'features.notifications',
    scope: 'frame',
    label: 'Notifications: Toggle history',
    run: notificationHistory.toggle,
  })
);
cleanups.push(
  navigationPanel.registerItem({
    padding: false,
    id: guidesViewId,
    label: 'Guides',
    icon: () => h(FrameIcon, {name: 'book', size: 20}),
    component: GuideCatalog,
  })
);
cleanups.push(
  navigationPanel.registerItem({
    padding: false,
    id: 'demo.layouts',
    label: 'Layouts',
    icon: () => h(FrameIcon, {name: 'layout', size: 20}),
    component: LayoutCatalog,
  })
);
cleanups.push(
  navigationPanel.registerItem({
    padding: false,
    id: 'demo.components',
    label: 'Components',
    icon: () => h(FrameIcon, {name: 'symbol-class', size: 20}),
    component: ComponentCatalog,
  })
);
cleanups.push(
  navigationPanel.registerItem({
    padding: false,
    id: apiViewId,
    label: 'API',
    icon: () => h(FrameIcon, {name: 'references', size: 20}),
    component: ApiCatalog,
  })
);
cleanups.push(
  navigationPanel.registerItem({
    padding: false,
    id: 'demo.accent-palette',
    label: 'Theming',
    icon: () => h(FrameIcon, {name: 'symbol-color', size: 20}),
    component: AccentPalette,
  })
);
cleanups.push(
  navigationPanel.registerItem({
    padding: false,
    id: 'demo.features',
    label: 'Modules',
    icon: () => h(FrameIcon, {name: 'package', size: 20}),
    component: ComponentCatalog,
    props: {features: true},
  })
);

cleanups.push(
  frame.registerSettingsSection({
    id: 'appearance',
    title: 'Appearance',
    description: 'Arrange Frame around the way you work.',
    settings: [
      {
        id: 'appearance.theme',
        label: 'Theme',
        description:
          'Choose the colors and contrast used throughout the shell.',
        type: 'select',
        default: 'default',
        getValue: () => frame.theme.current.value?.id ?? 'default',
        options: [
          {value: 'default', label: 'Frame default'},
          ...themePresets.map((theme) => ({
            value: theme.id,
            label: theme.name,
          })),
        ],
        onChange: (value) => {
          const theme = themePresets.find((theme) => theme.id === value);
          if (theme) frame.theme.set(theme);
          else frame.theme.reset();
        },
      },
      {
        id: 'appearance.density',
        label: 'Layout density',
        description:
          'Choose how much space shell regions and their controls use.',
        type: 'select',
        default: 'default',
        getValue: () => frame.layout.density,
        options: [
          {
            value: 'default',
            label: 'Default',
            description: 'Roomier regions with resize grips.',
          },
          {
            value: 'compact',
            label: 'Compact',
            description: 'Tighter regions without resize grips.',
          },
        ],
        onChange: (value) => {
          frame.layout.density = value as 'default' | 'compact';
        },
      },
      {
        id: 'appearance.sidebar',
        label: 'Primary sidebar position',
        description:
          'Choose the side of the workspace used by the primary sidebar.',
        type: 'select',
        default: 'left',
        getValue: () => 'left',
        options: [
          {value: 'left', label: 'Left'},
          {value: 'right', label: 'Right'},
        ],
        onChange: (value) => {
          frame.placement.move(
            {kind: 'panel', id: 'docs.navigation'},
            {edge: value as 'left' | 'right'}
          );
        },
      },
      {
        id: 'appearance.centered',
        label: 'Center the workspace',
        description: 'Keep workspace content within a centered column.',
        type: 'checkbox',
        default: false,
        getValue: () => frame.layout.centered,
        onChange: (value) => {
          frame.layout.centered = Boolean(value);
        },
      },
    ],
    children: [
      {
        id: 'appearance.workspace',
        title: 'Workspace',
        description: 'Name and organize this workspace.',
        settings: [
          {
            id: 'workspace.name',
            label: 'Workspace name',
            description: 'Name this workspace for display in the application.',
            type: 'text',
            default: 'Frame (Workspace)',
            getValue: () => titleText.value,
            onChange: (value) => {
              titleText.value = String(value);
            },
          },
          {
            id: 'workspace.width',
            label: 'Centered workspace width',
            description:
              'Set the percentage of available width used by centered workspace content.',
            type: 'range',
            default: 90,
            getValue: () => Math.round(frame.layout.centeredRatio * 100),
            min: 30,
            max: 100,
            step: 1,
            onChange: (value) => {
              frame.layout.centeredRatio = Number(value) / 100;
            },
          },
          {
            id: 'workspace.notes',
            label: 'Workspace notes',
            description: 'Keep a short note about this workspace.',
            type: 'textarea',
            default: 'Keep the workspace focused.',
          },
        ],
      },
    ],
  })
);
cleanups.push(
  frame.registerSettingsSection({
    id: 'application',
    title: 'Application',
    description: 'Set application behavior and project preferences.',
    settings: [
      {
        id: 'application.autosave',
        label: 'Autosave interval (seconds)',
        type: 'number',
        default: 30,
        min: 5,
        max: 300,
        step: 5,
        description:
          'Sample preference for applications that provide autosave.',
      },
      {
        id: 'application.color',
        label: 'Project color',
        description: 'Choose the accent color associated with this project.',
        type: 'color',
        default: '#0078d4',
      },
    ],
  })
);
frame.manageMenuItems.value = [
  {
    id: 'settings',
    label: 'Settings',
    command: 'frame.settings',
    shortcut: 'Ctrl+,',
  },
  {id: 'separator', type: 'separator'},
  {id: 'layout', label: 'Customize layout', command: 'frame.layout.customize'},
  {
    id: 'notifications',
    label: 'Notifications',
    command: 'features.notifications',
  },
];
navigationPanel.open(guidesViewId);
let desktopNavigationPresentation = navigationPanel.presentationState();
cleanups.push(
  watch(
    frame.shell.mode,
    (mode) => {
      if (mode === 'web') {
        desktopNavigationPresentation = navigationPanel.presentationState();
        navigationPanel.disable();
      } else {
        navigationPanel.enable();
        navigationPanel.restorePresentation(desktopNavigationPresentation);
      }
    },
    {flush: 'sync'}
  )
);

const navigationNode = frame.placement.nodeFor({
  kind: 'panel',
  id: 'docs.navigation',
});
const initialRoot = frame.placement.root.value;
if (navigationNode && initialRoot.kind === 'split')
  frame.placement.resize(
    initialRoot.id,
    initialRoot.children.findIndex((child) => child.node.id === navigationNode),
    245
  );
frame.record('Documentation opened');
function loadTypeReference() {
  if (!location.hash) {
    openGuide(frame, 'overview', false);
    return;
  }
  const documentRoute = location.hash.match(/^#\/docs\/([^?]+)/);
  if (documentRoute) {
    try {
      openDocumentation(frame, decodeURIComponent(documentRoute[1]!));
    } catch {
      /* Ignore malformed document URLs. */
    }
    return;
  }
  const feature = location.hash.match(/^#\/(?:modules|features)\/([\w-]+)$/);
  if (feature && openFeaturePage(frame, feature[1]!)) {
    navigationPanel.open('demo.features');
    return;
  }
  if (location.hash === '#/docks') {
    showDocks();
    return;
  }
  const layout = location.hash.match(/^#\/layouts\/(.+)$/);
  const layoutPageId = layout && resolveLayoutPageId(layout[1]!);
  if (layoutPageId) {
    openLayout(frame, layoutPageId, false);
    navigationPanel.open('demo.layouts');
    return;
  }
  if (location.hash === '#/playground/ai-chat') {
    showChatPlayground();
    return;
  }
  const guide = location.hash.match(/^#\/guide\/(.+)$/);
  if (guide && isGuidePageId(guide[1]!)) {
    openGuide(frame, guide[1]!, false);
    return;
  }
  const match = location.hash.match(/^#\/(?:api|types)\/(.+)$/);
  if (!match) return;
  let name: string;
  try {
    name = decodeURIComponent(match[1]!);
  } catch {
    return;
  }
  if (Object.prototype.hasOwnProperty.call(typeDocs, name))
    openApiReference(frame, name, false);
}
onMounted(() => {
  window.addEventListener('hashchange', loadTypeReference);
  loadTypeReference();
  frame.navigation.clear();
  frame.captureLayoutDefaults();
});
onBeforeUnmount(() => {
  window.removeEventListener('hashchange', loadTypeReference);
  cleanups.reverse().forEach((cleanup) => cleanup());
  notificationHistory.dispose();
  frame.dispose();
});
</script>
<template>
  <FrameRoot
    :frame="frame"
    :title-text="titleText"
    :show-search="showSearch"
    :menu-items="desktopMenuItems"
  >
    <template #header-center
      ><DocsCommandCenter
        v-if="showSearch && frame.toolbar.isVisible('commandCenter')"
        :frame="frame"
    /></template>
    <template #overlays>
      <NotificationPanel :frame="frame" :history="notificationHistory" />
    </template>
  </FrameRoot>
</template>
