# Shell and layout names

Frame is the complete application shell, coordinated by a `Frame` instance and rendered by `FrameRoot`. The host owns application data and contributed views; Frame owns shell presentation and lifecycle. These names describe the same concepts in desktop and web shells.

## Structural regions

| Name        | Meaning                                                                                                                       | Current renderer                                   |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Header      | Complete top shell region, containing application menus, toolbar controls, title and native window controls where applicable. | `FrameHeader.vue`, `<header class="frame-header">` |
| Body        | Region between the header and footer, excluding any shell-owned side navigation.                                              | `FrameBody.vue`, `.frame-body`                     |
| Layout area | Placement region containing the workspace and movable layouts.                                                                | `FrameBody.vue`, `.frame-layout-area`              |
| Footer      | Complete bottom shell region. The current desktop presentation contains status items and actions.                             | `FrameFooter.vue`, `<footer class="frame-footer">` |
| Workspace   | Host application content, including its panes and optional document tabs.                                                     | `WorkspacePanes.vue`                               |

Body and layout area currently share one element and the same bounds. The web shell renders protected navigation in its header, outside that element. This preserves the existing measurement and retained-content hosts. Body is a Frame region, not the HTML document's `<body>`. Header and footer name the complete regions; menu bar, toolbar and status bar describe their specific controls or presentations.

## Movable layouts and their parts

| Name               | Meaning                                                                                                                                                                                                                      |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Panel              | A registered container combining panel bars and panel content. Its placement is independent of its identity.                                                                                                                 |
| Panel item         | A registered content definition with an identity, component or child items, and lifecycle.                                                                                                                                   |
| Panel bar          | A panel-owned strip presenting its shared item collection and selection.                                                                                                                                                     |
| Panel bar item     | A selector for a panel item. Hiding this selector does not remove that item's registration or content.                                                                                                                       |
| Panel content      | The selected presentation, including its header, actions and item content.                                                                                                                                                   |
| Panel item content | The contributed component or child sections, including any item-owned fixed regions. `PanelItemContent.vue` renders this presentation; it is not a panel bar item.                                                           |
| Menu               | A movable layout containing an independent collection of menu items. Use `frame.surfaces.menus`.                                                                                                                             |
| Menu item          | An action, link, application destination, dropdown or separator in the implemented `MenuItem` union. Dropdowns contain nested items. Titles and additional group kinds are design possibilities, not implemented item types. |
| Dock               | A movable layout containing arbitrary retained Vue content without a panel's shared selection.                                                                                                                               |

Panels, menus and docks are the movable layout component types. A bar names an actual strip or subpart, not an entire menu. `FramePanel` and `FramePanelBar` render panel containers and selectors. `MenuItemsContent` renders menu contributions. `BarSeparators` is shared by panel bars, menus and the footer's status presentation.

`FrameMenu`, `FrameDropdownMenu`, `FrameContextMenu`, `FrameNavigationMenu` and `FrameMenubar` are reusable visual controls with their existing contracts. They are not aliases for `MenuSurface`, the registered movable layout controller. A reusable navigation menu can also be embedded in application-owned content without creating a shell region.

Transient notification toasts are Core feedback presentations. Optional notification history retains past entries and has its own panel/indicator presentation. Neither is a new layout kind or automatically installed history feature. Modal, quick-menu and quick-panel overlays are temporary shell presentations, distinct from registered movable layouts. The existing `frame.navigation` service is Back/Forward history, not a menu registration or shell navigation region.

## Shell navigation

The web shell owns a navigation region containing a menu, configured by the developer in the header, on the left, or on the right. Side navigation is a `<nav class="frame-navigation">` directly inside the root grid, alongside the body between the full-width header and footer; movable layouts cannot occupy its outward edge. Header navigation coexists with other header content. Footer navigation is outside the current direction.

The header, body, footer and optional side navigation are direct children of the root grid. Desktop shells do not mount web navigation. Header content uses the typed `header-leading`, `header-center` and `header-trailing` slots. Placement, optional regions and collapse are owned by `frame.shell`; they do not add content-layout leaves or automatic relocation/content-hiding policies.

## Naming migration

The migration adds canonical names while preserving consumer API behavior. Deprecated exports and properties are aliases to the same constructors, types and registry; they never create duplicate state or subscriptions.

