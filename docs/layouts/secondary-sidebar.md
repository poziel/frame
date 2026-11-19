# Right panel

Register an independently named panel and contribute selectable application content.
Frame owns placement, selection, visibility, and cleanup.

## Features

Panels can move to any shell edge. Each panel owns its item collection and local
selector bars. Closing retains content and selectors for reopening; disabling
prevents opening until availability is restored. Removing an item unmounts its
content, while caller-owned backend resources keep their own lifecycle.

The playground uses an independent Frame instance and resets on navigation.

## APIs

```ts
import {createFrame} from '@frame/core';
import ToolView from './ToolView.vue';

const frame = createFrame();
const registration = frame.panels.register({
  id: 'app.tools', label: 'Tools', placement: {edge: 'right'},
  bars: [{id: 'main', edge: 'top', display: 'both'}],
});
const panel = registration.controller;
const removeItem = panel.registerItem({
  id: 'app.tools.content', label: 'Tools', component: ToolView,
});
panel.open('app.tools.content');
panel.bars.get('main')?.setSize('compact');
frame.placement.move({kind: 'panel', id: panel.id}, {edge: 'right'});
panel.toggle();

// End item ownership before removing its container:
removeItem();
registration();
frame.dispose();
```

`frame.panels.getItemPanel(id)` finds an item's current owner after transfers.
`frame.panels.moveItem(id, {panelId})` transfers it to another registered panel.
Use `panel.setItemVisible`, `panel.setItemAvailable`, and `panel.setItemCollapsed`
for item state. Host operations and user movement requests use the same controller
while enforcing their respective permission rules.

Read [panels](../shell/panels.md), [panel bars](../shell/panel-bars.md), and
[unified placement](../shell/unified-layout.md) for registration, sizing,
maximization, snapshots, and retained component identity.

## Styling

Panel items use `padding: false` for content that fills its boundary. `titleColor`
and `iconColor` style independent text and icon accents; `fixed` supplies retained
content along the top, bottom, left, and right edges.

Use shared [theme variables](../styling/theme-variables.md) inside application
content. Change shell geometry through `frame.placement` and controller APIs.
