import {expect, test} from 'bun:test';
import {PlacementLayout} from '../packages/core/src/framework/layout/placementLayout';
import type {LayoutNode} from '../packages/core/src/framework/layout/layoutTree';

const root: LayoutNode = {
  id: 'root',
  kind: 'split',
  axis: 'x',
  children: [
    {
      node: {
        id: 'layers',
        kind: 'surface',
        surface: {kind: 'panel', id: 'layers'},
      },
      size: {px: 250},
      min: 100,
    },
    {node: {id: 'workspace', kind: 'workspace'}, size: {weight: 1}, min: 200},
  ],
};
const operation = {
  kind: 'move' as const,
  sourceId: 'layers',
  targetId: 'workspace',
  side: 'below' as const,
};

test('host moves atomically while user moves default to denied', () => {
  const layout = new PlacementLayout(root);
  const before = layout.snapshot();
  expect(layout.request(operation).ok).toBe(false);
  expect(layout.snapshot()).toEqual(before);
  expect(layout.apply(operation).ok).toBe(true);
  expect(layout.revision).toBe(1);
  expect(layout.root.value.kind).toBe('split');
  expect(layout.snapshot()).not.toEqual(before);
});

test('validates revisions, source and target policies at commit', () => {
  let available = true;
  const layout = new PlacementLayout(root, {
    user: {move: true},
    available: () => available,
    accepts: () => true,
  });
  const revision = layout.revision;
  available = false;
  expect(layout.apply(operation).ok).toBe(false);
  available = true;
  expect(layout.request(operation).ok).toBe(true);
  expect(layout.apply({...operation, revision}).ok).toBe(false);
  const denied = new PlacementLayout(root, {
    user: {move: true},
    allows: () => false,
  });
  expect(denied.request(operation).ok).toBe(false);
  expect(denied.apply(operation).ok).toBe(true);
});

test('snapshots and independent instances cannot mutate each other', () => {
  const first = new PlacementLayout(root),
    second = new PlacementLayout(root);
  const snapshot = first.snapshot();
  snapshot.id = 'changed';
  expect(first.root.value.id).toBe('root');
  first.apply(operation);
  expect(second.snapshot()).toEqual(root);
  first.dispose();
  expect(first.apply(operation).ok).toBe(false);
});

test('invalid operations do not publish tree or increment revision', () => {
  const layout = new PlacementLayout(root);
  expect(layout.apply({...operation, targetId: 'missing'}).ok).toBe(false);
  expect(layout.revision).toBe(0);
  expect(layout.snapshot()).toEqual(root);
});

test('policy callbacks cannot reenter or commit after disposing the owner', () => {
  let nested: boolean | undefined;
  const layout = new PlacementLayout(root, {
    accepts: () => {
      nested = layout.apply(operation).ok;
      layout.dispose();
      return true;
    },
  });
  expect(layout.apply(operation).ok).toBe(false);
  expect(nested).toBe(false);
  expect(layout.revision).toBe(0);
  expect(layout.snapshot()).toEqual(root);
});
