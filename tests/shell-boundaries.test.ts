import {expect, test} from 'bun:test';
import {PlacementLayout} from '../packages/core/src/framework/layout/placementLayout';
import {
  buildLayoutMoveMenu,
  runLayoutMoveMenu,
} from '../packages/core/src/components/framework/layoutMoveMenu';
import type {
  PlacementAnchor,
  PlacementEdge,
} from '../packages/core/src/framework/layout/placementTypes';

const workspace = {id: 'workspace', kind: 'workspace'} as const;
const boundaries = [
  {kind: 'titleBar', edge: 'bottom', label: 'Below title bar'},
  {kind: 'statusBar', edge: 'top', label: 'Above status bar'},
] as const;

for (const kind of ['dock', 'panel', 'navigationBar'] as const) {
  for (const boundary of boundaries) {
    test(`${kind} can move to ${boundary.label} through the host and user APIs`, () => {
      const layout = new PlacementLayout(workspace, {user: {move: true}});
      const surface = {kind, id: 'tools'};
      expect(layout.place(surface, {edge: 'left'}).ok).toBe(true);
      const operation = {
        kind: 'place' as const,
        surface,
        placement: {
          mode: 'attached' as const,
          target: {kind: boundary.kind} as PlacementAnchor,
          edge: boundary.edge,
          placement: 'outside' as const,
        },
      };
      expect(layout.preview(operation, {source: 'user'}).ok).toBe(true);
      expect(layout.request(operation).ok).toBe(true);
      expect(layout.root.value).toEqual(workspace);
      const snapshot = layout.exportSnapshot();
      expect(snapshot.attachments).toHaveLength(1);
      const other = new PlacementLayout(workspace);
      expect(other.restore(snapshot).ok).toBe(true);
      expect(other.exportSnapshot()).toEqual(snapshot);
      for (const edge of [
        'left',
        'right',
        'top',
        'bottom',
      ] as PlacementEdge[]) {
        if (edge === boundary.edge) continue;
        expect(layout.place(surface, {...operation.placement, edge}).ok).toBe(
          false
        );
        expect(layout.exportSnapshot()).toEqual(snapshot);
        const invalid = structuredClone(snapshot);
        invalid.attachments[0]!.edge = edge;
        expect(layout.restore(invalid).ok).toBe(false);
        expect(layout.exportSnapshot()).toEqual(snapshot);
      }
      for (const placement of ['inside', 'overlay'] as const) {
        expect(
          layout.place(surface, {...operation.placement, placement}).ok
        ).toBe(false);
        expect(layout.exportSnapshot()).toEqual(snapshot);
      }
      layout.configure({user: {move: false}});
      expect(layout.request(operation).ok).toBe(false);
      expect(layout.place(surface, operation.placement).ok).toBe(true);
      layout.dispose();
      expect(layout.place(surface, operation.placement).ok).toBe(false);
    });
  }

  test(`${kind} movement menus offer only the inward shell edges`, () => {
    const layout = new PlacementLayout(workspace, {user: {move: true}});
    const surface = {kind, id: 'tools'};
    layout.place(surface, {edge: 'left'});
    const menu = buildLayoutMoveMenu(
      layout,
      {
        id: layout.nodeFor(surface)!,
        surface,
        bounds: {x: 0, y: 0, width: 200, height: 200},
      },
      boundaries.map((boundary) => ({
        id: boundary.kind,
        label: boundary.kind,
        anchor: {kind: boundary.kind} as PlacementAnchor,
      }))
    );
    const operations = [...menu.operations.values()];
    expect(operations).toHaveLength(2);
    for (const boundary of boundaries) {
      expect(operations).toContainEqual(
        expect.objectContaining({
          kind: 'place',
          surface,
          placement: {
            mode: 'attached',
            target: {kind: boundary.kind},
            edge: boundary.edge,
            placement: 'outside',
            order: 0,
          },
        })
      );
    }
    expect(
      runLayoutMoveMenu(layout, menu, [...menu.operations.keys()][0]!)?.ok
    ).toBe(true);
  });
}
import {Frame} from '../packages/core/src/framework/frame';

test('boundary panels retain maximization and restore their saved placement', () => {
  const frame = new Frame();
  const panel = frame.panels.register({
    id: 'inspector',
    label: 'Inspector',
    placement: {
      mode: 'attached',
      target: {kind: 'titleBar'},
      edge: 'bottom',
      placement: 'outside',
    },
  }).controller;
  panel.registerItem({
    id: 'details',
    label: 'Details',
    maximizable: true,
    component: {render: () => null},
  });
  panel.open();
  const snapshot = frame.placement.exportSnapshot();
  expect(panel.maximize()).toBe(true);
  expect(panel.maximized.value).toBe(true);
  expect(panel.restore()).toBe(true);
  expect(frame.placement.exportSnapshot()).toEqual(snapshot);
  panel.maximize();
  panel.disable();
  expect(panel.maximized.value).toBe(false);
  frame.dispose();
});
