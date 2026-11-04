import {expect, test} from 'bun:test';
import {createFrame} from '../packages/core/src/framework/frame';
import type {PanelBarDefinition} from '../packages/core/src/framework/views/panelTypes';

const component = {render: () => null};
/** Registers an explicit panel with one independently configured selector. */
function registerPanel(
  frame: ReturnType<typeof createFrame>,
  id: string,
  definition: Omit<PanelBarDefinition, 'id'> = {}
) {
  const panel = frame.panels.register({
    id,
    label: id,
    placement: {edge: id === 'secondary' ? 'right' : 'left'},
    bars: [{id: 'main', ...definition}],
  }).controller;
  return {panel, bar: panel.bars.get('main')!};
}

test('both panel selectors open active content consistently at every physical edge', () => {
  const frame = createFrame();
  const first = registerPanel(frame, 'primary'),
    second = registerPanel(frame, 'secondary');
  first.panel.registerItem({id: 'p', label: 'Primary', component});
  second.panel.registerItem({id: 's', label: 'Secondary', component});
  for (const edge of ['left', 'top', 'bottom'] as const) {
    first.bar.setEdge(edge);
    second.bar.setEdge(edge);
    expect(first.bar.select('p')).toBe(true);
    expect(second.bar.select('s')).toBe(true);
    expect(first.panel.visible.value).toBe(true);
    expect(second.panel.visible.value).toBe(true);
    first.bar.select('p');
    second.bar.select('s');
    expect(first.panel.visible.value).toBe(true);
    expect(second.panel.visible.value).toBe(true);
    first.panel.close();
    second.panel.close();
    expect(first.bar.visible.value).toBe(true);
    expect(second.bar.visible.value).toBe(true);
  }
  frame.dispose();
});
test('hiding selector preferences leaves content and retained edge preferences intact', () => {
  const frame = createFrame();
  const first = registerPanel(frame, 'primary', {edge: 'top'}),
    second = registerPanel(frame, 'secondary', {edge: 'bottom'});
  for (const {panel, bar} of [first, second]) {
    panel.registerItem({id: panel.id + '-view', label: 'View', component});
    panel.open();
    bar.setVisible(false);
    expect(panel.visible.value).toBe(true);
    panel.close();
    panel.open();
    expect(bar.visible.value).toBe(false);
  }
  expect(first.bar.edge.value).toBe('top');
  expect(second.bar.edge.value).toBe('bottom');
  frame.dispose();
});
test('vertical selectors support three display modes and retain them after edge changes', () => {
  const frame = createFrame();
  for (const {bar} of [
    registerPanel(frame, 'primary'),
    registerPanel(frame, 'secondary'),
  ]) {
    bar.setEdge('left');
    for (const mode of ['icons', 'text', 'both'] as const) {
      expect(bar.setDisplay(mode)).toBe(true);
      expect(bar.display.value).toBe(mode);
    }
    bar.setEdge('top');
    expect(bar.display.value).toBe('both');
  }
  frame.dispose();
});
