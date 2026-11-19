# Menus

Menus contain actions, links, application destinations, dropdowns and separators. They are independent registered surfaces. Their items invoke work; panel bars select panel items.

Menus take their thickness from the rendered icons, labels, separators, and
padding. They adapt when items or presentation options change. Split preferences
do not stretch their thickness, and menus have no resize affordance.
Both host and user resize operations that would resize a menu track are
rejected; moving and reordering remain available according to their grants.

```ts
const registration = frame.surfaces.menus.register({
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

Each menu owns its own item tree. Item IDs must be unique within that tree, including descendants. `items.value` exposes its root contributions. Existing action, link, dropdown, visibility, badge, separator and ancestor-availability semantics apply within that menu. `registerItem` returns exact-registration cleanup.

`orientation: 'auto'` follows reserved placement. A left or right edge is vertical; top or bottom is horizontal. An explicit horizontal or vertical orientation overrides derivation. `setDisplay`, `setSize`, `setCollapsed` and `setOrientation` change presentation without moving registrations. Collapse is retained as a preference and becomes effective when orientation and display support it.

Use `show`, `hide`, `setVisible`, `enable`, `disable` and `setAvailable` for presentation and availability. A hidden menu retains its items. `frame.surfaces.menus.get(id)` resolves a controller and `items.value` lists menus.

Frame's navigation history is a separate service. `navigation: true`, Back/Forward and `frame.navigation` do not register a menu.

Call the menu registration's disposer when its owning feature ends. This releases its item registrations without disposing services invoked by application actions.
