# Migrating to named panels

The release-1 shell uses named panels, independent navigation bars, and docks.
The fixed primary-sidebar, secondary-sidebar, and bottom-panel controllers and
their registration methods have been removed. Applications migrate their
registrations explicitly; there is no compatibility adapter.

## Register content and selectors

Create the panels your application needs, then register items on their
controllers. Panel IDs describe application roles rather than physical edges.

```ts
const frame = createFrame({
  layout: {user: {move: true, resize: true, moveItems: true, reorder: true}},
});
const explorerRegistration = frame.panels.register({
  id: 'explorer',
  label: 'Explorer',
  placement: {edge: 'left'},
  bars: [{id: 'main', edge: 'left', display: 'icons'}],
});
const explorer = explorerRegistration.controller;
const removeFiles = explorer.registerItem({
  id: 'files',
  label: 'Files',
  component: Files,
  padding: false,
  maximizable: true,
});
explorer.open('files');
```

Use the same registration for an inspector on the right or output at the bottom.
All panels support the same item, header, fixed-content, and selector behavior.
`padding` replaces the former `padded` option; fixed top and bottom contributions
belong in `fixed.top` and `fixed.bottom`, alongside `fixed.left` and `fixed.right`.
Header actions remain item `actions`; `showHeader: false` hides that title row.

Closing a panel retains its selection and content. Its visible panel bars remain
available to reopen it. Hiding a bar with `bar.setVisible(false)` changes only
that selector. Hiding item content uses `panel.setItemVisible(id, false)`.

## Move items and surfaces

Use `frame.panels.moveItem(id, {panelId, parentId, before})` for trusted host
movement. Use `requestItemMove` when implementing a user action that must obey
layout and item permissions. Resolve a moved item's current owner through
`frame.panels.getItemPanel(id)` before opening it.

Surface geometry belongs to `frame.placement`. Replace fixed region widths,
positions, and alignment flags with a layout tree or explicit placement calls.
Capture completed application setup with `frame.captureLayoutDefaults()` so
Reset Layout restores those registrations' presentation and placement.

Navigation actions belong to a registered
`frame.surfaces.navigationBars.register(...)` controller and its `registerItem`
method. Arbitrary retained content belongs to
`frame.surfaces.docks.register(...)`. Dock attachments target typed workspace,
status-bar, panel, panel-bar, or navigation-bar anchors.

## Commands, history, and cleanup

Panel item commands are available from `frame.panels.getItemCommand(id)`.
Panel presentation commands use `frame.panels.<encoded-panel-id>.open`, `close`,
`toggle`, and `maximize`. Application shortcuts and toolbar actions should
explicitly target their intended panel instead of a fixed sidebar role.

```ts
const removeShortcut = frame.registerCommand({
  id: 'app.explorer.toggle',
  label: 'Toggle explorer',
  shortcut: 'Ctrl+B',
  run: () => { explorer.toggle(); },
});
```

Navigation history records arbitrary panel selections and visibility without
undoing their placement. Layout snapshots contain placement and panel/surface
presentation; application data and common chrome preferences remain host-owned.

Call item, command, and panel registration cleanup when the corresponding
feature ends. Cleanup remains attached to the original item registration after
transfers. Call `frame.dispose()` when the application shell ends. Chat and
terminal controllers remain caller-owned and need their own disposal.

See [panels](../shell/views.md), [panel bars](../shell/view-bars.md), and
[unified layouts](../shell/unified-layout.md) for the complete contracts.
