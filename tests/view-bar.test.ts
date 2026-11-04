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

test('selector hiding keeps content available while content hiding repairs selection', () => {
  const frame = createFrame();
  const {panel, bar} = registerPanel(frame, 'primary');
  panel.registerItem({id: 'one', label: 'One', component});
  panel.registerItem({id: 'two', label: 'Two', component});
  panel.open('one');
  expect(bar.setItemVisible('one', false)).toBe(true);
  expect(panel.selectedItemId.value).toBe('one');
  expect(panel.visible.value).toBe(true);
  expect(panel.items.value.map((item) => item.id)).toEqual(['one', 'two']);
  expect(bar.getItemState('one')?.visible).toBe(false);
  panel.setItemVisible('one', false);
  expect(panel.selectedItemId.value).toBe('two');
  panel.setItemVisible('two', false);
  expect(panel.selectedItemId.value).toBe(null);
  expect(panel.open('one')).toBe(true);
  expect(panel.selectedItemId.value).toBe('one');
  expect(bar.getItemState('one')?.visible).toBe(false);
  frame.dispose();
});
test('panel and navigation identities, badges, disposal and instances remain isolated', () => {
  const frame = createFrame(),
    other = createFrame();
  const a = registerPanel(frame, 'primary', {hidden: ['same']}),
    b = registerPanel(other, 'primary');
  const remove = a.panel.registerItem({
    id: 'same',
    label: 'View',
    component,
    badge: 0,
  });
  const navigation = frame.surfaces.navigationBars.register({
    id: 'nav',
    label: 'Navigation',
    items: [{id: 'same', type: 'action', label: 'Action', badge: 4, run() {}}],
  }).controller;
  b.panel.registerItem({id: 'same', label: 'Other', component});
  expect(a.bar.getItemState('same')?.visible).toBe(false);
  expect(b.bar.getItemState('same')?.visible).toBe(true);
  a.bar.setBadge('same', 7);
  expect(a.bar.getItemState('same')?.badge).toBe(7);
  expect(navigation.getItemState('same')?.badge).toBe(4);
  remove();
  a.panel.registerItem({id: 'same', label: 'Replacement', component});
  expect(a.bar.getItemState('same')?.visible).toBe(true);
  frame.dispose();
  expect(a.bar.items.value).toEqual([]);
  other.dispose();
});
test('transferring items clears source selector preferences without removing registrations', () => {
  const frame = createFrame();
  const source = registerPanel(frame, 'primary', {hidden: ['hidden']}),
    target = registerPanel(frame, 'secondary');
  source.panel.registerItem({id: 'hidden', label: 'Hidden', component});
  expect(source.panel.items.value.map((item) => item.id)).toEqual(['hidden']);
  expect(source.bar.getItemState('hidden')?.visible).toBe(false);
  source.bar.setItemVisible('hidden', true);
  source.bar.setBadgeVisible('hidden', false);
  frame.panels.moveItem('hidden', {panelId: target.panel.id});
  expect(source.bar.items.value).toEqual([]);
  frame.panels.moveItem('hidden', {panelId: source.panel.id});
  expect(source.bar.getItemState('hidden')?.visible).toBe(true);
  expect(source.bar.getItemState('hidden')?.badgeVisible).toBe(true);
  expect(source.bar.setItemVisible('missing', false)).toBe(false);
  frame.dispose();
});
