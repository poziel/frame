# Configuring Frame

Create one root Frame for each independently owned application shell. `FrameRoot` renders that instance. The host contributes Vue components, commands, backend adapters and persistence policies; Frame coordinates shell state and lifecycle.

```ts
import {createFrame} from '@frame/core';

const frame = createFrame({
  navigation: true,
  settings: true,
  notifications: true,
  layout: {
    density: 'comfortable', // 'default', 'compact', or 'comfortable'
    zoom: 1.1, // UI scale multiplier, 0.8 through 1.5
    user: {move: true, resize: true, reorder: true, moveItems: true},
    floating: false,
    interactions: {drag: true, contextMenu: true},
  },
  workspace: {allowPaneCreation: true},
});
const inspector = frame.panels.register({
  id: 'inspector', label: 'Inspector', placement: {edge: 'right'},
}).controller;
```

## Layout configuration

Density and UI zoom are independent per-instance preferences. Comfortable keeps
Normal typography with roomier controls, panel bars, navigation, menu rows, and
shell chrome. Zoom scales all shell and workspace UI, including owned portals.
It does not change an application's document or canvas zoom model.

Update `frame.layout.density` and `frame.layout.zoom` directly. Invalid density
names and non-finite or out-of-range zoom factors throw before changing state.
`frame.resetLayout()` restores the configured initial preferences. Customize
Layout offers all three densities and 80%, 90%, 100%, 110%, 125%, and 150% zoom.
Command Center includes zoom in, zoom out, reset zoom, and individual presets.
The default shortcuts are `Ctrl+Shift++` to zoom in, `Ctrl+Shift+-` to zoom out,
and `Ctrl+0` to reset to 100%. These can be changed through keybindings.
No storage is written automatically; persistence remains host-owned.

`layout.root` accepts a validated reserved split tree. `layout.placements` accepts an ordered array of `{surface, edge}` records; choose one input, as they are mutually exclusive. Every surface reference has a kind (`panel`, `dock` or `navigationBar`) and a host-defined ID. Registrations can follow tree construction; unresolved leaves remain dormant.

`layout.user` accepts partial boolean grants for `move`, `resize`, `float`, `hide`, `close`, `moveItems` and `reorder`. Every omitted grant is false. Surface `permissions` narrow global grants. Host construction and API operations bypass user interaction locks while respecting availability and structural acceptance.

`layout.floating` explicitly enables floating geometry. A bounded dock overlay remains a different placement. Neither configuration nor registration creates native windows or starts backend work.

Live geometry belongs to `frame.placement`. Panel collection, selection and local selectors belong to `frame.panels`; docks and menus belong to `frame.surfaces`. [Unified layouts](../shell/unified-layout.md) covers operations and snapshots.

## Availability and presentation

`features` configures shared Frame feature availability, including shell, workspace, menu, status and optional services. Registered panels have dynamic feature IDs exposed as `panel.featureId`; use that ID through `frame.features` when feature-level control is needed. Controller `setAvailable`, `enable` and `disable` provide the contribution's own availability policy.

Availability is separate from visibility. Closing a panel retains registration and selection; disabling closes it and prevents opening. Enabling restores availability without opening. User permissions neither enable a feature nor override target acceptance.

## Other instance options

| Option          | Purpose                                                                    |
| --------------- | -------------------------------------------------------------------------- |
| `host`          | Browser, Tauri, Electron or a custom host integration.                     |
| `theme`         | A validated theme; omission inherits document tokens.                      |
| `settings`      | Enable the settings service or supply its storage and editing integration. |
| `notifications` | Configure transient notification presentation.                             |
| `navigation`    | Enable Back/Forward history; independent of registered menus.              |
| `status`        | Initial status service configuration and items.                            |
| `workspace`     | Pane and document-tab behavior.                                            |
| `toolbar`       | Application title toolbar presentation.                                    |
| `features`      | Initial shared feature availability.                                       |

