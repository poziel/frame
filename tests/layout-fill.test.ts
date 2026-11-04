import {expect, test} from 'bun:test';
import {allocateLayoutTracks} from '../packages/core/src/framework/layout/layoutAllocation';
import {unifiedGeometry} from '../packages/core/src/components/framework/unifiedGeometry';
import {PlacementLayout} from '../packages/core/src/framework/layout/placementLayout';
import type {LayoutNode} from '../packages/core/src/framework/layout/layoutTree';

test('preferred pixel tracks fill spare space while honoring explicit maxima', () => {
  expect(
    allocateLayoutTracks(
      [
        {size: {px: 200}, min: 80},
        {size: {px: 300}, min: 80},
      ],
      800,
      0
    ).sizes
  ).toEqual([200, 600]);
  expect(
    allocateLayoutTracks(
      [
        {size: {px: 200}, min: 80, max: 220},
        {size: {px: 300}, min: 80, max: 320},
      ],
      800,
      0
    ).sizes
  ).toEqual([220, 320]);
});

test.each(['x', 'y'] as const)(
  'pixel-only shell layouts fill content before navigation on %s',
  (axis) => {
    const root: LayoutNode = {
      id: 'body',
      kind: 'split',
      axis,
      children: [
        {node: {id: 'workspace', kind: 'workspace'}, size: {px: 400}, min: 100},
        {
          node: {
            id: 'panel',
            kind: 'surface',
            surface: {kind: 'panel', id: 'p'},
          },
          size: {px: 200},
          min: 100,
        },
        {
          node: {
            id: 'navigation',
            kind: 'surface',
            surface: {kind: 'navigationBar', id: 'n'},
          },
          size: {px: 40},
          min: 30,
        },
      ],
    };
    const saved = structuredClone(root);
    const result = unifiedGeometry(
      root,
      axis === 'x' ? 1000 : 500,
      axis === 'y' ? 1000 : 500,
      () => true,
      4,
      4
    );
    const panel = result.leaves.find((leaf) => leaf.node.id === 'panel')!.rect;
    const nav = result.leaves.find(
      (leaf) => leaf.node.id === 'navigation'
    )!.rect;
    const offset = axis === 'x' ? 'x' : 'y',
      size = axis === 'x' ? 'width' : 'height';
    expect(panel[offset] + panel[size] + 4).toBe(nav[offset]);
    expect(nav[size]).toBe(40);
    expect(nav[offset] + nav[size]).toBe(996);
    expect(root).toEqual(saved);
  }
);

test('paired resize clamps both sides and rejects infeasible pairs atomically', () => {
  const layout = new PlacementLayout({
    id: 'split',
    kind: 'split',
    axis: 'x',
    children: [
      {
        node: {id: 'a', kind: 'workspace'},
        size: {weight: 1},
        min: 100,
        max: 700,
      },
      {
        node: {id: 'b', kind: 'surface', surface: {kind: 'panel', id: 'p'}},
        size: {px: 260},
        min: 140,
        max: 600,
      },
    ],
  });
  expect(layout.resize('split', 0, 1000, 900).ok).toBe(true);
  expect(
    layout.root.value.kind === 'split' &&
      layout.root.value.children.map((track) => track.size)
  ).toEqual([{px: 700}, {px: 200}]);
  expect(layout.resize('split', 0, 0, 900).ok).toBe(true);
  expect(
    layout.root.value.kind === 'split' &&
      layout.root.value.children.map((track) => track.size)
  ).toEqual([{px: 300}, {px: 600}]);
  const saved = layout.exportSnapshot();
  expect(layout.resize('split', 0, 100, 200).ok).toBe(false);
  expect(layout.resize('split', 1, 200, 900).ok).toBe(false);
  expect(layout.exportSnapshot()).toEqual(saved);
  layout.dispose();
});

test('paired resizing exchanges adjacent space and restores both host defaults', () => {
  const root: LayoutNode = {
    id: 'body',
    kind: 'split',
    axis: 'x',
    children: [
      {node: {id: 'workspace', kind: 'workspace'}, size: {weight: 1}, min: 100},
      {
        node: {id: 'panel', kind: 'surface', surface: {kind: 'panel', id: 'p'}},
        size: {px: 260},
        min: 140,
      },
    ],
  };
  const layout = new PlacementLayout(root);
  const before = layout.exportSnapshot();
  expect(layout.resize('body', 0, 400, 900).ok).toBe(true);
  expect(
    layout.root.value.kind === 'split' &&
      layout.root.value.children.map((track) => track.size)
  ).toEqual([{px: 400}, {px: 500}]);
  const solved = unifiedGeometry(layout.root.value, 904, 500, () => true, 4);
  expect(solved.leaves.map((leaf) => leaf.rect.width)).toEqual([400, 500]);
  expect(layout.resizeReset('body', 0).ok).toBe(true);
  expect(layout.exportSnapshot()).toEqual(before);
  layout.dispose();
});
