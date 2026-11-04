import {test, expect} from 'bun:test';
import {createPanelTestFrame} from './helpers/panelFrame';

const item = (id: string) => ({id, label: id, component: {render: () => null}});

test('headerless content retains its policy through moving, closing and reopening', () => {
  const frame = createPanelTestFrame(),
    other = createPanelTestFrame();
  const bottom = frame.panels.get('bottom')!,
    right = frame.panels.get('secondary')!;
  bottom.registerItem({...item('matrix'), showHeader: false});
  bottom.registerItem(item('output'));
  other.panels.get('bottom')!.registerItem(item('matrix'));
  bottom.open('matrix');
  expect(frame.panels.getItem('matrix')?.showHeader).toBe(false);
  expect(frame.panels.getItem('output')?.showHeader).toBeUndefined();
  expect(other.panels.getItem('matrix')?.showHeader).toBeUndefined();
  frame.panels.moveItem('matrix', {panelId: right.id});
  right.close();
  right.open('matrix');
  expect(right.visible.value).toBe(true);
  expect(frame.panels.getItem('matrix')?.showHeader).toBe(false);
  frame.dispose();
  other.dispose();
});

test('placement and bar preferences reset to captured host defaults independently per instance', () => {
  const frame = createPanelTestFrame(),
    other = createPanelTestFrame();
  const bottom = frame.panels.get('bottom')!;
  const bar = bottom.bars.get('main')!;
  bar.setDisplay('icons');
  frame.captureLayoutDefaults();
  const initial = frame.placement.exportSnapshot();
  expect(
    frame.placement.place({kind: 'panel', id: bottom.id}, {edge: 'right'}).ok
  ).toBe(true);
  bar.setDisplay('text');
  expect(frame.placement.exportSnapshot()).not.toEqual(initial);
  frame.resetLayout();
  expect(frame.placement.exportSnapshot()).toEqual(initial);
  expect(bar.display.value).toBe('icons');
  expect(other.panels.get('bottom')!.bars.get('main')!.display.value).toBe(
    'both'
  );
  frame.dispose();
  expect(bar.setDisplay('text')).toBe(false);
  other.dispose();
});

test('content hiding repairs selection while selector hiding preserves registration and presentation', () => {
  const frame = createPanelTestFrame();
  const panel = frame.panels.get('bottom')!,
    bar = panel.bars.get('main')!;
  const remove = panel.registerItem(item('terminal'));
  panel.registerItem(item('problems'));
  panel.open('terminal');
  const original = frame.panels.getItem('terminal');
  bar.setItemVisible('terminal', false);
  expect(panel.selectedItemId.value).toBe('terminal');
  expect(panel.visible.value).toBe(true);
  panel.setItemVisible('terminal', false);
  expect(panel.selectedItemId.value).toBe('problems');
  expect(panel.items.value).toHaveLength(2);
  panel.open('terminal');
  expect(frame.panels.getItem('terminal')).toBe(original);
  expect(frame.panels.getItem('terminal')?.visible).toBe(true);
  bar.setBadge('terminal', 0);
  bar.setBadgeVisible('terminal', false);
  expect(bar.getItemState('terminal')?.badge).toBe(0);
  expect(bar.getItemState('terminal')?.badgeVisible).toBe(false);
  remove();
  panel.registerItem(item('terminal'));
  expect(bar.getItemState('terminal')?.badge).toBeUndefined();
  expect(bar.getItemState('terminal')?.badgeVisible).toBe(true);
  panel.close();
  expect(panel.visible.value).toBe(false);
  frame.dispose();
  expect(bar.items.value).toEqual([]);
});

test('initial selector visibility and badges are local to each bar', () => {
  const frame = createPanelTestFrame();
  const panel = frame.panels.get('bottom')!;
  const bar = panel.bars.register({
    id: 'custom',
    hidden: ['hidden'],
    hiddenBadges: ['hidden'],
  }).controller;
  panel.registerItem({...item('hidden'), badge: 4});
  panel.registerItem(item('visible'));
  expect(bar.getItemState('hidden')?.visible).toBe(false);
  expect(bar.getItemState('hidden')?.badgeVisible).toBe(false);
  expect(panel.bars.get('main')!.getItemState('hidden')?.visible).toBe(true);
  expect(bar.setItemVisible('missing', false)).toBe(false);
  expect(bar.setBadge('missing', 1)).toBe(false);
  frame.dispose();
});
