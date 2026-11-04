import {describe, expect, test} from 'bun:test';
import {createPanelTestFrame as createFrame} from './helpers/panelFrame';
import {Workspace} from '../packages/core/src/framework/workspace/workspace';
import type {WorkspaceNode} from '../packages/core/src/framework/workspace/workspaceTypes';

function leaves(node: WorkspaceNode): string[] {
  return node.type === 'pane'
    ? [node.id]
    : [...leaves(node.first), ...leaves(node.second)];
}

describe('workspace panes', () => {
  test('splits in all four directions, retaining the original content identity', () => {
    for (const direction of ['left', 'right', 'up', 'down'] as const) {
      const workspace = new Workspace();
      const original = workspace.panes.value[0];
      const added = workspace.split(direction);
      const root = workspace.root.value;
      expect(root.type).toBe('split');
      if (root.type !== 'split') throw new Error('Missing split');
      expect(root.axis).toBe(
        direction === 'left' || direction === 'right' ? 'x' : 'y'
      );
      expect(leaves(root)).toEqual(
        direction === 'left' || direction === 'up'
          ? [added, original!.id]
          : [original!.id, added]
      );
      expect(workspace.panes.value[0]).toBe(original);
      expect(workspace.activePane.value).toBe(added);
    }
  });
  test('nested splits resize and collapse without losing surviving pane content', () => {
    const workspace = new Workspace();
    const second = workspace.split('right');
    const component = {render: () => null};
    workspace.setPane(second, {
      label: 'Preview',
      component,
      props: {selected: 5},
    });
    const saved = workspace.panes.value.find((pane) => pane.id === second);
    const third = workspace.split('down', second);
    expect(leaves(workspace.root.value)).toEqual([
      workspace.initialPaneId,
      second,
      third,
    ]);
    const root = workspace.root.value;
    if (root.type !== 'split' || root.second.type !== 'split')
      throw new Error('Missing nested split');
    workspace.resize(root.second.id, 2);
    const resized = workspace.root.value;
    if (resized.type !== 'split' || resized.second.type !== 'split')
      throw new Error('Missing nested split');
    expect(resized.second.ratio).toBe(0.9);
    expect(workspace.close(workspace.initialPaneId)).toBe(true);
    expect(workspace.close(third)).toBe(true);
    expect(workspace.root.value).toEqual({type: 'pane', id: second});
    expect(workspace.panes.value[0]).toBe(saved);
    expect(workspace.close(second)).toBe(false);
    expect(workspace.activePane.value).toBe(second);
    expect(() => workspace.split('right', 'missing')).toThrow();
  });
});

