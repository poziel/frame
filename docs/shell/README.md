# Contributing to the shell

Create one stable `Frame` instance and pass it to `FrameRoot`. Frame owns registration, placement, focus and presentation. Application components and backend resources remain host-owned.

| Contribution                                       | Entry point                                           | Guide                                |
| -------------------------------------------------- | ----------------------------------------------------- | ------------------------------------ |
| Named panel with selectable items                  | `frame.panels.register`, then `panel.registerItem`    | [Panels](panels.md)                  |
| Panel bars sharing a panel's collection            | `panel.bars.register`                                 | [Panel bars](panel-bars.md)          |
| Arbitrary retained content                         | `frame.surfaces.docks.register`                       | [Docks](docks.md)                    |
| Independent action/link bars                       | `frame.surfaces.menus.register`                       | [Menus](navigation-bar.md)           |
| Reserved splits, attachments and floating geometry | `frame.placement`                                     | [Unified layouts](unified-layout.md) |
| Application menus and toolbar actions              | `FrameRoot` menus and `frame.registerToolbarAction`   | [Menus](menus-and-toolbar.md)        |
| Footer text and actions                            | `frame.status.register`                               | [Status](status-bar.md)              |
| Documents and application screens                  | `frame.workspace`, `setWorkspacePane` and shell slots | [Workspace](workspace.md)            |
| Settings, notifications, banners and dialogs       | Corresponding Frame services                          | [Services](services.md)              |

Panel registration does not create an item or open its content. Opening reveals a presentation, closing retains it, and unregistering ends the registration. Availability and user permissions are independent. Every registration needs cleanup; `frame.dispose()` releases Frame-owned resources, while caller services require caller cleanup.

Use `frame.placement` for live shell geometry and the registered controllers for visibility. Historical sidebar/bottom-panel registration and fixed layout properties are obsolete for `FrameRoot`. Register named panels and surfaces for rendered shell contributions. There is no legacy rendering adapter.

Inside shell descendants, `useFrame()` resolves the same root instance. Ordinary controls remain independently usable through props, events and slots.

Read the [shell and layout naming reference](naming.md) for structural regions, component parts and compatibility migration.
