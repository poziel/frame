import {expect, test} from 'bun:test';
import {createFrame} from '../packages/core/src/framework/frame';

test('navigation justification is explicit, isolated and restored from captured defaults', () => {
  const frame = createFrame(),
    other = createFrame();
  const first = frame.surfaces.navigationBars.register({
    id: 'first',
    label: 'First',
    placement: {edge: 'right'},
  }).controller;
  const second = other.surfaces.navigationBars.register({
    id: 'second',
    label: 'Second',
    justification: 'center',
  }).controller;
  frame.captureLayoutDefaults();
  expect(first.justification.value).toBe('left');
  expect(second.justification.value).toBe('center');
  expect(first.setJustification('right')).toBe(true);
  expect(frame.placement.place(first.ref, {edge: 'left'}).ok).toBe(true);
  expect(first.justification.value).toBe('right');
  expect(first.setJustification('invalid' as never)).toBe(false);
  frame.resetLayout();
  expect(first.justification.value).toBe('left');
  frame.dispose();
  expect(first.setJustification('center')).toBe(false);
  other.dispose();
});

test('navigation registration is optional with explicit placement and independent item cleanup', async () => {
  const frame = createFrame(),
    other = createFrame();
  const bar = frame.surfaces.navigationBars.register({
    id: 'actions',
    label: 'Actions',
    placement: {edge: 'right'},
    display: 'both',
    size: 'compact',
  }).controller;
  expect(other.surfaces.navigationBars.items.value).toEqual([]);
  expect(bar.orientation.value).toBe('vertical');
  let calls = 0;
  const remove = bar.registerItem({
    id: 'home',
    type: 'action',
    label: 'Home',
    run: () => {
      calls++;
    },
  });
  frame.captureLayoutDefaults();
  const initialPlacement = frame.placement.exportSnapshot();
  expect(calls).toBe(0);
  expect(await bar.activate('home')).toBe(true);
  expect(calls).toBe(1);
  for (const edge of ['top', 'left', 'bottom', 'right'] as const)
    expect(frame.placement.place(bar.ref, {edge}).ok).toBe(true);
  bar.setVisible(false);
  frame.resetLayout();
  expect(bar.visible.value).toBe(true);
  expect(frame.placement.exportSnapshot()).toEqual(initialPlacement);
  const snapshot = frame.exportLayout();
  frame.setZenMode(true);
  expect(bar.visible.value).toBe(true);
  frame.setZenMode(false);
  expect(frame.exportLayout()).toEqual(snapshot);
  remove();
  remove();
  frame.dispose();
  expect(await bar.activate('home')).toBe(false);
  other.dispose();
});
