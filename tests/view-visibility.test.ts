import {expect, test} from 'bun:test';
import {createPanelTestFrame as createFrame} from './helpers/panelFrame';

const component = {render: () => null};
test('view visibility stays separate from registration, collapse, and instance state', () => {
  const frame = createFrame(),
    other = createFrame();
  other.panels
    .get('primary')!
    .registerItem({id: 'a', label: 'Other A', component});
  const remove = frame.panels.get('primary')!.registerItem({
    id: 'collection',
    label: 'Collection',
    children: [
      {id: 'a', label: 'A', component, collapsed: true},
      {id: 'b', label: 'B', component, visible: false},
    ],
  });
  expect(frame.panels.getItem('a')?.visible).toBe(true);
  expect(frame.panels.getItem('b')?.visible).toBe(false);
  frame.panels.getItemPanel('a')?.setItemVisible('a', false);
  expect(
    frame.panels.getItem('collection')!.children!.map((view) => view.id)
  ).toEqual(['a', 'b']);
  expect(frame.panels.getItem('a')?.collapsed).toBe(true);
  expect(other.panels.getItem('a')?.visible).toBe(true);
  frame.panels.getItemPanel('a')?.open('a');
  expect(frame.panels.getItem('a')?.visible).toBe(true);
  expect(frame.panels.getItem('a')?.collapsed).toBe(false);
  remove();
  expect(frame.panels.getItem('a')).toBeUndefined();
  expect(frame.panels.get('primary')!.setItemVisible('a', true)).toBe(false);
  frame.dispose();
  other.dispose();
});
test('moved views keep visibility and join their current collection, with ancestor reveal and disposal', () => {
  const frame = createFrame();
  frame.panels.get('primary')!.registerItem({
    id: 'first',
    label: 'First',
    children: [{id: 'child', label: 'Child', component}],
  });
  frame.panels
    .get('secondary')!
    .registerItem({id: 'second', label: 'Second', children: []});
  frame.panels.getItemPanel('child')?.setItemVisible('child', false);
  expect(
    frame.panels.moveItem('child', {
      panelId: 'secondary',
      before: undefined,
      parentId: 'second',
      activate: false,
    })
  ).toBe(true);
  expect(frame.panels.getItem('first')!.children!).toHaveLength(0);
  expect(frame.panels.getItem('second')!.children![0]!.id).toBe('child');
  expect(frame.panels.getItem('child')?.visible).toBe(false);
  frame.panels.getItemPanel('second')?.setItemVisible('second', false);
  frame.panels.getItemPanel('child')?.open('child');
  expect(frame.panels.getItem('child')?.visible).toBe(true);
  expect(frame.panels.getItem('second')?.visible).toBe(true);
  frame.dispose();
  expect(frame.panels.allItems.value).toHaveLength(0);
});