| Previous name                                                                                                       | Canonical name / action                                        |
| ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `frame.surfaces.navigationBars`                                                                                     | `frame.surfaces.menus`                                         |
| `NavigationBarSurface`, `NavigationBarSurfaceDefinition`                                                            | `MenuSurface`, `MenuSurfaceDefinition`                         |
| `NavigationItem`, `NavigationActionItem`, `NavigationLinkItem`, `NavigationDropdownItem`, `NavigationSeparatorItem` | Corresponding `Menu*` item types                               |
| `ViewBadge`                                                                                                         | `ItemBadge`, shared by panel, menu and status items            |
| `ViewBarDisplay`, `ViewBarSize`                                                                                     | `PanelBarDisplay`, `PanelBarSize`                              |
| `TitleBar.vue`, `StatusBar.vue`, `UnifiedLayout.vue`                                                                | `FrameHeader.vue`, `FrameFooter.vue`, `FrameBody.vue`          |
| `UnifiedPanel.vue`, `UnifiedPanelBar.vue`, `UnifiedPanelItem.vue`                                                   | `FramePanel.vue`, `FramePanelBar.vue`, `PanelItemContent.vue`  |
| `UnifiedNavigationItems.vue`, `ViewBarSeparators.vue`                                                               | `MenuItemsContent.vue`, `BarSeparators.vue`                    |
| `docs/shell/views.md`, `docs/shell/view-bars.md`                                                                    | `panels.md`, `panel-bars.md`; old guide links remain redirects |
| `view-bars.scss`, `panel-view-bar.scss`, `_view-*.scss`                                                             | `panel-bars.scss`, `panel-bar.scss`, `_panel-*.scss`           |

Update application imports and registration calls to the canonical API. Existing deprecated names continue to work, including legacy implementation-path re-exports for menu contracts. Package imports from `@frame/core` remain the supported consumer boundary; internal Vue component paths are not public exports.

### CSS selectors and theme overrides

Public `--frame-*` theme tokens retain their exact spelling and values, including view-, titlebar- and navigation-named tokens. This is an intentional compatibility exception. Private fallback variables also retain their spelling so this migration does not alter their resolution. Generated token inventories and documentation are regenerated from source.

Markup and maintained stylesheet selectors use canonical names. Applications overriding internal selectors should update them using this map; old class names are not retained as aliases:

| Previous selector or prefix                     | Replacement                                                            |
| ----------------------------------------------- | ---------------------------------------------------------------------- |
| `.frame-titlebar`, `.titlebar-*`                | `.frame-header`, `.header-*`                                           |
| `.frame-statusbar`                              | `.frame-footer`                                                        |
| `.frame-content`                                | `.frame-body`; `.frame-layout-area` names its placement responsibility |
| `.unified-panel*`                               | `.frame-panel*`                                                        |
| `.view-bar*`, `.view-item*`                     | `.panel-bar*`, `.panel-bar-item*`                                      |
| `.view-host`, `.view-content`, `.view-sections` | `.panel-item-host`, `.panel-item-content`, `.panel-item-sections`      |
| `.nested-view-content`                          | `.nested-panel-item-content`                                           |
| `.unified-navigation*`                          | `.menu*`                                                               |
| `data-view-id`, `data-unified-nav-item`         | `data-panel-item-id`, `data-menu-item`                                 |

Prefer public theme tokens to internal selectors for presentation overrides. This rename preserves SCSS composition order and the original scoped/global ownership.

Layout-renderer classes now use the Frame prefix as well:

| Previous selector          | Replacement                                       |
| -------------------------- | ------------------------------------------------- |
| `.unified-layout-leaf`     | `.frame-layout-region`                            |
| `.unified-can-drag`        | `.frame-draggable`                                |
| `.unified-workspace`       | `.frame-workspace` on the allocated region itself |
| Other `.unified-*` classes | `.frame-*`                                        |

The workspace region contains workspace content directly. The measurement-only
content-boundary element is removed; overlays measure the body and subtract the
space occupied by header/footer attachment lanes. Applications can add region
classes through `layout.regionClass`; see [layout configuration](../configuration/layout.md).

### Saved layouts, commands and intentional exceptions

Snapshot version 2 is unchanged. Keep the `navigationBars` snapshot field, `navigationBar` surface discriminant, and `titleBar`/`statusBar` placement anchors exactly as stored. New `MenuSurface.ref` values intentionally still use `kind: 'navigationBar'`; use the controller's reference for placement. Existing persisted trees and dormant registrations continue to resolve without conversion. Do not perform textual replacements in saved JSON. Capture, restore and reset use the same existing format.

Legacy fixed-layout contracts such as `ViewBarMeasurements`, `primaryViewBar*`/`secondaryViewBar*`/`panelViewBar*` fields and their existing public adapters remain compatibility APIs; new panel code uses panel controllers. They are not renamed or expanded by this migration.

Drag-source discriminants such as `navigationItem` and their existing payload fields also stay stable for host drag-preview callbacks.

Command identifiers (including `frame.navigationBars.*`), feature IDs, toolbar placement discriminants and status service names remain stable. This preserves keybindings, availability rules, host integrations and saved preferences. Human-readable labels and new examples use canonical vocabulary. Existing documentation/example route IDs (such as `navigation-bar` and `views`) remain stable for links. Historical migration documents, deprecated compatibility exports and unrelated application/workspace views retain their own meaning; the `framework/views/` folder also owns services beyond panels and is not blindly renamed.

Menu registration, selection, visibility, feature availability, permissions, layout placement, retained component state and exact cleanup have the same behavior as before. Registrations and aliases remain isolated per Frame instance. This migration does not install optional features, change backend ownership or add web-shell behavior.
