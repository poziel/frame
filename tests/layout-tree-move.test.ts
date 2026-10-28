import {expect, test} from 'bun:test';
import {moveLayoutNode} from '../packages/core/src/framework/layout/layoutTreeMove';
import type {
  LayoutNode,
  LayoutTrack,
} from '../packages/core/src/framework/layout/layoutTree';

const workspace: LayoutNode = {id: 'workspace', kind: 'workspace'};
const panel: LayoutNode = {
  id: 'layers',
  kind: 'surface',
  surface: {kind: 'panel', id: 'layers'},
};
const track = (node: LayoutNode): LayoutTrack => ({
  node,
  size: {weight: 1},
  min: 0,
});
const root: LayoutNode = {
  id: 'root',
  kind: 'split',
  axis: 'x',
  children: [track(panel), track(workspace)],
};

test('relative movement changes corner hierarchy and preserves source data', () => {
  const before = structuredClone(root);
  const moved = moveLayoutNode(
    root,
    'layers',
    'workspace',
    'below',
    'new-split'
  );
  expect(moved).toEqual({
    id: 'new-split',
    kind: 'split',
    axis: 'y',
    children: [track(workspace), track(panel)],
  });
  expect(root).toEqual(before);
});

test('same-axis relocation reuses target parent and source allocation', () => {
  const moved = moveLayoutNode(root, 'layers', 'workspace', 'after', 'unused');
  expect(moved).toEqual({
    id: 'unused',
    kind: 'split',
    axis: 'x',
    children: [track(workspace), track(panel)],
  });
});

test('rejects self, descendant, missing IDs and colliding new identities atomically', () => {
  for (const [source, target, split] of [
    ['layers', 'layers', 'new'],
    ['root', 'workspace', 'new'],
    ['missing', 'workspace', 'new'],
    ['layers', 'workspace', 'workspace'],
  ])
    expect(() =>
      moveLayoutNode(root, source!, target!, 'below', split!)
    ).toThrow();
  expect(root.kind).toBe('split');
});

test('reuses a surviving matching-axis parent with unequal track preferences', () => {
  const third: LayoutNode = {
    id: 'tools',
    kind: 'surface',
    surface: {kind: 'dock', id: 'tools'},
  };
  const input: LayoutNode = {
    id: 'root',
    kind: 'split',
    axis: 'x',
    children: [
      {...track(panel), size: {px: 280}, min: 100},
      track(workspace),
      track(third),
    ],
  };
  const output = moveLayoutNode(input, 'layers', 'tools', 'after', 'unused');
  expect(output.id).toBe('root');
  if (output.kind !== 'split') throw new Error('Expected split');
  expect(output.children.map((child) => child.node.id)).toEqual([
    'workspace',
    'tools',
    'layers',
  ]);
  expect(output.children[2]?.size).toEqual({px: 280});
  expect(output.children[2]?.min).toBe(100);
});

test('rejects targets removed by normalization instead of losing the source', () => {
  expect(() =>
    moveLayoutNode(root, 'layers', 'root', 'below', 'new')
  ).toThrow();
  expect(() =>
    moveLayoutNode(root, 'workspace', 'layers', 'above', 'new')
  ).toThrow();
});

test('wrapping retains target constraints on their original allocation axis', () => {
  const tools: LayoutNode = {
    id: 'tools',
    kind: 'surface',
    surface: {kind: 'dock', id: 'tools'},
  };
  const input: LayoutNode = {
    id: 'root',
    kind: 'split',
    axis: 'x',
    children: [
      track(panel),
      track(workspace),
      {...track(tools), min: 80, max: 400, size: {px: 200}},
    ],
  };
  const output = moveLayoutNode(input, 'layers', 'tools', 'below', 'new');
  if (output.kind !== 'split') throw new Error('Expected outer split');
  const nested = output.children[1]?.node;
  if (nested?.kind !== 'split') throw new Error('Expected nested split');
  expect(output.children[1]?.min).toBe(80);
  expect(output.children[1]?.max).toBe(400);
  expect(output.children[1]?.size).toEqual({px: 200});
  expect(nested.children[0]).toEqual(track(tools));
});
