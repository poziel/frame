import {expect, test} from 'bun:test';
import {createFrame} from '../packages/core/src/framework/frame';

test('navigation resize is structural while adjacent content remains resizable', () => {
  const frame = createFrame({
    layout: {
      floating: true,
      user: {resize: true, float: true, move: true},
      root: {
        kind: 'split',
        id: 'root',
        axis: 'y',
        children: [
          {
            node: {
              kind: 'surface',
              id: 'nav',
              surface: {kind: 'navigationBar', id: 'actions'},
            },
            size: {px: 240},
            min: 0,
          },
          {
            node: {
              kind: 'split',
              id: 'body',
              axis: 'x',
              children: [
                {
                  node: {
                    kind: 'surface',
                    id: 'panel',
                    surface: {kind: 'panel', id: 'tools'},
                  },
                  size: {px: 200},
                  min: 0,
                },
                {
                  node: {kind: 'workspace', id: 'workspace'},
                  size: {weight: 1},
                  min: 0,
                },
              ],
            },
            size: {weight: 1},
            min: 0,
          },
        ],
      },
    },
  });
  frame.surfaces.navigationBars.register({id: 'actions', label: 'Actions'});
  frame.panels.register({id: 'tools', label: 'Tools'});
  const before = frame.placement.snapshot();
  expect(frame.placement.can('resize', 'nav')).toBe(false);
  expect(frame.placement.resize('root', 0, 80).ok).toBe(false);
  expect(
    frame.placement.request({
      kind: 'resize',
      nodeId: 'root',
      index: 0,
      pixels: 80,
    }).ok
  ).toBe(false);
  expect(frame.placement.resizeReset('root', 0).ok).toBe(false);
  expect(frame.placement.snapshot()).toEqual(before);
  expect(frame.placement.resize('body', 0, 180).ok).toBe(true);
  const surface = {kind: 'navigationBar' as const, id: 'actions'};
  expect(
    frame.placement.place(surface, {
      mode: 'floating',
      bounds: {x: 10, y: 10, width: 200, height: 40},
    }).ok
  ).toBe(true);
  expect(
    frame.placement.apply({
      kind: 'floatingBounds',
      action: 'resize',
      surface,
      bounds: {x: 10, y: 10, width: 300, height: 70},
    }).ok
  ).toBe(false);
  expect(
    frame.placement.apply({
      kind: 'floatingBounds',
      action: 'move',
      surface,
      bounds: {x: 30, y: 20, width: 200, height: 40},
    }).ok
  ).toBe(true);
  frame.dispose();
});
