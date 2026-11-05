import {expect, test} from 'bun:test';
import {createFrame} from '../packages/core/src/framework/frame';
import {layoutChoices} from '../packages/core/src/components/framework/layoutChoices';
import type {QuickMenuItem} from '../packages/core/src/components/framework/quickPick';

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
    rows: readonly QuickMenuItem[],
    label: string
  ): QuickMenuItem | undefined => {
    for (const row of rows) {
      if (row.label === label) return row;
      const child = row.items && find(row.items, label);
      if (child) return child;
    }
  };
  let rows = layoutChoices(frame);
  find(rows, 'Menu bar')!.run!();
  expect(frame.layout.menuBarVisible).toBe(false);
  rows.find((row) => row.id === 'density:compact')!.run!();
  expect(frame.layout.density).toBe('compact');
  const options = rows;
  expect(
    rows.filter((row) => row.sectionLabel?.startsWith('Custom panel'))
  ).toHaveLength(1);
  expect(rows.filter((row) => row.sectionLabel === 'Tools')).toHaveLength(1);
  expect(rows.filter((row) => row.sectionLabel === 'Actions')).toHaveLength(1);
  expect(rows.some((row) => row.id === 'navigation:actions:display:text')).toBe(
    false
  );
  expect(
    find(options, 'Move this panel')?.items?.some(
      (item) => item.label === 'Workspace'
    )
  ).toBe(true);
  rows.find((row) => row.id === 'panel:custom:visibility')!.run!();
  expect(panel.visible.value).toBe(false);
  rows = layoutChoices(frame);
  rows.find((row) => row.id === 'panel:custom:visibility')!.run!();
  expect(panel.visible.value).toBe(true);
  rows = layoutChoices(frame);
  const panelIndex = rows.findIndex(
    (row) => row.id === 'panel:custom:visibility'
  );
  expect(rows[panelIndex]!.label).toBe('Panel visibility');
  expect(rows[panelIndex]!.items).toBeUndefined();
  const barVisibility = rows[panelIndex + 1]!;
  expect(barVisibility.label).toBe('Panel bar visibility');
  expect(barVisibility.items).toBeUndefined();
  const bar = panel.bars.items.value[0]!;
  const previous = bar.visible.value;
  barVisibility.run!();
  expect(bar.visible.value).toBe(!previous);
  expect(panel.visible.value).toBe(true);
  expect(find(rows, 'Attach outside content')).toBeDefined();
  rows
    .find((row) => row.id === 'navigation:actions:display')!
    .items!.find((row) => row.id === 'navigation:actions:display:text')!.run!();
  expect(nav.display.value).toBe('text');
  frame.placement.configure({interactions: {contextMenu: false}});
  expect(find(layoutChoices(frame), 'Move this panel')).toBeUndefined();
  frame.dispose();
});

test('customization uses flat icon rows, captions and independent visibility actions', () => {
  const frame = createFrame();
  const rows = layoutChoices(frame);
  expect(rows.some((row) => row.type === 'heading')).toBe(false);
  expect(rows.every((row) => typeof row.icon === 'string')).toBe(true);
  const menu = rows.find((row) => row.id === 'menuBarVisible')!;
  expect(menu.sectionLabel).toBe('Visibility');
  expect(menu.actions?.[0]?.icon).toBe('eye');
  menu.actions![0]!.run();
  expect(frame.layout.menuBarVisible).toBe(false);
  const normal = rows.find((row) => row.id === 'density:default')!;
  const compact = rows.find((row) => row.id === 'density:compact')!;
  expect(normal.separatorBefore).toBe(true);
  expect(normal.sectionLabel).toBe('Layout density');
  expect(compact.sectionLabel).toBeUndefined();
  expect(compact.separatorBefore).toBe(false);
  rows.find((row) => row.id === 'quick-position:center')!.run!();
  expect(frame.layout.quickInputPosition).toBe('center');
  frame.dispose();
});
