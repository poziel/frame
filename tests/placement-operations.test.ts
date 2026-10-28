import {expect, test} from 'bun:test';
import {PlacementLayout} from '../packages/core/src/framework/layout/placementLayout';

const workspace = {id: 'workspace', kind: 'workspace'} as const;
const panel = {kind: 'panel', id: 'layers'} as const;
const dock = {kind: 'dock', id: 'controls'} as const;

test('placement transfers unique ownership between tree, float, attachment and parking', () => {
  const layout = new PlacementLayout(workspace, {floating: true});
  expect(layout.place(panel, {edge: 'right'}).ok).toBe(true);
  const id = layout.nodeFor(panel)!;
  expect(
    layout.move(panel, {
      mode: 'floating',
      bounds: {x: 0, y: 0, width: 200, height: 100},
    }).ok
  ).toBe(true);
  expect(layout.nodeFor(panel)).toBeUndefined();
  expect(layout.floating.value).toHaveLength(1);
  expect(
    layout.place(dock, {
      mode: 'attached',
      target: panel,
      edge: 'top',
      placement: 'overlay',
    }).ok
  ).toBe(true);
  expect(layout.attachments.value).toHaveLength(1);
  expect(layout.move(panel, {edge: 'bottom'}).ok).toBe(true);
  expect(layout.floating.value).toHaveLength(0);
  expect(layout.nodeFor(panel)).toBe(id);
  expect(layout.move(panel, {mode: 'parked'}).ok).toBe(true);
  expect(layout.root.value).toEqual(workspace);
});

test('previews, invalid restores and resize are atomic and snapshots preserve dormant refs', () => {
  const layout = new PlacementLayout(workspace);
  layout.place(panel, {edge: 'left'});
  const snapshot = layout.exportSnapshot();
  const preview = layout.preview({
    kind: 'place',
    surface: panel,
    placement: {edge: 'bottom'},
  });
  expect(preview.ok).toBe(true);
  expect(layout.exportSnapshot()).toEqual(snapshot);
  const split = layout.root.value;
  expect(layout.resize(split.id, 0, 220).ok).toBe(true);
  expect(
    layout.restore({
      ...snapshot,
      floating: [{surface: panel, bounds: {x: 0, y: 0, width: 20, height: 20}}],
    }).ok
  ).toBe(false);
  expect(layout.restore(snapshot).ok).toBe(true);
  const other = new PlacementLayout(workspace);
  expect(other.restore(snapshot).ok).toBe(true);
  expect(other.exportSnapshot()).toEqual(snapshot);
  expect(other.reset().ok).toBe(true);
  expect(other.root.value).toEqual(workspace);
});

test('user policies are live and host placement bypasses user locks', () => {
  const layout = new PlacementLayout(workspace);
  expect(layout.can('move')).toBe(false);
  expect(
    layout.request({kind: 'place', surface: panel, placement: {edge: 'left'}})
      .ok
  ).toBe(false);
  layout.configure({user: {move: true, resize: true}});
  expect(layout.can('move')).toBe(true);
  expect(
    layout.request({kind: 'place', surface: panel, placement: {edge: 'left'}})
      .ok
  ).toBe(true);
  const stop = layout.registerSurface(panel, {visible: () => false});
  expect(layout.projectedRoot.value).toEqual(workspace);
  expect(layout.nodeFor(panel)).toBeDefined();
  stop();
  expect(layout.projectedRoot.value).toEqual(workspace);
});

test('restore defaults, hostile attachments and floating capability obey atomic ownership', () => {
  const layout = new PlacementLayout(workspace);
  layout.place(panel, {edge: 'left'});
  const initial = layout.exportSnapshot();
  expect(layout.setDefault(initial).ok).toBe(true);
  expect(
    layout.move(panel, {
      mode: 'floating',
      bounds: {x: 0, y: 0, width: 10, height: 10},
    }).ok
  ).toBe(false);
  expect(
    layout.place(dock, {
      mode: 'attached',
      target: {kind: 'dock', id: 'recursive'} as never,
      edge: 'left',
      placement: 'inside',
    }).ok
  ).toBe(false);
  expect(layout.exportSnapshot()).toEqual(initial);
  layout.remove(panel);
  expect(layout.reset().ok).toBe(true);
  expect(layout.exportSnapshot()).toEqual(initial);
  const independent = layout.exportSnapshot();
  independent.root.id = 'caller-mutated';
  expect(layout.root.value.id).not.toBe('caller-mutated');
});

