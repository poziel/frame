# Desktop and web application shells

The documentation website starts with a desktop shell. Open it with `?shell=web` to construct a separate web presentation. Changing this URL reloads the page and creates a new Frame; an existing instance never changes shell mode.

The web presentation uses protected documentation navigation instead of the Docs catalog panel. This is a Docs host policy; Core web shells can still contain panels.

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

## Configure a fixed presentation

The Docs web header demonstrates a centered Command Center, a leading Help menu with side navigation, and a circular example account menu registered as a custom item in the trailing header menu. Header navigation replaces the leading Help menu when selected. The Command Center uses `header-center`; the account menu is shown only in the web shell. Core supplies the application icon through `FrameRoot`'s shared branding props. The example account menu does not authenticate or sign anyone out; its Settings action opens Frame settings, and other sample actions record demo feedback.

In Web mode, open **Workspace → Customize Layout** to toggle **Command Center** or change how side navigation submenus open. Removing the center contribution lets both header menus use the available width.

Choose `shell.mode` when constructing Frame. `frame.shell.mode.value` is read-only for the instance's lifetime. There is no mode-switching command or Customize Layout selector. Navigation placement, collapse, header visibility and footer visibility remain configurable through their existing APIs and layout choices.

The root is a CSS grid. Its header, body, footer and optional side navigation are siblings; desktop shells do not mount web navigation or web header contributions. A web navigation region is a semantic `<nav class="frame-navigation">`; moving it into the header retains the same navigation component. Hidden headers use the native `hidden` attribute while retaining their content.

Dispose registrations and the Frame instance when the host application unmounts.
