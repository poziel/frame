# Menus

Menus contain actions, links, application destinations, dropdown categories, titles, separators and custom Vue content. The same item contract serves movable menu surfaces, protected navigation and web header menus. Items invoke work or present content; panel bars select panel items.

A **menu popup** is the overlay containing a list of menu items. Navigation
dropdowns, More, desktop menus, context menus and user menus share its compact
row and surface presentation. Rows reserve an icon column even without an icon;
nested categories use the same row size and add a trailing submenu arrow.
Root header and side-navigation items keep their own context-specific sizing.

Use `type: 'dropdown'` for a nested category. Its `items` can contain the same item types recursively. A `type: 'title'` item displays a noninteractive heading. A `type: 'custom'` item provides a labeled wrapper around an application-owned Vue component:

```ts
frame.shell.headerMenus.trailing.register({
  id: 'account', type: 'custom', label: 'Account menu',
  component: AccountMenu, props: {currentUser},
});
```

The component owns its template, script and styles; Frame does not evaluate HTML, CSS or script strings. Custom content is not an action or destination, so `activate` returns `false`. Visibility, availability and ancestor disabling still apply. Root custom components mount on their first presentation and retain their identity when hidden. Updating props preserves the component; replacing its component definition intentionally remounts it. Removing the registration or disposing its owner unmounts it.

Actions, links and application destinations accept a boolean or callback `active`
value. A category derives its activity recursively from visible, available active
descendants; it does not own a separate active flag. Titles, separators and custom
content remain inactive. Read the effective result through `getItemState(id).active`.

Web header menus and header navigation keep complete root items visible and move
the remaining items into a **More** dropdown as space runs out. The header does
not scroll horizontally. A root custom item retains the same component instance
when it moves into or out of More. Left and right navigation retain their own
vertical scrolling when their items exceed the available height.

Inside a dropdown, custom content mounts with the popup and unmounts when the popup closes. Keep durable data in host-owned reactive state supplied through `props`. A custom item provides a keyboard entry into its controls; typing, arrows, Enter and Tab stay with those controls, while Escape dismisses the dropdown. Clicking custom controls does not select a menu command or automatically close the popup.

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
