import {expect, test} from 'bun:test';
import {createFrame} from '../packages/core/src/framework/frame';

test('navigation collapse is independent of display and only affects vertical icon and text bars', () => {
  const frame = createFrame();
  const bar = frame.surfaces.navigationBars.register({
    id: 'nav',
    label: 'Navigation',
    display: 'both',
    placement: {edge: 'left'},
  }).controller;
  frame.captureLayoutDefaults();
  expect(bar.collapsed.value).toBe(false);
  expect(bar.setCollapsed(true)).toBe(true);
  expect(bar.display.value).toBe('both');
  expect(bar.effectiveDisplay.value).toBe('icons');
  frame.placement.place(bar.ref, {edge: 'top'});
  expect(bar.effectiveDisplay.value).toBe('both');
  expect(bar.collapsed.value).toBe(true);
  frame.placement.place(bar.ref, {edge: 'right'});
  bar.setDisplay('text');
  expect(bar.effectiveDisplay.value).toBe('text');
  bar.setDisplay('both');
  expect(bar.effectiveDisplay.value).toBe('icons');
  frame.resetLayout();
  expect(bar.collapsed.value).toBe(false);
  frame.dispose();
  expect(bar.setCollapsed(true)).toBe(false);
});
test('panel separator additions require opt-in while explicit navigation separators remain host-owned', () => {
  const frame = createFrame(),
    other = createFrame();
  const panel = frame.panels.register({
    id: 'panel',
    label: 'Panel',
    bars: [{id: 'locked'}, {id: 'editable', allowAddSeparator: true}],
  }).controller;
  const locked = panel.bars.get('locked')!,
    editable = panel.bars.get('editable')!;
  expect(locked.addSeparator()).toBeUndefined();
  const id = editable.addSeparator();
  expect(id).toBeString();
  expect(editable.separators.value).toHaveLength(1);
  expect(editable.removeSeparator(id!)).toBe(true);
  expect(editable.separators.value).toHaveLength(0);
  const remove = editable.registerSeparator({id: 'fixed'});
  expect(editable.removeSeparator('fixed')).toBe(false);
  remove();
  remove();
  expect(editable.separators.value).toHaveLength(0);
  const nav = frame.surfaces.navigationBars.register({
    id: 'nav',
    label: 'Navigation',
  }).controller;
  const removeFixed = nav.registerItem({id: 'fixed', type: 'separator'});
  expect(nav.removeSeparator('fixed')).toBe(false);
  removeFixed();
  nav.registerItem({id: 'editable', type: 'separator', allowRemove: true});
  expect(nav.find('editable')?.type).toBe('separator');
  expect(nav.removeSeparator('editable')).toBe(true);
  expect(other.panels.items.value).toHaveLength(0);
  expect(frame.panels.allItems.value).toHaveLength(0);
  frame.dispose();
  expect(editable.addSeparator()).toBeUndefined();
  expect(nav.removeSeparator('editable')).toBe(false);
  other.dispose();
});
test('host separator disposers survive reordering and cannot remove replacements', () => {
  const frame = createFrame();
  const panel = frame.panels.register({id: 'panel', label: 'Panel'}).controller;
  const bar = panel.bars.get('main')!;
  const remove = bar.registerSeparator({id: 'divider', allowRemove: true});
  expect(bar.moveSeparator('divider')).toBe(true);
  remove();
  expect(bar.separators.value).toHaveLength(0);
  bar.registerSeparator({id: 'divider'});
  remove();
  expect(bar.separators.value).toHaveLength(1);
  frame.dispose();
});
test('selector availability narrows user presentation requests independently of trusted separator edits', () => {
  const frame = createFrame();
  const first = frame.panels.register({id: 'one', label: 'One'}).controller,
    second = frame.panels.register({id: 'two', label: 'Two'}).controller;
  for (const panel of [first, second]) {
    const bar = panel.bars.get('main')!;
    bar.registerSeparator({id: 'locked'});
    panel.disable();
    expect(bar.available.value).toBe(false);
    expect(bar.requestDisplay('icons')).toBe(false);
    expect(bar.moveSeparator('locked')).toBe(true);
    panel.enable();
    expect(bar.requestDisplay('icons')).toBe(true);
    expect(bar.available.value).toBe(true);
  }
  frame.dispose();
});
