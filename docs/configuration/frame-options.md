# Configuring Frame

Create one root Frame for each independently owned application shell. `FrameShell` renders that instance. The host contributes Vue components, commands, backend adapters and persistence policies; Frame coordinates shell state and lifecycle.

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

Live geometry belongs to `frame.placement`. Panel collection, selection and local selectors belong to `frame.panels`; docks and navigation bars belong to `frame.surfaces`. [Unified layouts](../shell/unified-layout.md) covers operations and snapshots.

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
| `navigation`    | Enable Back/Forward history; independent of registered navigation bars.    |
| `status`        | Initial status service configuration and items.                            |
| `workspace`     | Pane and document-tab behavior.                                            |
| `toolbar`       | Application title toolbar presentation.                                    |
| `features`      | Initial shared feature availability.                                       |

Standalone controls continue to use their own props, events and slots without requiring a Frame instance. Optional runtime modules are installed through typed `.use(descriptor)` capabilities where implemented; Tailwind remains build tooling. See the emitted `FrameOptions` declaration for the complete current option contract.

Read [host integration](../guides/hosts.md), [theme tokens](../styling/theme-variables.md) and [shell contributions](../shell/README.md) for the corresponding ownership contracts.
