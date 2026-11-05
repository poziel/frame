# Navigation bars

Navigation bars contain actions, links, dropdowns and separators. They are independent registered surfaces. Their items invoke work; panel view bars select views.

Bars take their thickness from the rendered icons, labels, separators, and
padding. They adapt when items or presentation options change. Split preferences
do not stretch their thickness, and navigation bars have no resize affordance.
Both host and user resize operations that would resize a navigation track are
rejected; moving and reordering remain available according to their grants.

```ts
const registration = frame.surfaces.navigationBars.register({
  id: 'document.actions', label: 'Document actions',
  placement: {edge: 'top'}, display: 'both',
  items: [{id: 'document.save', type: 'action', label: 'Save', run: saveDocument}],
});
const actions = registration.controller;
const removeItem = actions.registerItem({
  id: 'document.help', type: 'link', label: 'Help', href: '/help',
});
frame.placement.move(actions.ref, {edge: 'left'});
actions.setDisplay('icons');
```

Each bar owns its own item tree. Item IDs must be unique within that tree, including descendants. `items.value` exposes its root contributions. Existing action, link, dropdown, visibility, badge, separator and ancestor-availability semantics apply within that bar. `registerItem` returns exact-registration cleanup.

`orientation: 'auto'` follows reserved placement. A left or right edge is vertical; top or bottom is horizontal. An explicit horizontal or vertical orientation overrides derivation. `setDisplay`, `setSize`, `setCollapsed` and `setOrientation` change presentation without moving registrations. Collapse is retained as a preference and becomes effective when orientation and display support it.

Use `show`, `hide`, `setVisible`, `enable`, `disable` and `setAvailable` for presentation and availability. A hidden bar retains its items. `frame.surfaces.navigationBars.get(id)` resolves a controller and `items.value` lists bars.

Frame's navigation history is a separate service. `navigation: true`, Back/Forward and `frame.navigation` do not register an action bar.

Call the bar registration's disposer when its owning feature ends. This releases its item registrations without disposing services invoked by application actions.
