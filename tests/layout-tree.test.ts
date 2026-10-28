import {expect, test} from 'bun:test';
import {
  normalizeLayoutTree,
  validateLayoutTree,
} from '../packages/core/src/framework/layout/layoutTree';

const workspace = {id: 'workspace', kind: 'workspace'} as const;
const panel = {
  id: 'explorer',
  kind: 'surface',
  surface: {kind: 'panel', id: 'explorer'},
} as const;
const track = (node: unknown) => ({node, size: {weight: 1}, min: 0});

test('rejects coercible non-string surface kinds', () => {
  expect(
    validateLayoutTree({
      id: 'root',
      kind: 'split',
      axis: 'x',
      children: [
        track(workspace),
        track({id: 'p', kind: 'surface', surface: {kind: ['panel'], id: 'p'}}),
      ],
    }).length
  ).toBeGreaterThan(0);
});

test('rejects sparse children even when workspace is present', () => {
  const children = [track(workspace), , track(panel)];
  expect(
    validateLayoutTree({id: 'root', kind: 'split', axis: 'x', children}).length
  ).toBeGreaterThan(0);
});

test('validates reserved geometry and linked panel bar leaves', () => {
  expect(
    validateLayoutTree({
      id: 'root',
      kind: 'split',
      axis: 'x',
      children: [
        track({
          id: 'rail',
          kind: 'panelViewBar',
          panelId: 'explorer',
          barId: 'main',
        }),
        track(panel),
        track(workspace),
      ],
    })
  ).toEqual([]);
});

test('rejects missing workspace, duplicate nodes and duplicate surface placement', () => {
  expect(validateLayoutTree(panel).length).toBeGreaterThan(0);
  expect(
    validateLayoutTree({
      id: 'root',
      kind: 'split',
      axis: 'x',
      children: [
        track(workspace),
        track(workspace),
        track(panel),
        track({...panel, id: 'other'}),
      ],
    }).length
  ).toBeGreaterThan(0);
});

test('rejects cycles, invalid tracks and unknown kinds without throwing', () => {
  const cyclic: Record<string, unknown> = {
    id: 'root',
    kind: 'split',
    axis: 'x',
  };
  cyclic.children = [track(workspace), track(cyclic)];
  for (const value of [
    cyclic,
    null,
    {kind: 'other'},
    {
      id: 'root',
      kind: 'split',
      axis: 'x',
      children: [track(workspace), {node: panel, size: {weight: 0}, min: NaN}],
    },
  ])
    expect(validateLayoutTree(value).length).toBeGreaterThan(0);
});

test('normalizes empty and singleton splits without mutating source', () => {
  const input = {
    id: 'root',
    kind: 'split',
    axis: 'x',
    children: [
      track({id: 'empty', kind: 'split', axis: 'y', children: []}),
      track({
        id: 'single',
        kind: 'split',
        axis: 'y',
        children: [track(workspace)],
      }),
    ],
  };
  const before = structuredClone(input);
  expect(normalizeLayoutTree(input)).toEqual(workspace);
  expect(input).toEqual(before);
});
