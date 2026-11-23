import {expect, test} from 'bun:test';
import {createFrame} from '../packages/core/src/framework/frame';

test('desktop header cannot be hidden by initial options, setters, reset or shell revisits', () => {
  expect(() => createFrame({shell: {header: false}} as never)).toThrow(
    'Desktop shells require a visible header'
  );
  expect(() =>
    createFrame({shell: {mode: 'desktop', header: false}} as never)
  ).toThrow();
  const frame = createFrame({
    shell: {
      allowRuntimeSwitching: true,
      navigation: {placement: 'left', items: []},
    },
  });
  try {
    expect(frame.shell.setHeaderVisible(false)).toBe(false);
    expect(frame.shell.headerVisible.value).toBe(true);
    frame.resetLayout();
    expect(frame.shell.headerVisible.value).toBe(true);
    frame.shell.setMode('web');
    expect(frame.shell.setHeaderVisible(false)).toBe(true);
    frame.shell.setMode('desktop');
    expect(frame.shell.headerVisible.value).toBe(true);
    expect(frame.shell.setHeaderVisible(false)).toBe(false);
    frame.shell.setMode('web');
    expect(frame.shell.headerVisible.value).toBe(false);
  } finally {
    frame.dispose();
  }
});

test('panel selector activation toggles retained content while selection remains idempotent', () => {
  const frame = createFrame();
  const panel = frame.panels.register({
    id: 'tools',
    label: 'Tools',
    bars: [
      {id: 'first', edge: 'left'},
      {id: 'second', edge: 'right'},
    ],
  }).controller;
  const component = () => null;
  panel.registerItem({id: 'one', label: 'One', component});
  panel.registerItem({id: 'two', label: 'Two', component});
  const first = panel.bars.get('first')!;
  const second = panel.bars.get('second')!;
  try {
    expect(first.activate('one')).toBe(true);
    expect(panel.visible.value).toBe(true);
    expect(first.activate('one')).toBe(true);
    expect(panel.visible.value).toBe(false);
    expect(panel.selectedItemId.value).toBe('one');
    expect(first.visible.value).toBe(true);
    expect(second.activate('one')).toBe(true);
    expect(panel.visible.value).toBe(true);
    expect(first.select('one')).toBe(true);
    expect(first.select('one')).toBe(true);
    expect(panel.visible.value).toBe(true);
    expect(second.activate('two')).toBe(true);
    expect(panel.selectedItemId.value).toBe('two');
    expect(panel.visible.value).toBe(true);
    expect(panel.toggle('two')).toBe(true);
    expect(panel.visible.value).toBe(false);
    expect(panel.toggle('missing')).toBe(false);
    expect(panel.visible.value).toBe(false);
    panel.disable();
    expect(first.activate('two')).toBe(false);
  } finally {
    frame.dispose();
  }
  expect(first.activate('one')).toBe(false);
});