describe('nested menu contributions', () => {
  const component = {render: () => null};
  test('nested menus can become activities, return to a collection, and move between regions', async () => {
    const frame = createFrame();
    const remove = frame.panels.get('primary')!.registerItem({
      id: 'group',
      label: 'Group',
      children: [{id: 'child', label: 'Child', component}],
    });
    const child = frame.panels.getItem('group')!.children![0];
    expect(
      frame.panels.exportState().items.find((item) => item.id === 'child')
        ?.parentId
    ).toBe('group');
    expect(
      frame.panels.moveItem('child', {
        panelId: 'primary',
        before: undefined,
        parentId: null,
      })
    ).toBe(true);
    expect(
      frame.panels
        .get('primary')!
        .items.value.find((view) => view.id === 'child')
    ).toBe(child);
    expect(frame.panels.getItem('group')!.children!).toHaveLength(0);
    expect(frame.panels.getItemCommand('child')).toBe('frame.items.open.child');
    expect(
      frame.panels.moveItem('child', {
        panelId: 'primary',
        before: undefined,
        parentId: 'group',
      })
    ).toBe(true);
    expect(frame.panels.getItem('group')!.children![0]).toBe(child);
    expect(
      frame.panels.moveItem('group', {
        panelId: 'secondary',
        before: undefined,
        parentId: null,
      })
    ).toBe(true);
    expect(frame.panels.getItemPanel('child')?.id).toBe('secondary');
    frame.panels.get('secondary')!.close();
    await frame.executeCommand('frame.items.open.child');
    expect(frame.panels.get('secondary')!.selectedItemId.value).toBe('group');
    expect(frame.panels.get('secondary')!.visible.value).toBe(true);
    frame.panels.getItemPanel('group')!.setItemCollapsed('group', true);
    frame.panels.getItemPanel('child')!.setItemCollapsed('child', true);
    frame.panels.getItemPanel('child')?.open('child');
    expect(frame.panels.getItem('group')?.collapsed).toBe(false);
    expect(frame.panels.getItem('child')?.collapsed).toBe(false);
    remove();
    expect(frame.panels.allItems.value).toHaveLength(0);
    expect(frame.commands.get('frame.items.open.group')).toBeUndefined();
    expect(frame.commands.get('frame.items.open.child')).toBeUndefined();
  });
  test('collections reject cycles and plain content rejects nested drops', () => {
    const frame = createFrame();
    frame.panels.get('primary')!.registerItem({
      id: 'outer',
      label: 'Outer',
      children: [{id: 'inner', label: 'Inner', children: []}],
    });
    frame.panels
      .get('bottom')!
      .registerItem({id: 'plain', label: 'Plain', component});
    expect(
      frame.panels.moveItem('outer', {
        panelId: 'primary',
        before: undefined,
        parentId: 'inner',
      })
    ).toBe(false);
    expect(
      frame.panels.moveItem('inner', {
        panelId: 'primary',
        before: undefined,
        parentId: 'inner',
      })
    ).toBe(false);
    expect(
      frame.panels.moveItem('inner', {
        panelId: 'bottom',
        before: undefined,
        parentId: 'plain',
      })
    ).toBe(false);
    expect(() =>
      frame.panels
        .get('primary')!
        .registerItem({id: 'invalid', label: 'Both', component, children: []})
    ).toThrow();
    expect(
      frame.panels.allItems.value.some((view) => view.id === 'invalid')
    ).toBe(false);
  });
  test('unregistering a collection rehomes independently registered menus', () => {
    const frame = createFrame();
    const remove = frame.panels
      .get('primary')!
      .registerItem({id: 'collection', label: 'Collection', children: []});
    frame.panels
      .get('bottom')!
      .registerItem({id: 'independent', label: 'Independent', component});
    frame.panels.moveItem('independent', {
      panelId: 'primary',
      before: undefined,
      parentId: 'collection',
    });
    remove();
    expect(
      frame.panels.exportState().items.find((item) => item.id === 'independent')
        ?.parentId
    ).toBeNull();
    expect(frame.panels.get('primary')!.items.value[0]?.id).toBe('independent');
    expect(frame.panels.allItems.value).toHaveLength(1);
  });
});

test('workspace banner registration, visibility, Zen restoration, and disposal', () => {
  const frame = createFrame();
  const component = {render: () => null};
  expect(frame.layout.bannerVisible).toBe(false);
  const remove = frame.registerWorkspaceBanner({
    id: 'notice',
    label: 'Notice',
    component,
  });
  expect(() =>
    frame.registerWorkspaceBanner({id: 'other', label: 'Other', component})
  ).toThrow();
  frame.openWorkspaceBanner();
  expect(frame.layout.bannerVisible).toBe(true);
  frame.setZenMode(true);
  expect(frame.layout.bannerVisible).toBe(false);
  frame.setZenMode(false);
  expect(frame.layout.bannerVisible).toBe(true);
  remove();
  expect(frame.workspaceBanner.value).toBeUndefined();
  expect(frame.layout.bannerVisible).toBe(false);
  frame.registerWorkspaceBanner({id: 'next', label: 'Next', component});
  remove();
  expect(frame.workspaceBanner.value?.id).toBe('next');
});

test('nested menu movement honors parent locks and same-parent reordering', () => {
  const frame = createFrame();
  const component = {render: () => null};
  frame.panels.get('primary')!.registerItem({
    id: 'root',
    label: 'Root',
    children: [
      {id: 'fixed', label: 'Fixed', component, movable: false},
      {id: 'next', label: 'Next', component},
    ],
  });
  expect(
    frame.panels.requestItemMove('fixed', {panelId: 'bottom', parentId: null})
  ).toBe(false);
  expect(
    frame.panels.moveItem('fixed', {
      panelId: 'primary',
      before: undefined,
      parentId: 'root',
    })
  ).toBe(true);
  expect(
    frame.panels.getItem('root')!.children!.map((child) => child.id)
  ).toEqual(['next', 'fixed']);
  frame.placement.configure({user: {moveItems: false}});
  expect(
    frame.panels.requestItemMove('next', {panelId: 'bottom', parentId: null})
  ).toBe(false);
});
