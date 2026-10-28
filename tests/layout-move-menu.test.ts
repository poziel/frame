import {expect, test} from 'bun:test';
import {PlacementLayout} from '../packages/core/src/framework/layout/placementLayout';
import {
  buildLayoutMoveMenu,
  runLayoutMoveMenu,
} from '../packages/core/src/components/framework/layoutMoveMenu';

function fixture() {
  const placement = new PlacementLayout(
    {id: 'workspace', kind: 'workspace'},
    {user: {move: true, float: true}, floating: true}
  );
  const surface = {kind: 'dock', id: 'tools'} as const;
  placement.place(surface, {edge: 'left'});
  const source = {
    id: placement.nodeFor(surface)!,
    surface,
    bounds: {x: 0, y: 0, width: 120, height: 200},
  };
  const targets = [
    {
      id: 'workspace',
      label: 'Workspace',
      nodeId: 'workspace',
      anchor: {kind: 'workspace'} as const,
    },
  ];
  return {placement, source, targets};
}

test('drag and context menu modes are independent and invalidate pending gestures', () => {
  const {placement} = fixture();
  for (const drag of [false, true])
    for (const contextMenu of [false, true]) {
      const revision = placement.revision;
      placement.configure({interactions: {drag, contextMenu}});
      expect(placement.canInteract('drag')).toBe(drag);
      expect(placement.canInteract('contextMenu')).toBe(contextMenu);
      expect(placement.revision).toBeGreaterThan(revision);
    }
  placement.configure({user: {move: false}});
  expect(placement.canInteract('contextMenu')).toBe(false);
});

test('partial input updates preserve the other mode and remain per instance', () => {
  const first = fixture().placement;
  const second = fixture().placement;
  first.configure({interactions: {drag: false, contextMenu: false}});
  first.configure({interactions: {contextMenu: true}});
  expect(first.canInteract('drag')).toBe(false);
  expect(first.canInteract('contextMenu')).toBe(true);
  expect(second.canInteract('drag')).toBe(true);
  expect(second.canInteract('contextMenu')).toBe(true);
  const snapshot = first.exportSnapshot();
  first.configure({interactions: {contextMenu: false}});
  first.restore(snapshot);
  expect(first.canInteract('contextMenu')).toBe(false);
  first.dispose();
  expect(first.canInteract('drag')).toBe(false);
});

test('dock menus enumerate all directions and all four placement behaviors', () => {
  const {placement, source, targets} = fixture();
  const menu = buildLayoutMoveMenu(placement, source, targets);
  const move = menu.items[0]!;
  expect(move.type !== 'separator' && move.label).toBe('Move this dock');
  if (move.type === 'separator') throw new Error('Missing move menu');
  const workspace = move.children![0]!;
  if (workspace.type === 'separator') throw new Error('Missing workspace');
  expect(
    workspace.children!.map((item) => item.type !== 'separator' && item.label)
  ).toEqual(['Left', 'Top', 'Right', 'Bottom']);
  const left = workspace.children![0]!;
  if (left.type === 'separator') throw new Error('Missing direction');
  expect(
    left.children!.map((item) => item.type !== 'separator' && item.label)
  ).toEqual([
    'Split beside a region',
    'Attach inside content',
    'Attach outside content',
    'Bound overlay',
  ]);
  const inside = left.children![1]!;
  expect(runLayoutMoveMenu(placement, menu, inside.id)?.ok).toBe(true);
  expect(placement.attachments.value[0]).toMatchObject({
    target: {kind: 'workspace'},
    edge: 'left',
    placement: 'inside',
  });
});

test('menu execution rechecks interaction permissions and rejects stale destinations', () => {
  const {placement, source, targets} = fixture();
  const menu = buildLayoutMoveMenu(placement, source, targets);
  const operation = [...menu.operations.keys()][0]!;
  placement.configure({interactions: {drag: true, contextMenu: false}});
  const before = placement.exportSnapshot();
  expect(runLayoutMoveMenu(placement, menu, operation)?.ok).toBe(false);
  expect(placement.exportSnapshot()).toEqual(before);
  placement.configure({interactions: {contextMenu: true}});
  expect(runLayoutMoveMenu(placement, menu, operation)?.ok).toBe(false);
});

test('ordinary panel menus use relative split operations and omit dock behaviors', () => {
  const {placement, targets} = fixture();
  const surface = {kind: 'panel', id: 'layers'} as const;
  placement.place(surface, {edge: 'right'});
  const menu = buildLayoutMoveMenu(
    placement,
    {
      id: placement.nodeFor(surface)!,
      surface,
      bounds: {x: 0, y: 0, width: 200, height: 200},
    },
    targets
  );
  const right = [...menu.operations.values()].find(
    (operation) => operation.kind === 'move' && operation.side === 'after'
  );
  expect(right).toMatchObject({
    kind: 'move',
    targetId: 'workspace',
    side: 'after',
  });
  expect(
    [...menu.operations.values()].some(
      (operation) =>
        operation.kind === 'place' && operation.placement.mode === 'attached'
    )
  ).toBe(false);
});
