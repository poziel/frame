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

The web footer starts hidden; use `shell.footer: true` or explicit status presentation to show it, subject to feature availability. Shell selection is independent of browser/native hosting and is not saved inside content-layout snapshots. Side placement, destination routing and explicitly enabled switching are delivered separately; this initial shell does not expose a runtime switching control.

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
