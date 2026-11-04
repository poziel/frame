import {expect, test} from 'bun:test';
import {createFrame} from '../packages/core/src/framework/frame';
import {layoutChoices} from '../packages/core/src/components/framework/layoutChoices';
import type {QuickPickItem} from '../packages/core/src/components/framework/quickPick';

test('layout choices and every picker opening share one presentation slot', async () => {
  const frame = createFrame(),
    other = createFrame();
  frame.openLayoutCustomizer();
  expect(frame.layoutCustomizerOpen.value).toBe(true);
  frame.openQuickInput();
  expect(frame.layoutCustomizerOpen.value).toBe(false);
  frame.openLayoutCustomizer();
  expect(frame.quickInput.value).toBeNull();
  const pending = frame.showQuickPick([{id: 'one', label: 'One'}]);
  expect(frame.layoutCustomizerOpen.value).toBe(false);
  frame.layoutCustomizerOpen.value = true;
  expect(await pending).toBeUndefined();
  other.openQuickInput();
  expect(frame.layoutCustomizerOpen.value).toBe(true);
  expect(other.quickInput.value).not.toBeNull();
  frame.closeLayoutCustomizer();
  frame.openLayoutCustomizer();
  frame.dispose();
  expect(frame.layoutCustomizerOpen.value).toBe(false);
  frame.openLayoutCustomizer();
  expect(frame.layoutCustomizerOpen.value).toBe(false);
  other.dispose();
});

test('layout choices preserve application controls and use validated surface actions', () => {
  const frame = createFrame({
    layout: {user: {move: true, hide: true, close: true}},
  });
  const panel = frame.panels.register({
    id: 'custom',
    label: 'Custom panel',
    placement: {edge: 'right'},
  }).controller;
  panel.registerItem({
    id: 'one',
    label: 'One',
    component: {render: () => null},
  });
  panel.open('one');
  frame.surfaces.docks.register({
    id: 'tools',
    label: 'Tools',
    component: {render: () => null},
    placement: {edge: 'left'},
  });
  const nav = frame.surfaces.navigationBars.register({
    id: 'actions',
    label: 'Actions',
    placement: {edge: 'top'},
  }).controller;
  const find = (
    rows: readonly QuickPickItem[],
    label: string
  ): QuickPickItem | undefined => {
    for (const row of rows) {
      if (row.label === label) return row;
      const child = row.items && find(row.items, label);
      if (child) return child;
    }
  };
  let rows = layoutChoices(frame);
  find(rows, 'Menu bar')!.run!();
  expect(frame.layout.menuBarVisible).toBe(false);
  find(find(rows, 'Layout density')!.items!, 'Compact')!.run!();
  expect(frame.layout.density).toBe('compact');
  const options = find(rows, 'Custom panel')!.items!;
  expect(
    find(options, 'Move this panel')?.items?.some(
      (item) => item.label === 'Workspace'
    )
  ).toBe(true);
  find(options, 'Close panel content')!.run!();
  expect(panel.visible.value).toBe(false);
  rows = layoutChoices(frame);
  find(find(rows, 'Custom panel')!.items!, 'Open')!.run!();
  expect(panel.visible.value).toBe(true);
  const dock = rows.find((row) => row.id === 'dock:tools')!;
  expect(find(dock.items!, 'Attach outside content')).toBeDefined();
  const navRows = rows.find((row) => row.id === 'navigation:actions')!.items!;
  find(find(navRows, 'Display')!.items!, 'Text')!.run!();
  expect(nav.display.value).toBe('text');
  frame.placement.configure({interactions: {contextMenu: false}});
  expect(find(layoutChoices(frame), 'Move this panel')).toBeUndefined();
  frame.dispose();
});
