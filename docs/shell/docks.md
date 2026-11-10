# Docks

Docks hold arbitrary retained Vue content. They have stable typed references and share the same placement authority as panels and navigation bars. A dock does not create a panel, selector or view.

```ts
import ToolPalette from './ToolPalette.vue';

const registration = frame.surfaces.docks.register({
  id: 'tools', label: 'Tools', component: ToolPalette,
  placement: {edge: 'left'},
});
const tools = registration.controller;
tools.hide();
tools.show();
frame.placement.move(tools.ref, {
  mode: 'attached', target: {kind: 'panel', id: 'layers'},
  edge: 'top', placement: 'inside', order: 0,
});
```

`frame.surfaces.docks.get(id)` returns a controller; `items.value` lists registrations. Controllers expose `ref`, `label`, `component`, `props`, `visible.value` and `available.value`. `setVisible`, `show`, `hide`, `setAvailable`, `enable` and `disable` change presentation without replacing the component. `update` changes metadata and component props while retaining component identity.

Reserved `{edge}` placement consumes shell space. Attached placement uses typed targets: `{kind:'panel', id}`, `{kind:'workspace'}`, `{kind:'panelBar', panelId, barId}`, `{kind:'navigationBar', id}` or the shell boundaries `{kind:'titleBar'}` and `{kind:'statusBar'}`. Docks cannot anchor to docks, which prevents recursive nesting. `inside` and `outside` specify the anchor edge frame; `overlay` remains bounded to its anchor and is separate from floating.

Shell boundaries reserve full-width lanes inside the content layout: use only the bottom edge of the title bar or the top edge of the status bar, with `placement: 'outside'`. The header and footer remain outside the layout. See [header and footer boundaries](unified-layout.md#header-and-footer-boundaries).

Hidden or unavailable anchors suppress their attachments. Missing anchors remain unresolved until the matching registration exists. Removing an anchor does not dispose the dock's caller-owned content. Multiple docks on one edge use ascending `order`, then stable surface identity for deterministic ties.

Floating requires `layout.floating: true` and an explicit `{mode:'floating', bounds:{x,y,width,height}}` placement. User floating additionally requires the `float` and `move` grants. Importing or registering content never creates a native window.

Call the registration disposer to release the dock. Frame disposal releases all Frame-owned registrations; your application remains responsible for its backend resources.
