import {expect, test} from 'bun:test';
import {Frame} from '../packages/core/src/framework/frame';

const component = {render: () => null};
test('fixed content metadata validates atomically and maximization cannot capture parked panels', () => {
  const frame = new Frame();
  const panel = frame.panels.register({id: 'p', label: 'P'}).controller;
  expect(() =>
    panel.registerItem({
      id: 'bad',
      label: 'Bad',
      component,
      fixed: {diagonal: {component}},
    } as never)
  ).toThrow();
  expect(frame.panels.allItems.value).toHaveLength(0);
  panel.registerItem({
    id: 'p.main',
    label: 'Main',
    component,
    maximizable: true,
  });
  panel.open();
  expect(panel.maximize()).toBe(false);
  frame.placement.place({kind: 'panel', id: 'p'}, {edge: 'right'});
  expect(panel.maximize()).toBe(true);
  frame.placement.place({kind: 'panel', id: 'p'}, {mode: 'parked'});
  expect(frame.panels.maximizedPanelId.value).toBeNull();
  frame.dispose();
});

test('maximization is per Frame and successful snapshot restoration exits the transient projection', () => {
  const first = new Frame(),
    second = new Frame();
  for (const frame of [first, second]) {
    const panel = frame.panels.register({
      id: 'p',
      label: 'P',
      placement: {edge: 'left'},
    }).controller;
    panel.registerItem({
      id: 'content',
      label: 'Content',
      component,
      maximizable: true,
    });
    panel.open();
    panel.maximize();
  }
  first.dispose();
  expect(second.panels.maximizedPanelId.value).toBe('p');
  const snapshot = second.exportLayout();
  expect(second.restoreLayout(snapshot).ok).toBe(true);
  expect(second.panels.maximizedPanelId.value).toBeNull();
  second.dispose();
});
test('bar presentation locks restrict requests independently, never trusted setters', () => {
  const frame = new Frame();
  const panel = frame.panels.register({
    id: 'panel',
    label: 'Panel',
    bars: [{id: 'main', allowSizeChange: false, allowDisplayChange: true}],
  }).controller;
  const bar = panel.bars.get('main')!;
  expect(bar.requestSize('compact')).toBe(false);
  expect(bar.requestDisplay('text')).toBe(true);
  expect(bar.setSize('compact')).toBe(true);
  const saved = frame.exportLayout();
  frame.restoreLayout(saved);
  expect(bar.allowSizeChange).toBe(false);
  bar.setAvailable(false);
  expect(bar.requestDisplay('icons')).toBe(false);
  expect(bar.setDisplay('icons')).toBe(true);
  bar.setAvailable(true);
  panel.disable();
  expect(bar.requestDisplay('text')).toBe(false);
  frame.dispose();
  expect(bar.requestDisplay('icons')).toBe(false);
});
test('maximization follows selected item capability and repairs lifecycle without rewriting geometry', () => {
  const frame = new Frame();
  const panel = frame.panels.register({
    id: 'panel',
    label: 'Panel',
    placement: {edge: 'right'},
  }).controller;
  const remove = panel.registerItem({
    id: 'a',
    label: 'A',
    component,
    maximizable: true,
  });
  panel.registerItem({id: 'b', label: 'B', component});
  panel.open('a');
  const before = frame.placement.exportSnapshot();
  expect(panel.maximize()).toBe(true);
  expect(frame.panels.maximizedPanelId.value).toBe('panel');
  expect(panel.maximized.value).toBe(true);
  expect(frame.placement.exportSnapshot()).toEqual(before);
  panel.open('b');
  expect(panel.maximized.value).toBe(false);
  panel.open('a');
  panel.maximize();
  panel.close();
  expect(panel.maximized.value).toBe(false);
  panel.open('a');
  panel.maximize();
  panel.setItemAvailable('a', false);
  expect(panel.maximized.value).toBe(false);
  panel.setItemAvailable('a', true);
  panel.open('a');
  panel.maximize();
  remove();
  expect(frame.panels.maximizedPanelId.value).toBeNull();
  frame.dispose();
});
