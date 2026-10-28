# Panels and views

A panel is a stable, host-named container. Its identity does not describe its current edge. Frame owns its placement, selection and presentation; your application owns its Vue content and domain resources.

```ts
import {createFrame} from '@frame/core';
import LayersView from './LayersView.vue';

const frame = createFrame();
const registration = frame.panels.register({
  id: 'layers',
  label: 'Layers',
  placement: {edge: 'right'},
});
const layers = registration.controller;
const removeView = layers.registerView({
  id: 'layers.list',
  label: 'Layers',
  component: LayersView,
});
layers.open('layers.list');
```

`frame.panels.get('layers')` returns that controller. Registration returns a callable disposer with a readonly `controller` property. Keep the disposer for the owning feature's cleanup. Registering a panel does not create a view or open its content. An omitted placement retains an existing configured tree reference; otherwise the panel remains unplaced.

Use `open(id?)`, `select(id)`, `close()` and `toggle()` to change presentation. Read `views.value`, `selectedViewId.value`, `visible.value` and `available.value`. Closing preserves registrations and component state. `disable()` closes presentation and blocks opening; `enable()` restores availability without opening. `setViewVisible`, `setViewAvailable` and `setViewCollapsed` control individual views and groups.

A view supplies either `component` or `children`. View IDs are unique across the Frame instance. Nested groups retain their child components and expansion state. All selector bars on a panel share its view collection and selected root view.

```ts
frame.panels.moveView('layers.list', {panelId: 'inspector'});
frame.placement.move({kind: 'panel', id: 'layers'}, {
  mode: 'reserved',
  target: {kind: 'node', id: 'workspace'},
  side: 'below',
});
```

The destination panel must already exist and accept views. Host transfers validate structure and availability while bypassing user gesture locks. User movement uses the registry's request operations and the global `layout.user` grants. Set `acceptsViews: false` to reject incoming views even from host transfers. Per-view `movable` and `reorderable` flags restrict user operations.

Disposing a panel parks surviving view registrations instead of disposing host resources. View disposers retain their original registration ownership after transfers. Call `removeView()` to remove the view independently; call `registration()` to end the panel registration.

See [unified layouts](unified-layout.md) for reserved trees, permissions and snapshots, and [view bars](view-bars.md) for selector configuration.
