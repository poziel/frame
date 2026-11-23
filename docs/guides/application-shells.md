# Desktop and web application shells

The documentation website uses one Frame instance for both presentations. Use **Shell** in the lower-right corner to choose Desktop or Web, then open **Shell options** to try header, left or right navigation, an optional header and footer, and collapsed side navigation. The controls remain available when both regions are hidden. Switching preserves the current documentation page, playground values, workspace panes and registered contributions.

In Web mode, the documentation navigation replaces the Docs catalog panel and its selector bar. Returning to Desktop restores that panel's previous selection, visibility and filter state. This is a Docs host policy; Core web shells can still contain panels.

Desktop is the default. A web shell adds a protected navigation menu outside the movable body layout. Side navigation sits between the full-width header and footer, beside the body. Header navigation shares its row with application content. Panels, docks and movable menus remain inside the body; the workspace holds application views.

## Initialize a shell

```ts
import {createFrame} from '@frame/core';
import {ref} from 'vue';

const currentPath = ref('/overview');
const frame = createFrame({
  shell: {
    mode: 'web',
    header: false,
    footer: false,
    navigation: {
      placement: 'left',
      items: [{
        id: 'overview', type: 'destination', label: 'Overview',
        href: '/overview', active: () => currentPath.value === '/overview',
      }],
      adapter: {
        navigate: ({href}) => {
          // Replace with the host router and update only after accepting the route.
          currentPath.value = href;
        },
      },
    },
  },
});
```

The host owns routing, page rendering and route history. Keep the Frame instance stable while changing pages. Destination anchors retain native modified clicks and new-tab behavior; ordinary activation goes through the adapter. Use a reactive `active` getter tied to the accepted route, or call `frame.shell.navigation.setItemActive(id, active)` when the router changes. An explicit empty `items: []` allows later registrations, each returning a cleanup function.

## Compose and move navigation

```ts
frame.shell.setHeaderVisible(true);
frame.shell.setNavigationPlacement('header');
frame.shell.setNavigationPlacement('right');
frame.shell.setHeaderVisible(false);
frame.shell.setNavigationCollapsed(true);
frame.status.setBarVisible(true);
frame.shell.setNavigationDisplay('icons'); // Header preference: icons, text or both.
```

Header placement requires a visible header. Invalid changes return `false` without changing presentation. Side navigation can be collapsed using its own accessible control. Header navigation scrolls when space is limited. Placement never moves navigation into the body or exposes it to layout dragging, panel maximization or content-layout restoration.

```vue
<FrameRoot :frame="frame">
  <template #header-leading><strong>My application</strong></template>
  <template #header-center><ApplicationBreadcrumbs /></template>
  <template #header-trailing><UserMenu /></template>
  <RouterView />
</FrameRoot>
```

Header slots retain component state when hidden or relocated. The header, body and footer describe structural regions; a menu describes the contribution inside navigation. See [configuration](../configuration/frame-options.md) for zone behavior and [shell naming](../shell/naming.md) for the complete vocabulary.

## Opt into runtime switching

The Docs web header demonstrates a centered Command Center, a leading Help menu with side navigation, and a circular example account menu registered as a custom item in the trailing header menu. Header navigation replaces the leading Help menu when selected. The Command Center uses `header-center`; the account menu is shown only in the web shell. Core supplies the application icon through `FrameRoot`'s shared branding props. The example account menu does not authenticate or sign anyone out; its Settings action opens Frame settings, and other sample actions record demo feedback.

In Web mode, open **Workspace → Customize Layout** to toggle **Command Center** or change how side navigation submenus open. Removing the center contribution lets both header menus use the available width.

```ts
const switchable = createFrame({shell: {
  mode: 'desktop',
  allowRuntimeSwitching: true,
  navigation: {items: []},
}});
switchable.shell.setMode('web');
switchable.shell.setMode('desktop');
```

Switching is disabled by default. Hosts provide their own selector; Frame adds none automatically. Read `frame.shell.mode.value` for the accepted mode and `canSetMode(mode)` to check a transition. The commands `frame.shell.web` and `frame.shell.desktop` use the same guarded path. Web requires explicit navigation configuration even when the initial mode is desktop.

Each mode retains its own header, menu and footer preferences. Switching preserves registered contributions and application content, while closing transient shell popups. Navigation placement and collapse remain web preferences. No layout snapshot can grant switching permission, and no storage is written automatically. Dispose registrations and the Frame instance when the host application unmounts.
