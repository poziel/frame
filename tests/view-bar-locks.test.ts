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

test('selector locks restrict user requests while trusted host setters remain available', () => {
  const frame = createFrame();
  const {panel, bar} = registerPanel(frame, 'locked', {
    edge: 'top',
    size: 'compact',
    display: 'icons',
    allowSizeChange: false,
    allowDisplayChange: false,
  });
  expect(bar.edge.value).toBe('top');
  expect(bar.size.value).toBe('compact');
  expect(bar.display.value).toBe('icons');
  expect(bar.requestSize('default')).toBe(false);
  expect(bar.requestDisplay('both')).toBe(false);
  expect(bar.size.value).toBe('compact');
  expect(bar.display.value).toBe('icons');
  expect(bar.setSize('default')).toBe(true);
  expect(bar.setDisplay('both')).toBe(true);
  panel.disable();
  expect(bar.requestSize('compact')).toBe(false);
  frame.dispose();
});
test('selector presentation locks are independent between panels', () => {
  const frame = createFrame();
  const locked = registerPanel(frame, 'secondary', {
    size: 'compact',
    display: 'icons',
    allowSizeChange: false,
    allowDisplayChange: false,
  });
  const free = registerPanel(frame, 'primary');
  expect(locked.bar.requestSize('default')).toBe(false);
  expect(locked.bar.requestDisplay('text')).toBe(false);
  expect(free.bar.requestSize('compact')).toBe(true);
  expect(free.bar.requestDisplay('text')).toBe(true);
  expect(locked.bar.size.value).toBe('compact');
  expect(locked.bar.display.value).toBe('icons');
  frame.dispose();
});
