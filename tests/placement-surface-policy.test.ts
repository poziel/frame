import {expect, test} from 'bun:test';
import {PlacementLayout} from '../packages/core/src/framework/layout/placementLayout';

test('floating surfaces retain restrictive user policies after leaving the tree', () => {
  const layout = new PlacementLayout(
    {id: 'workspace', kind: 'workspace'},
    {floating: true, user: {move: true, float: true}}
  );
  const surface = {kind: 'dock' as const, id: 'tools'};
  layout.registerSurface(surface, {available: () => true, allows: () => false});
  expect(
    layout.place(surface, {
      mode: 'floating',
      bounds: {x: 0, y: 0, width: 100, height: 100},
    }).ok
  ).toBe(true);
  const revision = layout.revision;
  expect(
    layout.request({kind: 'place', surface, placement: {edge: 'left'}}).ok
  ).toBe(false);
  expect(layout.revision).toBe(revision);
});
