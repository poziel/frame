# Docks

Register retained application content as an independent shell surface.

## Features

Docks share placement with panels and navigation bars. Reserved placement takes
shell space; attached placement follows a typed anchor; overlay placement stays
inside that anchor. Hidden or unavailable anchors suppress their attachments.
Content remains mounted across presentation changes. Removing its registration
ends the presentation, while the host owns backend resource cleanup.

## APIs

```ts
import {createFrame} from '@frame/core';
import ToolStrip from './ToolStrip.vue';

const frame = createFrame();
const registration = frame.surfaces.docks.register({
  id: 'app.tools', label: 'Document tools', component: ToolStrip,
  placement: {edge: 'bottom'},
});
const tools = registration.controller;
frame.placement.move(tools.ref, {
  mode: 'attached', target: {kind: 'workspace'},
  edge: 'top', placement: 'inside', order: 0,
});
tools.hide();
tools.show();
registration();
frame.dispose();
```

`frame.surfaces.docks.get(id)` resolves a controller. Its `update` method changes
metadata and props; `show`, `hide`, `enable`, and `disable` control presentation
and availability. Placement targets can reference a workspace, panel, panel bar,
navigation bar, or status bar. Read [docks](../shell/docks.md) for the full contract.

## Styling

Use shared [theme variables](../styling/theme-variables.md) inside the contributed
component. Define geometry through typed [placement APIs](../shell/unified-layout.md)
so resizing and attachments follow the owning Frame instance.
