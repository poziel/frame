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

test('all panel bars expose display and size without changing content state', () => {
  const frame = createFrame();
  const panels = [
    registerPanel(frame, 'primary', {display: 'both'}),
    registerPanel(frame, 'secondary'),
    registerPanel(frame, 'bottom', {size: 'compact'}),
  ];
  panels[2]!.panel.registerItem({id: 'terminal', label: 'Terminal', component});
  panels[2]!.panel.open('terminal');
  for (const {bar} of panels)
    for (const mode of ['icons', 'text', 'both'] as const) {
      expect(bar.setDisplay(mode)).toBe(true);
      expect(bar.display.value).toBe(mode);
    }
  expect(panels[2]!.bar.size.value).toBe('compact');
  panels[2]!.bar.setVisible(false);
  expect(panels[2]!.panel.visible.value).toBe(true);
  expect(frame.panels.allItems.value).toHaveLength(1);
  expect('registerActivityAction' in frame).toBe(false);
  frame.dispose();
});
