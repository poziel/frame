import {expect, test} from 'bun:test';
import {unifiedGeometry} from '../packages/core/src/components/framework/unifiedGeometry';
import type {LayoutNode} from '../packages/core/src/framework/layout/layoutTree';

test('explicit panel-bar tracks retain their measured reservation and collapse with visibility', () => {
  const root: LayoutNode = {
    id: 'body',
    kind: 'split',
    axis: 'x',
    children: [
      {
        size: {px: 54},
        min: 54,
        max: 54,
        node: {
          id: 'primary-bar',
          kind: 'panelBar',
          panelId: 'primary',
          barId: 'main',
        },
      },
      {size: {weight: 1}, min: 200, node: {id: 'workspace', kind: 'workspace'}},
      {
        size: {px: 46},
        min: 46,
        max: 46,
        node: {
          id: 'secondary-bar',
          kind: 'panelBar',
          panelId: 'secondary',
          barId: 'main',
        },
      },
    ],
  };
  let geometry = unifiedGeometry(root, 1400, 900, () => true);
  expect(geometry.leaves[0]!.rect.width).toBe(54);
  expect(geometry.leaves[2]!.rect.width).toBe(46);
  expect(geometry.leaves[1]!.rect.x).toBe(58);
  root.axis = 'y';
  root.children[0]!.size = {px: 48};
  root.children[0]!.min = 48;
  root.children[0]!.max = 48;
  root.children[2]!.size = {px: 42};
  root.children[2]!.min = 42;
  root.children[2]!.max = 42;
  geometry = unifiedGeometry(root, 1400, 900, () => true);
  expect(geometry.leaves[0]!.rect.height).toBe(48);
  expect(geometry.leaves[2]!.rect.height).toBe(42);
  expect(geometry.leaves[1]!.rect.y).toBe(52);
  geometry = unifiedGeometry(
    root,
    1400,
    900,
    (node) => node.kind === 'workspace'
  );
  expect(geometry.leaves).toHaveLength(1);
  expect(geometry.leaves[0]!.rect).toEqual({
    x: 0,
    y: 0,
    width: 1400,
    height: 900,
  });
  expect(geometry.sashes).toHaveLength(0);
});
