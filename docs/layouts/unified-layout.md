# Unified layout

Arrange independently registered panels, docks, and navigation bars around a
retained workspace. The Playground opens first so you can move and resize the
example immediately.

## Features

One Frame instance coordinates the split tree, selection, visibility, focus,
and retained component state. Panels own selectable items; docks hold arbitrary
content; navigation bars invoke actions. Moving a surface preserves its content.

Use Customize layout in the playground to enable user placement controls. Try
moving items between panels, closing and reopening a panel, resizing dividers,
and saving then restoring the layout snapshot. The example uses an isolated
Frame instance and resets when you leave the page.

## APIs

```ts
const registration = frame.panels.register({
  id: 'tools', label: 'Tools', placement: {edge: 'left'},
});
const panel = registration.controller;
const removeItem = panel.registerItem({
  id: 'tools.outline', label: 'Outline', component: Outline,
});
panel.open('tools.outline');
frame.placement.move({kind: 'panel', id: panel.id}, {edge: 'right'});

removeItem();
registration();
```

Grant user movement, resizing, and item transfers explicitly through
`layout.user`. Trusted host operations use the same placement controller and
respect target acceptance and feature availability. Read
[unified layouts](../shell/unified-layout.md), [panels](../shell/views.md),
[panel bars](../shell/view-bars.md), and [configuration](../configuration/frame-options.md)
for the full contracts and snapshot behavior.

## Styling

Use shared [theme variables](../styling/theme-variables.md) inside contributed
content. Panel item `padding`, header visibility, and fixed regions belong to
item presentation; surface geometry belongs to `frame.placement`.
