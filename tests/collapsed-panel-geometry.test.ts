import {expect, test} from 'bun:test';
import {projectCollapsedLayout} from '../packages/core/src/components/framework/collapsedPanelGeometry';
import type {LayoutNode} from '../packages/core/src/framework/layout/layoutTree';

test('nested collapsed bars compact both axes without changing preferred tracks', () => {
  const root: LayoutNode = {
    id: 'root',
    kind: 'split',
    axis: 'x',
    children: [
      {node: {id: 'workspace', kind: 'workspace'}, min: 100, size: {weight: 1}},
      {
        node: {
          id: 'stack',
          kind: 'split',
          axis: 'y',
          children: [
            {
              node: {
                id: 'a',
                kind: 'surface',
                surface: {kind: 'panel', id: 'a'},
              },
              min: 80,
              size: {weight: 1},
            },
            {
              node: {
                id: 'b',
                kind: 'surface',
                surface: {kind: 'panel', id: 'b'},
              },
              min: 80,
              size: {weight: 1},
            },
          ],
        },
        min: 220,
        size: {px: 260},
      },
    ],
  };
  const before = structuredClone(root);
  const projected = projectCollapsedLayout(
    root,
    (node) => (node.kind === 'surface' ? {width: 40, height: 40} : null),
    6
  );
  expect(
    projected.root.kind === 'split' && projected.root.children[1]!.size
  ).toEqual({px: 40});
  expect(projected.lockedSashes.has('root:0')).toBe(true);
  expect(projected.lockedSashes.has('stack:0')).toBe(true);
  expect(root).toEqual(before);
});
