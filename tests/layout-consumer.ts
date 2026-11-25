import {
  createFrame,
  type LayoutNode,
  type LayoutRegion,
  type PlacementAnchor,
  type DockSurface,
} from '@frame/core';

const frame = createFrame({
  layout: {
    user: {move: true},
    interactions: {drag: false, contextMenu: true},
    regionClass: (region) =>
      region.kind === 'workspace' ? ['app-workspace'] : undefined,
  },
});
const region: LayoutRegion = {id: 'workspace', kind: 'workspace'};
const regionClass: string | readonly string[] | undefined =
  frame.placement.resolveRegionClass(region);
void regionClass;
frame.placement.configure({interactions: {drag: true}});
const canMove: boolean = frame.placement.canInteract('contextMenu', 'move');
void canMove;
// @ts-expect-error Movement input methods are a closed set.
frame.placement.canInteract('toolbar');
const root: LayoutNode = frame.placement.root.value;
void root;
const registration = frame.surfaces.docks.register({
  id: 'tools',
  label: 'Tools',
  component: {render: () => null},
  placement: {edge: 'left'},
});
const dock: DockSurface = registration.controller;
const target: PlacementAnchor = {kind: 'workspace'};
frame.placement.move(dock.ref, {
  mode: 'attached',
  target,
  edge: 'top',
  placement: 'inside',
});
dock.hide();
dock.show();
// @ts-expect-error Placement edges are a closed set.
frame.placement.move(dock.ref, {edge: 'floating'});
registration();
frame.dispose();
