# Panels and items

A **panel** is a position-independent container. Its **panel bars** show selectable **panel items**; the selected item's Vue component is its **panel item content**. The **panel content** area includes that component, its header and any fixed regions. The **panel menu** is the right-click menu for placement and presentation commands.

```ts
const registration = frame.panels.register({
  id: 'inspector', label: 'Inspector', placement: {edge: 'right'},
  bars: [{id: 'main', edge: 'left', display: 'icons'}],
});
const inspector = registration.controller;
const removeItem = inspector.registerItem({
  id: 'inspector.properties', label: 'Properties', component: Properties,
  maximizable: true,
  actions: [{id: 'refresh', label: 'Refresh', run: refreshProperties}],
  fixed: {
    top: {component: SelectionSummary, padding: false},
    bottom: {component: PropertyStatus},
    left: {component: PropertyTools},
    right: {component: PropertyHelp},
  },
});
inspector.open('inspector.properties');
```

Registration returns a callable disposer with a readonly `controller` property. Registration does not create an item or open content. An omitted placement retains a configured tree reference; otherwise the panel stays unplaced. Read `items.value`, `selectedItemId.value`, `visible.value` and `available.value`. Use `open(id?)`, `select(id)`, `close()` and `toggle()`; `select` changes selection without opening, while `open` reveals the selected item.

An item supplies either `component` or `children`. IDs are unique across one Frame instance, including nested groups. `frame.panels.allItems.value` includes roots and descendants, including parked registrations. All panel bars share their panel's root selection and item order. Use `setItemVisible`, `setItemAvailable` and `setItemCollapsed` for item state.

## Headers, colors and spacing

`actions` use the shared small action buttons beside the title, including disabled state, menus and overflow. Nested item headers support the same actions. `showHeader: false` removes the title/action row; it does not hide a panel bar, fixed top content or the main component. Panel menu/API commands remain available when the header is hidden.

`padding` defaults to true and adds theme spacing inside the main content. False makes the contributed component fill that boundary. This is independent of the shell's rounded corners and outer inset. `titleColor` sets header and selector text; `iconColor` sets the selector/section glyph independently, without changing the header background. Presentation getters can read reactive host state.

`fixed` accepts top, bottom, left and right `PanelItemContent` definitions: `{component, props?, padding?}`. Top/bottom span the content frame; left/right flank the central row. The central content scrolls independently. A region inherits item padding unless overridden. These are item-owned regions, not shell docks. Components retain their identity and local state across switching, collapsing, transfers and layout restoration; registration cleanup unmounts them.

## Closing and maximization

`close()` collapses content and preserves visible panel bars for reopening. Selecting an item on a remaining bar reopens the content with preferred dimensions and state retained. Explicitly hidden bars stay hidden. When every bar is hidden, use host APIs or the shell's item commands to reopen. `disable()` closes content, makes bars unavailable and prevents reopening; `enable()` restores availability without reopening content.

`maximizable: true` enables Maximize/Restore beside Close for the selected root item. `panel.maximize()`, `panel.restore()` and `panel.toggleMaximized()` use the same behavior as header and panel-menu commands. Read `panel.canMaximize.value`, `panel.maximized.value` and `frame.panels.maximizedPanelId.value`. A panel must be placed, open and available to maximize. Nested sections share the selected root's maximization capability.

Maximization fills the area between title and status bars, temporarily covering workspace, other panels, nav bars and docks. Covered surfaces remain mounted but inert. Preferred geometry and requested visibility are not rewritten. Closing, disabling, removing or parking the maximized panel, or selecting an ineligible item, restores normal presentation. Maximization is transient and omitted from snapshots; a successful layout restore/reset exits it.

## Transfers and cleanup

```ts
frame.panels.moveItem('inspector.properties', {panelId: 'another-panel'});
frame.panels.requestItemMove('inspector.properties', {panelId: 'another-panel'});
```

The destination must exist, be available and accept items. Host transfers bypass user gesture locks while preserving structural acceptance. Request methods recheck `layout.user.moveItems`, `reorder`, and per-item `movable`/`reorderable` flags. `acceptsItems: false` rejects incoming items even from trusted host transfers.

Disposing a panel parks surviving item registrations rather than disposing host resources. Item disposers retain their original ownership after transfers. Call `removeItem()` to end that registration and `registration()` to remove its container. Every Frame has isolated registrations, state and cleanup.

## Breaking migration

Create ordinary panels at the desired edges in place of primary/secondary sidebar registrations. Replace `.registerView` with `.registerItem`, `.views` with `.items`, `.selectedViewId` with `.selectedItemId`, and registry view-transfer methods with their item counterparts. Use `panel.bars.get('main')` instead of primary/secondary view-bar controllers. Use `panel.open/close` instead of fixed-region visibility fields. Unified layout selector leaves and attachment targets use `kind: 'panelBar'`.

There are no aliases or persisted-state converters for the previous unified-panel names. External applications must change their code and stored data deliberately. See [panel bars](view-bars.md) and [unified layouts](unified-layout.md).
