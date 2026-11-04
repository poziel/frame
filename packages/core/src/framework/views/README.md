# Shell view controllers

Frame owns registrations and coordinates their presentation; host applications
own domain content, adapters and explicit persistence policy. Register named
panels through `frame.panels`, then register retained component or group items
through the returned panel controller. Register arbitrary docks and independent
action bars through `frame.surfaces`. Every contribution delegates geometry to
`frame.placement`.

| Controller                         | Responsibility                                                                     |
| ---------------------------------- | ---------------------------------------------------------------------------------- |
| `PanelRegistry`                    | Global item identity, membership, transfers, generated commands and snapshots      |
| `PanelContainer`                   | One named collection, shared selection, availability and content visibility        |
| `PanelBars` / `PanelBar`           | Independent selectors sharing panel selection, badges, separators and presentation |
| `SurfaceRegistry` / `SurfaceState` | Exact-registration ownership and availability for arbitrary surfaces               |
| `NavigationBarSurface`             | Independent action tree, orientation, alignment, collapse, display and size        |
| `NavigationItems`                  | Nested actions, links, ancestor gates, visibility, badges and ordering             |
| `ShellNavigation` / `Navigation`   | Panel/workspace history without restoring contribution geometry                    |
| `Status` / `StatusMenu`            | Status registrations, placement, persistent and temporary messages                 |
| `Toolbar` / `ToolbarStatus`        | Shared customize control and registered actions in the title/status bars           |
| `Notifications`                    | Transient delivery, timer pauses, actions and subscriptions                        |
| `ShellPresentation`                | Common feature-guarded presentation used by shell chrome                           |

## Ownership and availability

Registration, availability and visibility are distinct. Closing retains component
identity and selection. Disabling closes presentation and prevents reopening;
enabling restores availability without opening content. Trusted controller APIs
perform host operations. User requests additionally enforce declared layout and
per-contribution restrictions. Panel-bar display/size requests honor their
specific editing grants.

Navigation action commands are scoped by bar identity and follow shared command
execution restrictions. Effective item visibility includes command restrictions,
while `itemPresentationState` preserves requested preferences for snapshots.
Layout restore never grants features or user permissions.

## Cleanup

Registration disposers address their original tokens, so a stale disposer cannot
remove a replacement with the same ID. Item cleanup remains valid after transfer.
Removing a group retains independently registered children in the current owning
panel. Frame disposal releases owned registrations, command bindings, observers
and subscriptions. Host resources require their own cleanup unless an explicit
integration transfers ownership.

`Notifications.subscribe` retains its delivery and cleanup contract. Notification
history owns its separate module resources. Pure functions such as
`normalizeNavigationItems`, `validToolbarPlacement` and `fitViewSizes` remain in
their focused implementation files rather than artificial static classes.