test('arbitrary supplied leaf identity survives floating and parking, including preview', () => {
  const layout = new PlacementLayout(
    {
      id: 'split',
      kind: 'split',
      axis: 'x',
      children: [
        {
          node: {id: 'host-custom-id', kind: 'surface', surface: panel},
          min: 0,
          size: {px: 200},
        },
        {node: workspace, min: 0, size: {weight: 1}},
      ],
    },
    {floating: true}
  );
  layout.move(panel, {mode: 'parked'});
  layout.move(panel, {edge: 'right'});
  expect(layout.nodeFor(panel)).toBe('host-custom-id');
});

test('policy invalidation during validation rejects the pending transaction', () => {
  let layout: PlacementLayout;
  layout = new PlacementLayout(workspace, {
    accepts: () => {
      layout.invalidate();
      return true;
    },
  });
  expect(layout.place(panel, {edge: 'left'}).ok).toBe(false);
  expect(layout.root.value).toEqual(workspace);
});

test('resize clamps preference to track limits and never mutates exported snapshots', () => {
  const layout = new PlacementLayout({
    id: 'split',
    kind: 'split',
    axis: 'x',
    children: [
      {
        node: {id: 'panel', kind: 'surface', surface: panel},
        min: 80,
        max: 300,
        size: {px: 200},
      },
      {node: workspace, min: 0, size: {weight: 1}},
    ],
  });
  const saved = layout.exportSnapshot();
  expect(layout.resize('split', 0, 900).ok).toBe(true);
  const root = layout.root.value;
  expect(root.kind === 'split' && root.children[0].size).toEqual({px: 300});
  expect(saved.root.kind === 'split' && saved.root.children[0].size).toEqual({
    px: 200,
  });
  expect(layout.resize('split', -1, 90).ok).toBe(false);
});

test('whole-panel moves gather reserved selector rails into local presentation', () => {
  const railRoot = {
    id: 'rail-root',
    kind: 'split',
    axis: 'x',
    children: [
      {
        node: {
          id: 'rail',
          kind: 'panelViewBar',
          panelId: 'layers',
          barId: 'main',
        },
        min: 0,
        size: {px: 32},
      },
      {
        node: {id: 'layers', kind: 'surface', surface: panel},
        min: 0,
        size: {px: 200},
      },
      {node: workspace, min: 0, size: {weight: 1}},
    ],
  } as const;
  const layout = new PlacementLayout(structuredClone(railRoot) as never);
  expect(
    layout.apply({
      kind: 'move',
      sourceId: 'rail',
      targetId: 'workspace',
      side: 'below',
    }).ok
  ).toBe(false);
  expect(
    layout.apply({
      kind: 'move',
      sourceId: 'layers',
      targetId: 'workspace',
      side: 'below',
    }).ok
  ).toBe(true);
  expect(JSON.stringify(layout.snapshot())).not.toContain('panelViewBar');
  const other = new PlacementLayout(structuredClone(railRoot) as never);
  expect(other.move(panel, {edge: 'bottom'}).ok).toBe(true);
  expect(JSON.stringify(other.snapshot())).not.toContain('panelViewBar');
});

test('occupied edges in both axes export and restore deterministically', () => {
  const layout = new PlacementLayout(workspace);
  for (const edge of ['left', 'right', 'top', 'bottom'] as const) {
    expect(layout.place({kind: 'panel', id: `${edge}-first`}, {edge}).ok).toBe(
      true
    );
    expect(layout.place({kind: 'panel', id: `${edge}-second`}, {edge}).ok).toBe(
      true
    );
  }
  const snapshot = layout.exportSnapshot();
  const restored = new PlacementLayout(workspace);
  expect(restored.restore(snapshot).ok).toBe(true);
  expect(restored.exportSnapshot()).toEqual(snapshot);
  expect(restored.place({kind: 'panel', id: 'late'}, {edge: 'right'}).ok).toBe(
    true
  );
  expect(restored.root.value.kind).toBe('split');
});

test('disabled anchors reject host attachment and unknown anchors remain dormant', () => {
  const layout = new PlacementLayout(workspace);
  const stop = layout.registerSurface(panel, {available: () => false});
  const placement = {
    mode: 'attached',
    target: panel,
    edge: 'left',
    placement: 'inside',
  } as const;
  expect(layout.place(dock, placement).ok).toBe(false);
  stop();
  expect(layout.place(dock, placement).ok).toBe(true);
  expect(layout.attachments.value[0].target).toEqual(panel);
});