Standalone controls continue to use their own props, events and slots without requiring a Frame instance. Optional runtime modules are installed through typed `.use(descriptor)` capabilities where implemented; Tailwind remains build tooling. See the emitted `FrameOptions` declaration for the complete current option contract.

Read [host integration](../guides/hosts.md), [theme tokens](../styling/theme-variables.md) and [shell contributions](../shell/README.md) for the corresponding ownership contracts.

## Desktop and web shells

Omitting `shell` keeps the desktop header, application menus and status footer. Select the initial web shell explicitly:

```ts
const frame = createFrame({
  shell: {
    mode: 'web',
    navigation: {
      label: 'Application navigation',
      items: [{id: 'help', type: 'link', label: 'Help', href: '/help'}],
    },
    footer: false,
  },
});
```

A web shell requires `shell.navigation` with an explicit `items` array. An empty array supports later `frame.shell.navigation.register(item)` contributions. The returned disposer removes only that registration. Actions, links, dropdowns and separators use the shared menu contract; creating Frame does not execute them. Invalid configuration fails before other Frame services initialize.

`frame.shell.mode.value` is read-only. `frame.shell.navigation` belongs to the shell, not `frame.surfaces.menus` or the placement tree. It has no movable surface reference, so panel maximization, Zen Mode, content visibility commands and saved-layout restoration cannot remove it. Desktop menus and fallback menu buttons are not rendered in web mode. `frame.navigation` remains the independent Back/Forward history service.

The web footer starts hidden; use `shell.footer: true` or explicit status presentation to show it, subject to feature availability. Shell selection is independent of browser/native hosting and is not saved inside content-layout snapshots. Runtime desktop/web switching is disabled by default; navigation placement and optional regions are controlled independently below.

## Host-routed destinations

Use `type: 'destination'` for pages handled by the shell's host adapter. Dropdowns group destinations; ordinary `link` and `action` items keep their own behavior.

```ts
const frame = createFrame({shell: {
  mode: 'web',
  navigation: {
    adapter: {navigate: ({href}) => router.push(href)},
    items: [{
      id: 'reports', type: 'destination', label: 'Reports', href: '/reports',
      active: () => currentRoute.value === '/reports',
    }],
  },
}});
```

The router and current-route value above are host-owned. Read active state from a reactive getter, or synchronize it explicitly with `frame.shell.navigation.setItemActive(id, boolean)` after the host accepts a route. Direct route changes and browser Back/Forward use that same host integration. Frame does not optimistically select a page or install a second router/history listener.

Destination anchors retain real hrefs and native Ctrl/Meta/Shift clicks, middle clicks and explicit targets such as `_blank`. Ordinary primary activation goes through the adapter; without one, it falls back to browser navigation. A per-item `onNavigate` overrides the shared adapter for that contribution. Disabled or unavailable items and their descendants cannot activate.

Use `setItemAvailable`, `setItemDisabled` and `update(id, patch)` to change current contributions. Updates validate atomically and may replace labels, hrefs or callbacks while preserving original registration cleanup. Identity, item kind and child ownership stay fixed; dispose and register a new tree for structural changes. Removing a registration releases its updates and callbacks, and stale disposers cannot remove a replacement. Host policies and active route state are not written into layout snapshots.

## Navigation placement and optional regions

Desktop headers are required. `shell.header: false` is rejected for the desktop/default shell, and `setHeaderVisible(false)` returns `false` while in desktop mode. Use a web shell with side navigation when a headerless application is intended. A web header that hosts navigation also remains required; left and right web navigation can still use an optional header.

When a web header is hidden with navigation on the left, Frame presents the application logo first inside navigation. Expanded navigation includes the application name; collapsed navigation keeps the icon. It uses the same `FrameRoot` branding props and defaults as the header, without adding a synthetic destination to the application's menu registrations.

