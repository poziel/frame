import {test, expect} from 'bun:test';
import {createPanelTestFrame} from './helpers/panelFrame';

test('fixed content preserves components, props and padding across all panel edges', () => {
  const frame = createPanelTestFrame(),
    top = {render: () => null},
    bottom = {render: () => null},
    middle = {render: () => null};
  const remove = frame.panels.get('primary')!.registerItem({
    id: 'slots',
    label: 'Slots',
    component: middle,
    padding: false,
    fixed: {
      top: {component: top, props: {label: 'Search'}, padding: false},
      bottom: {component: bottom},
      left: {component: top},
      right: {component: bottom},
    },
  });
  for (const panelId of ['primary', 'secondary', 'bottom']) {
    frame.panels.moveItem('slots', {panelId});
    const view = frame.panels.getItem('slots')!;
    expect(view.component).toBe(middle);
    expect(view.fixed?.top?.component).toBe(top);
    expect(view.fixed?.top?.props).toEqual({label: 'Search'});
    expect(view.fixed?.top?.padding).toBe(false);
    expect(view.fixed?.bottom?.component).toBe(bottom);
    expect(view.fixed?.bottom?.padding).toBeUndefined();
    expect(view.fixed?.left?.component).toBe(top);
    expect(view.fixed?.right?.component).toBe(bottom);
    expect(view.padding).toBe(false);
  }
  remove();
  expect(frame.panels.getItem('slots')).toBeUndefined();
  frame.dispose();
});
