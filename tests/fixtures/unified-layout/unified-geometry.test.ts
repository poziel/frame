import {describe, expect, test} from 'bun:test';
import type {LayoutNode} from '../../../packages/core/src/framework/layout/layoutTree';
import {unifiedGeometry} from '../../../packages/core/src/components/framework/unifiedGeometry';

describe('unified shell geometry', () => {
  const root: LayoutNode = {
    id: 'root',
    kind: 'split',
    axis: 'x',
    children: [
      {
        node: {
          id: 'left',
          kind: 'surface',
          surface: {kind: 'panel', id: 'left'},
        },
        size: {px: 200},
        min: 80,
      },
      {node: {id: 'workspace', kind: 'workspace'}, size: {weight: 1}, min: 100},
    ],
  };

  test('preserves preferred allocations while hidden leaves collapse', () => {
    const saved = structuredClone(root);
    const collapsed = unifiedGeometry(
      root,
      600,
      400,
      (node) => node.kind === 'workspace'
    );
    expect(collapsed.leaves).toHaveLength(1);
    expect(collapsed.leaves[0]!.rect.width).toBe(600);
    expect(collapsed.sashes).toHaveLength(0);
    expect(root).toEqual(saved);
    const restored = unifiedGeometry(root, 600, 400, () => true);
    expect(restored.leaves[0]!.rect.width).toBe(200);
    expect(restored.leaves[1]!.rect.width).toBe(396);
    expect(restored.sashes[0]!.index).toBe(0);
  });

  test('retains minima as scrollable overflow when shell is too small', () => {
    const solved = unifiedGeometry(root, 100, 50, () => true);
    expect(solved.leaves.map(({rect}) => rect.width)).toEqual([80, 100]);
    expect(solved.leaves[1]!.rect.x).toBe(84);
  });

  test('insets default containers and centers a generous sash in the gutter', () => {
    const solved = unifiedGeometry(root, 600, 400, () => true, 4, 4);
    expect(solved.leaves[0]!.rect).toEqual({
      x: 4,
      y: 4,
      width: 200,
      height: 392,
    });
    expect(solved.leaves[1]!.rect).toEqual({
      x: 208,
      y: 4,
      width: 388,
      height: 392,
    });
    expect(solved.sashes[0]!.width).toBe(12);
    expect(solved.sashes[0]!.x + solved.sashes[0]!.width / 2).toBe(206);
    expect(root.children[0]!.size).toEqual({px: 200});
  });

  test('can retain side insets without reserving a gap beside shell bars', () => {
    const solved = unifiedGeometry(root, 600, 400, () => true, 4, {
      horizontal: 4,
      vertical: 0,
    });
    expect(solved.leaves[0]!.rect.y).toBe(0);
    expect(solved.leaves[0]!.rect.height).toBe(400);
    expect(solved.leaves[0]!.rect.x).toBe(4);
    expect(solved.leaves[1]!.rect.x + solved.leaves[1]!.rect.width).toBe(596);
  });

  test('propagates nested main and cross axis constraints', () => {
    const nested: LayoutNode = {
      id: 'vertical',
      kind: 'split',
      axis: 'y',
      children: [
        {node: root, size: {weight: 1}, min: 0},
        {
          node: {
            id: 'bottom',
            kind: 'surface',
            surface: {kind: 'dock', id: 'bottom'},
          },
          size: {px: 40},
          min: 20,
        },
      ],
    };
    const solved = unifiedGeometry(nested, 100, 100, () => true);
    expect(
      solved.leaves.find(({node}) => node.id === 'workspace')!.rect.x
    ).toBe(84);
    expect(solved.leaves.find(({node}) => node.id === 'bottom')!.rect.y).toBe(
      60
    );
    expect(
      solved.leaves.find(({node}) => node.id === 'bottom')!.rect.width
    ).toBe(184);
  });
});