Web headers contain two protected menus. Configure `shell.headerMenus.leading` and `shell.headerMenus.trailing` with arrays of shared `MenuItem` definitions, or register later through `frame.shell.headerMenus.leading.register(item)` and `.trailing.register(item)`. The returned disposer removes only that registration. These menus have their own item identities and disposal lifetime per Frame instance; they are not movable surfaces. Header destinations use the same optional navigation adapter as protected navigation.

With side navigation, both header menus are available. With header navigation, the navigation menu takes the leading menu's place; the configured leading contributions remain registered and return when side navigation is selected. The trailing menu remains available in every web placement. Without `header-center` content, the menus share the available header width. With center content, their regions leave space for that content. Desktop menus keep their existing presentation.

The header automatically aligns its app-mark box with the left navigation's icon column and uses the resulting edge spacing at both ends. Override `--frame-web-header-padding-inline` to supply a shared explicit inset, and `--frame-web-header-brand-size` to size the app-mark box independently of the logo's intrinsic shape. Header navigation uses the shared default edge spacing.

Existing `header-leading` and `header-trailing` slots remain supported as custom menu content. Leading slot content continues to coexist with header navigation; the configured leading menu is the part replaced by navigation. Root custom menu components retain their state through hiding, navigation placement changes and desktop/web switching. Nested custom content follows its dropdown's mount lifetime; durable state belongs to the host and can be supplied through component props.

```ts
const frame = createFrame({shell: {
  mode: 'web', header: false, footer: true,
  navigation: {placement: 'left', collapsed: false, items: []},
}});
frame.shell.setHeaderVisible(true);
frame.shell.setNavigationPlacement('right');
frame.shell.setNavigationCollapsed(true);
frame.status.setBarVisible(false);
```

Choose `header` (the default), `left` or `right`. Side navigation is a sibling of the body in the middle row, between the full-width header and footer. It never enters the movable layout tree. Header navigation shares its header with other contributions and does not create a side copy. A single retained renderer moves between these hosts; workspace, panel and application header components keep their identities.

`header: false` omits header presentation when navigation is on a side. Header placement requires a visible header: invalid initial configuration throws before allocation, and `setHeaderVisible(false)` or `setNavigationPlacement('header')` returns false when it would strand navigation. Show the header first before moving navigation into it. Customize Layout enables its Header toggle for left-side web navigation and shows the header when moving navigation from the left to another position. Footer visibility continues through the existing status controller; no second footer store is introduced.

`navigationPlacement`, `headerVisible`, `navigationCollapsed` and `effectiveNavigationCollapsed` are read-only computed values on `frame.shell`. Requested collapse is retained when navigation moves into the header, where it is not applied. Side navigation has an accessible collapse/expand button and scrollable items, including labels without icons. Header items scroll when needed; Frame does not automatically change placement or remove destinations. These preferences and host availability are independent of content-layout snapshots.

### Navigation display

Side navigation dropdowns open toward the workspace, outside the whole navigation rail, in both expanded and collapsed states. Header dropdowns open below their triggers. Long dropdowns use Frame's themed overlay scrollbars while retaining native wheel and keyboard scrolling.

Set `shell.navigation.submenu` to `'inline'` to place expanded side navigation categories beneath their triggers. The default is `'popup'`. Collapsing the rail shows popups and preserves the inline preference for the next expansion. Set `submenuTrigger` to `'hover'` to open categories on mouse hover, or keep the default `'click'`. Keyboard and touch activation remain available in both modes. Hosts can change these preferences with `frame.shell.setNavigationSubmenu()` and `frame.shell.setNavigationSubmenuTrigger()`. Enable `allowSubmenuCustomization` to offer these choices in Customize Layout.

Set `shell.navigation.display` to `'icons'`, `'text'` or `'both'` (the default) for header navigation. Change it through `frame.shell.setNavigationDisplay(display)`; invalid values or calls after disposal return `false`. `navigationDisplay.value` retains the header preference, while `effectiveNavigationDisplay.value` reports the current rendering. Expanded side navigation always shows icons and labels; collapsing it shows square icon-only targets. Moving back into the header restores its chosen display, including after mode switches. Resetting the web shell restores its configured initial display; content-layout snapshots do not contain this preference.

