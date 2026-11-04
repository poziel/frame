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

test('selector placement, sizing and shell density remain independent per Frame', () => {
  const first = createFrame(),
    second = createFrame();
  const a = registerPanel(first, 'primary', {edge: 'top', size: 'compact'}),
    b = registerPanel(second, 'primary', {edge: 'left'});
  expect(a.bar.edge.value).toBe('top');
  expect(a.bar.size.value).toBe('compact');
  expect(b.bar.edge.value).toBe('left');
  expect(b.bar.size.value).toBe('default');
  first.layout.density = 'compact';
  a.bar.setSize('default');
  expect(first.layout.density).toBe('compact');
  expect(a.bar.edge.value).toBe('top');
  a.bar.setEdge('bottom');
  expect(a.bar.size.value).toBe('default');
  expect(b.bar.edge.value).toBe('left');
  first.dispose();
  second.dispose();
});
test('hidden selector state preserves active content and resets through the layout snapshot', () => {
  const frame = createFrame();
  const {panel, bar} = registerPanel(frame, 'primary', {
    edge: 'top',
    size: 'compact',
  });
  panel.registerItem({id: 'details', label: 'Details', component});
  panel.open('details');
  frame.captureLayoutDefaults();
  bar.setVisible(false);
  expect(bar.visible.value).toBe(false);
  expect(bar.edge.value).toBe('top');
  expect(panel.selectedItemId.value).toBe('details');
  bar.setVisible(true);
  panel.close();
  bar.setEdge('bottom');
  expect(panel.visible.value).toBe(false);
  expect(bar.visible.value).toBe(true);
  bar.setSize('default');
  frame.resetLayout();
  expect(bar.edge.value).toBe('top');
  expect(bar.size.value).toBe('compact');
  frame.dispose();
  expect(bar.setEdge('left')).toBe(false);
  expect(bar.setSize('compact')).toBe(false);
});
test('moving a panel and transferring one item use distinct controls and permissions', () => {
  const frame = createFrame({layout: {user: {moveItems: true}}});
  const source = registerPanel(frame, 'primary'),
    target = registerPanel(frame, 'secondary');
  source.panel.registerItem({id: 'details', label: 'Details', component});
  source.panel.registerItem({
    id: 'fixed',
    label: 'Fixed',
    component,
    movable: false,
  });
  expect(source.panel.move('workspace', 'after').ok).toBe(true);
  expect(source.panel.items.value.some((item) => item.id === 'details')).toBe(
    true
  );
  expect(
    frame.panels.requestItemMove('details', {panelId: target.panel.id})
  ).toBe(true);
  expect(target.panel.items.value.some((item) => item.id === 'details')).toBe(
    true
  );
  expect(
    frame.panels.requestItemMove('fixed', {panelId: target.panel.id})
  ).toBe(false);
  expect(source.bar.setEdge('floating' as never)).toBe(false);
  expect(source.bar.setSize('large' as never)).toBe(false);
  frame.dispose();
});