test('floating snapshots fall back to saved reserved destination or parking when disabled', () => {
  const layout = new PlacementLayout(workspace, {floating: true});
  layout.place(panel, {
    mode: 'floating',
    bounds: {x: 0, y: 0, width: 20, height: 20},
    returnPlacement: {edge: 'right'},
  });
  layout.place(dock, {
    mode: 'floating',
    bounds: {x: 0, y: 0, width: 20, height: 20},
  });
  const restored = new PlacementLayout(workspace);
  expect(restored.restore(layout.exportSnapshot()).ok).toBe(true);
  expect(restored.floating.value).toHaveLength(0);
  expect(restored.nodeFor(panel)).toBeDefined();
  expect(restored.exportSnapshot().parked).toEqual([dock]);
});

test('resize reset restores flexible host defaults through shared user validation', () => {
  const layout = new PlacementLayout({
    id: 'split',
    kind: 'split',
    axis: 'x',
    children: [
      {
        node: {id: 'panel', kind: 'surface', surface: panel},
        min: 0,
        size: {weight: 2},
      },
      {node: workspace, min: 0, size: {weight: 1}},
    ],
  });
  layout.resize('split', 0, 220);
  expect(
    layout.request({kind: 'resizeReset', nodeId: 'split', index: 0}).ok
  ).toBe(false);
  layout.configure({user: {resize: true}});
  expect(
    layout.request({kind: 'resizeReset', nodeId: 'split', index: 0}).ok
  ).toBe(true);
  const root = layout.root.value;
  expect(root.kind === 'split' && root.children[0].size).toEqual({weight: 2});
});

test('malformed saved return placements and invalid relative targets reject without mutation', () => {
  const layout = new PlacementLayout(workspace, {floating: true});
  const initial = layout.exportSnapshot();
  expect(
    layout.restore({
      ...initial,
      floating: [
        {
          surface: panel,
          bounds: {x: 0, y: 0, width: 10, height: 10},
          returnPlacement: {
            mode: 'reserved',
            target: {kind: 'node'},
            side: 'after',
          },
        },
      ],
    }).ok
  ).toBe(false);
  expect(
    layout.place(panel, {
      mode: 'reserved',
      target: {kind: 'node', id: 'missing'},
      side: 'before',
    }).ok
  ).toBe(false);
  expect(layout.exportSnapshot()).toEqual(initial);
});

test('existing float geometry uses move or resize grants independently from float creation', () => {
  const layout = new PlacementLayout(workspace, {
    floating: true,
    user: {move: true, resize: false},
  });
  layout.place(panel, {
    mode: 'floating',
    bounds: {x: 0, y: 0, width: 100, height: 100},
    returnPlacement: {edge: 'right'},
  });
  expect(
    layout.request({
      kind: 'floatingBounds',
      surface: panel,
      bounds: {x: 20, y: 30, width: 100, height: 100},
      action: 'move',
    }).ok
  ).toBe(true);
  expect(
    layout.request({
      kind: 'floatingBounds',
      surface: panel,
      bounds: {x: 20, y: 30, width: 200, height: 100},
      action: 'resize',
    }).ok
  ).toBe(false);
  layout.configure({user: {resize: true}});
  expect(
    layout.request({
      kind: 'floatingBounds',
      surface: panel,
      bounds: {x: 20, y: 30, width: 200, height: 100},
      action: 'resize',
    }).ok
  ).toBe(true);
  expect(
    layout.request({
      kind: 'floatingBounds',
      surface: panel,
      bounds: {x: 40, y: 30, width: 200, height: 100},
      action: 'move',
    }).ok
  ).toBe(false);
  expect(layout.floating.value[0].returnPlacement).toEqual({edge: 'right'});
  expect(
    layout.request({
      kind: 'place',
      surface: dock,
      placement: {
        mode: 'floating',
        bounds: {x: 0, y: 0, width: 50, height: 50},
      },
    }).ok
  ).toBe(false);
  expect(
    layout.apply({
      kind: 'floatingBounds',
      surface: dock,
      bounds: {x: 0, y: 0, width: 50, height: 50},
      action: 'move',
    }).ok
  ).toBe(false);
});
