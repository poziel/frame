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

test('independent panel presentation is isolated, validated and resettable', () => {
  const first = createFrame(),
    second = createFrame();
  const a = registerPanel(first, 'secondary', {
      display: 'icons',
      size: 'compact',
    }),
    b = registerPanel(second, 'secondary');
  first.captureLayoutDefaults();
  expect(a.bar.display.value).toBe('icons');
  expect(a.bar.size.value).toBe('compact');
  expect(b.bar.display.value).toBe('both');
  expect(b.bar.size.value).toBe('default');
  expect(a.panel.move('workspace', 'before').ok).toBe(true);
  a.bar.setDisplay('text');
  a.bar.setSize('default');
  first.resetLayout();
  expect(a.bar.display.value).toBe('icons');
  expect(a.bar.size.value).toBe('compact');
  expect(a.bar.setDisplay('invalid' as never)).toBe(false);
  expect(a.bar.setSize('large' as never)).toBe(false);
  first.dispose();
  expect(a.bar.setDisplay('both')).toBe(false);
  expect(a.panel.move('workspace', 'before').ok).toBe(false);
  second.dispose();
});
test('content visibility repairs selection while selector preferences remain independent', () => {
  const frame = createFrame();
  const {panel, bar} = registerPanel(frame, 'secondary', {hidden: ['hidden']});
  const remove = panel.registerItem({
    id: 'first',
    label: 'First',
    component,
    props: {draft: 'keep me'},
  });
  panel.registerItem({id: 'second', label: 'Second', component});
  panel.registerItem({id: 'hidden', label: 'Hidden initially', component});
  const first = panel.items.value[0]!;
  panel.open('first');
  bar.setItemVisible('first', false);
  expect(panel.selectedItemId.value).toBe('first');
  expect(bar.getItemState('hidden')?.visible).toBe(false);
  expect(bar.setItemVisible('missing', false)).toBe(false);
  panel.setItemVisible('first', false);
  expect(panel.selectedItemId.value).toBe('second');
  expect(panel.items.value).toHaveLength(3);
  expect(panel.items.value[0]!.props?.draft).toBe('keep me');
  expect(panel.items.value[0]!.component).toBe(first.component);
  panel.setItemVisible('second', false);
  panel.setItemVisible('hidden', false);
  expect(panel.selectedItemId.value).toBe(null);
  panel.open('first');
  expect(panel.selectedItemId.value).toBe('first');
  remove();
  expect(panel.items.value.map((item) => item.id)).toEqual([
    'second',
    'hidden',
  ]);
  expect(bar.setItemVisible('first', true)).toBe(false);
  panel.open('second');
  expect(panel.selectedItemId.value).toBe('second');
  frame.dispose();
  expect(bar.items.value).toHaveLength(0);
  expect(bar.getItemState('second')).toBeUndefined();
});
test('badge overrides are independent, clear on transfer, and clean up on unregister', () => {
  const frame = createFrame(),
    other = createFrame();
  const a = registerPanel(frame, 'secondary', {hiddenBadges: ['one']}),
    b = registerPanel(other, 'secondary'),
    target = registerPanel(frame, 'bottom');
  const remove = a.panel.registerItem({
    id: 'one',
    label: 'One',
    component,
    badge: 4,
  });
  b.panel.registerItem({id: 'one', label: 'Other', component, badge: 9});
  expect(a.bar.getItemState('one')?.badge).toBe(4);
  expect(a.bar.getItemState('one')?.badgeVisible).toBe(false);
  expect(b.bar.getItemState('one')?.badgeVisible).toBe(true);
  a.bar.setBadgeVisible('one', true);
  a.bar.setBadge('one', 0);
  expect(a.bar.getItemState('one')?.badge).toBe(0);
  expect(b.bar.getItemState('one')?.badge).toBe(9);
  a.bar.setBadgeVisible('one', false);
  expect(a.bar.getItemState('one')?.visible).toBe(true);
  frame.panels.moveItem('one', {panelId: target.panel.id});
  expect(a.bar.items.value).toHaveLength(0);
  frame.panels.moveItem('one', {panelId: a.panel.id});
  expect(a.bar.getItemState('one')?.badge).toBe(4);
  expect(a.bar.getItemState('one')?.badgeVisible).toBe(true);
  a.bar.setBadge('one', 2);
  a.bar.setBadge('one', undefined);
  expect(a.bar.getItemState('one')?.badge).toBe(4);
  remove();
  a.panel.registerItem({id: 'one', label: 'Replacement', component, badge: 2});
  expect(a.bar.getItemState('one')?.badge).toBe(2);
  expect(a.bar.setBadge('unknown', 1)).toBe(false);
  expect(a.bar.setBadgeVisible('unknown', true)).toBe(false);
  frame.dispose();
  expect(a.bar.setBadge('one', 1)).toBe(false);
  other.dispose();
});
test('transferring hidden content without activation preserves destination selection', () => {
  const frame = createFrame();
  const source = registerPanel(frame, 'bottom'),
    target = registerPanel(frame, 'secondary');
  target.panel.registerItem({id: 'visible', label: 'Visible', component});
  target.panel.open('visible');
  source.panel.registerItem({
    id: 'hidden',
    label: 'Hidden',
    component,
    visible: false,
  });
  expect(
    frame.panels.moveItem('hidden', {panelId: target.panel.id, activate: false})
  ).toBe(true);
  expect(frame.panels.getItem('hidden')?.visible).toBe(false);
  expect(target.panel.selectedItemId.value).toBe('visible');
  frame.dispose();
});