Menu root items share panel selector icon slots, typography and target padding. Current destinations and their ancestor groups use the theme's accent background and accent foreground. Side navigation keeps its collapse button at the bottom right when expanded and bottom center when collapsed. Dropdown contents keep readable labels regardless of icon-only root display.

```ts
frame.shell.setNavigationDisplay('icons');
frame.shell.setNavigationDisplay('text');
frame.shell.setNavigationDisplay('both');
```

### Application header content

The web header shows `FrameRoot`'s `appIcon` and `appName` branding before its leading content for every navigation placement. The default icon is Frame's logo. Its default minimum height is 44px, and `--frame-titlebar-height` overrides the row height. When the header is hidden, its host controls are hidden. Left navigation displays the application branding above its items in that configuration.

Root Command Center popups prefer the header's horizontal center instead of the body's center, so side navigation does not offset them. They remain constrained to the body overlay boundary and clamp inward when a narrow layout cannot fit that center. Other quick panels keep their own boundary-centered presentation.

`FrameRoot` accepts `header-leading`, `header-center` and `header-trailing` slots. They share the web header with navigation or remain available while navigation is on a side. On desktop, leading content follows branding/menu/history, center content replaces the default title/Command Center, and trailing controls precede native window controls. Empty slots preserve the existing desktop arrangement. Header components retain local state when the header is hidden or navigation is relocated.

```vue
<FrameRoot :frame="frame">
  <ApplicationPage />
  <template #header-leading><Breadcrumbs /></template>
  <template #header-center><ApplicationSearch /></template>
  <template #header-trailing><UserMenu /></template>
</FrameRoot>
```

The host chooses which controls fit its application. Web header regions and navigation remain scrollable instead of silently hiding controls. Side width uses `--frame-shell-navigation-width` (220px default), bounded to 40% of the middle row, and `--frame-shell-navigation-collapsed-width` (48px default). Navigation dropdowns use the shell collision region while keeping the same instance-owned themed portal host; body overlays retain their existing boundary.

## Opt-in runtime shell switching

```ts
const frame = createFrame({shell: {
  mode: 'desktop',
  allowRuntimeSwitching: true,
  navigation: {items: [{id: 'home', type: 'destination', label: 'Home', href: '/'}]},
}});
if (frame.shell.canSetMode('web')) frame.shell.setMode('web');
```

Switching is disabled unless the host opts in at construction. `switchingAllowed.value` exposes that authorization; there is no method or snapshot field that grants it later. `setMode` returns false without mutation for a disabled policy, unknown mode, missing explicit web navigation configuration, unavailable shell, invalid target header policy, disposal or reentrant request. An explicitly configured empty navigation array remains valid for lazy contributions. Same-mode requests are harmless when switching is authorized.

The `frame.shell.desktop` and `frame.shell.web` commands and the Shell type choice in Customize Layout use that same behavior and are available only with opt-in. In web mode, Customize Layout also exposes header and footer visibility, navigation placement, and the display options for the current placement. Command Center uses the existing toolbar preference, which hosts can also read when rendering their own center control.

The Frame, workspace, panel/dock/menu registrations, navigation collection, host current destination and application/header component instances are retained. Each shell remembers header, desktop-menu and footer preferences; web placement and collapse also remain retained. First visits use the usual desktop/web defaults, while explicit header/footer configuration initializes the selected starting mode. Density, zoom, body geometry and application data stay shared. Switching closes transient shell menus and cancels active layout drags without disposing their contributions.

Zen Mode captures underlying preferences rather than its temporary hidden state. Switching in Zen keeps chrome hidden until Zen exits, then restores the target shell's preferences. `resetLayout()` resets only the current shell's presentation to its defaults and does not change mode, enable switching or reset another shell's remembered preferences. Feature restrictions remain authoritative when preferences are restored. Content-layout snapshots do not select a shell or grant switching authority; application persistence remains host-owned.
