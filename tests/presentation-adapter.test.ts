import {expect, test} from 'bun:test';
import {reactive} from 'vue';
import {createFrame} from '../packages/core/src/framework/frame';

test('panel presentation preserves identity, live labels and availability gates', () => {
  const frame = createFrame();
  const host = reactive({label: 'Tools'});
  const panel = frame.panels.register({
    id: 'tools',
    get label() {
      return host.label;
    },
  }).controller;
  panel.registerItem({
    id: 'one',
    label: 'One',
    component: {render: () => null},
  });
  const bar = panel.bars.get('main')!;
  expect(frame.panels.get('tools')).toBe(panel);
  host.label = 'Inspector';
  expect(panel.label).toBe('Inspector');
  panel.open('one');
  expect(panel.visible.value).toBe(true);
  frame.features.setAvailable(panel.featureId, false);
  expect(panel.open()).toBe(false);
  expect(bar.select('one')).toBe(false);
  expect(panel.available.value).toBe(false);
  frame.features.setAvailable(panel.featureId, true);
  expect(panel.open()).toBe(true);
  expect(panel.bars.get('main')).toBe(bar);
  frame.dispose();
});

test('selector presentation retains identity while feature availability changes', () => {
  const frame = createFrame();
  const panel = frame.panels.register({
    id: 'tools',
    label: 'Tools',
    bars: [{id: 'main', allowAddSeparator: true}],
  }).controller;
  panel.registerItem({
    id: 'one',
    label: 'One',
    component: {render: () => null},
  });
  const bar = panel.bars.get('main')!;
  frame.features.setAvailable(panel.featureId, false);
  expect(bar.requestDisplay('icons')).toBe(false);
  frame.features.setAvailable(panel.featureId, true);
  expect(bar.requestDisplay('icons')).toBe(true);
  expect(bar.display.value).toBe('icons');
  expect(bar.addSeparator()).toBeDefined();
  expect(panel.bars.get('main')).toBe(bar);
  frame.dispose();
});
