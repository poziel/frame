import {expect, test} from 'bun:test';
import {PlacementLayout} from '../packages/core/src/framework/layout/placementLayout';
import {
  validateLayoutTree,
  type LayoutNode,
  type LayoutTrack,
} from '../packages/core/src/framework/layout/layoutTree';

type Edge = 'left' | 'right' | 'top' | 'bottom';

const workspace: LayoutNode = {id: 'workspace', kind: 'workspace'};
/** Resolves persisted default-edge grouping regardless of its current depth. */
function group(root: LayoutNode, edge: Edge): LayoutTrack | undefined {
  if (root.kind !== 'split') return undefined;
  return (
    root.children.find((track) => track.edgeGroup === edge) ??
    root.children.map((track) => group(track.node, edge)).find(Boolean)
  );
}

for (const edge of ['left', 'right', 'top', 'bottom'] as const) {
  test(`${edge} default placements stack perpendicular and survive intervening edges and restore`, () => {
    const layout = new PlacementLayout(workspace);
    const first = {kind: 'panel', id: `${edge}.first`} as const;
    const second = {kind: 'panel', id: `${edge}.second`} as const;
    const third = {kind: 'panel', id: `${edge}.third`} as const;
    layout.place(first, {edge});
    const firstId = layout.nodeFor(first);
    expect(group(layout.root.value, edge)?.node.kind).toBe('surface');
    const intervening = edge === 'left' || edge === 'right' ? 'top' : 'left';
    layout.place({kind: 'dock', id: 'intervening'}, {edge: intervening});
    layout.place(second, {edge});
    const track = group(layout.root.value, edge)!;
    expect(track.node.kind).toBe('split');
    if (track.node.kind !== 'split') throw new Error('Expected edge split');
    expect(track.node.axis).toBe(
      edge === 'left' || edge === 'right' ? 'y' : 'x'
    );
    expect(track.node.children.map((child) => child.node.id)).toEqual([
      firstId,
      layout.nodeFor(second),
    ]);
    const saved = layout.exportSnapshot();
    const restored = new PlacementLayout(workspace);
    expect(restored.restore(saved).ok).toBe(true);
    expect(restored.place(third, {edge}).ok).toBe(true);
    const restoredGroup = group(restored.root.value, edge)!.node;
    expect(restoredGroup.id).toBe(track.node.id);
    if (restoredGroup.kind !== 'split')
      throw new Error('Expected restored edge split');
    expect(restoredGroup.children.map((child) => child.node.id)).toEqual([
      firstId,
      layout.nodeFor(second),
      restored.nodeFor(third),
    ]);
    expect(validateLayoutTree(restored.root.value)).toEqual([]);
    restored.remove(second);
    restored.remove(third);
    expect(group(restored.root.value, edge)?.node.id).toBe(firstId);
    expect(group(restored.root.value, edge)?.node.kind).toBe('surface');
  });
}

test('explicit relative movement clears an edge marker on the moved allocation', () => {
  const layout = new PlacementLayout(workspace);
  const first = {kind: 'panel', id: 'first'} as const;
  const second = {kind: 'panel', id: 'second'} as const;
  layout.place(first, {edge: 'left'});
  const firstId = layout.nodeFor(first)!;
  expect(
    layout.apply({
      kind: 'move',
      sourceId: firstId,
      targetId: 'workspace',
      side: 'below',
    }).ok
  ).toBe(true);
  expect(group(layout.root.value, 'left')).toBeUndefined();
  layout.place(second, {edge: 'left'});
  expect(group(layout.root.value, 'left')?.node.id).toBe(
    layout.nodeFor(second)
  );
  expect(layout.nodeFor(first)).toBe(firstId);
});

test('invalid or duplicate persisted edge metadata rejects atomically', () => {
  const layout = new PlacementLayout(workspace);
  layout.place({kind: 'panel', id: 'first'}, {edge: 'left'});
  const saved = layout.exportSnapshot();
  const root = saved.root;
  if (root.kind !== 'split') throw new Error('Expected root split');
  root.children[0].edgeGroup = 'diagonal' as Edge;
  expect(layout.restore(saved).ok).toBe(false);
  expect(validateLayoutTree(root).length).toBeGreaterThan(0);
});

test('edge grouping retains thickness preference and rejects duplicate or wrong-axis markers', () => {
  const layout = new PlacementLayout(workspace);
  layout.place({kind: 'panel', id: 'one'}, {edge: 'left'});
  const root = layout.root.value;
  if (root.kind !== 'split') throw new Error('Expected root split');
  layout.resize(root.id, 0, 240);
  layout.place({kind: 'panel', id: 'two'}, {edge: 'left'});
  expect(group(layout.root.value, 'left')?.size).toEqual({px: 240});
  const duplicate = layout.exportSnapshot();
  if (duplicate.root.kind !== 'split') throw new Error('Expected split');
  duplicate.root.children[1].edgeGroup = 'left';
  expect(
    validateLayoutTree(duplicate.root).some((message) =>
      message.includes('duplicate edge group')
    )
  ).toBe(true);
  expect(layout.restore(duplicate).ok).toBe(false);
  const wrongAxis = layout.exportSnapshot();
  if (wrongAxis.root.kind !== 'split') throw new Error('Expected split');
  wrongAxis.root.children[0].edgeGroup = 'top';
  expect(
    validateLayoutTree(wrongAxis.root).some((message) =>
      message.includes('axis')
    )
  ).toBe(true);
  expect(layout.restore(wrongAxis).ok).toBe(false);
});
