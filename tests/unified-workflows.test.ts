import {expect, test} from 'bun:test';
import {createFrame} from '../packages/core/src/framework/frame';

const component = {render: () => null};

test('panel commands follow ownership, feature gates and exact cleanup', async () => {
  const frame = createFrame();
  const left = frame.panels.register({
    id: 'left space',
    label: 'Tools',
  }).controller;
  const right = frame.panels.register({
    id: 'right',
    label: 'Inspector',
  }).controller;
  const remove = left.registerItem({
    id: 'outline',
    label: 'Outline',
    component,
  });
  right.registerItem({id: 'other', label: 'Outline', component});
  const command = frame.panels.getItemCommand('outline')!;
  expect(frame.commands.get(command)?.label).toBe(
    'View: Outline (Tools / outline)'
  );
  await frame.commands.execute(command);
  expect(left.visible.value).toBe(true);
  expect(left.selectedItemId.value).toBe('outline');
  frame.panels.moveItem('outline', {panelId: 'right'});
  expect(frame.commands.get(command)?.label).toBe(
    'View: Outline (Inspector / outline)'
  );
  right.disable();
  expect(frame.commands.isEnabled(command)).toBe(false);
  await frame.commands.execute(command);
  expect(right.visible.value).toBe(false);
  right.enable();
  await frame.commands.execute(command);
  expect(right.visible.value).toBe(true);
  await frame.commands.execute('frame.panels.right.close');
  expect(right.visible.value).toBe(false);
  await frame.commands.execute('frame.panels.left%20space.toggle');
  expect(left.visible.value).toBe(false);
  remove();
  expect(frame.commands.get(command)).toBeUndefined();
  frame.dispose();
});

test('history restores arbitrary panels without restoring placement or availability', () => {
  const frame = createFrame({navigation: true});
  const panel = frame.panels.register({
    id: 'custom',
    label: 'Custom',
    placement: {edge: 'right'},
  }).controller;
  panel.registerItem({id: 'one', label: 'One', component});
  panel.registerItem({id: 'two', label: 'Two', component});
  panel.open('one');
  panel.open('two');
  const geometry = frame.placement.exportSnapshot();
  frame.navigation.back();
  expect(panel.selectedItemId.value).toBe('one');
  expect(panel.visible.value).toBe(true);
  expect(frame.placement.exportSnapshot()).toEqual(geometry);
  panel.disable();
  frame.navigation.forward();
  expect(panel.visible.value).toBe(false);
  expect(panel.available.value).toBe(false);
  frame.dispose();
});

test('navigation action commands isolate bars and roll back failed surface registration', async () => {
  const frame = createFrame();
  let calls = 0;
  const removeFirst = frame.surfaces.navigationBars.register({
    id: 'a',
    label: 'First',
  });
  const first = removeFirst.controller;
  const second = frame.surfaces.navigationBars.register({
    id: 'a.items.b',
    label: 'Second',
  }).controller;
  first.registerItem({
    id: 'b.items.c',
    label: 'First action',
    type: 'action',
    run: () => {
      calls++;
    },
  });
  second.registerItem({
    id: 'c',
    label: 'Second action',
    type: 'action',
    run: () => {
      calls += 10;
    },
  });
  const firstCommand = first.getItemCommand('b.items.c')!;
  const secondCommand = second.getItemCommand('c')!;
  expect(firstCommand).not.toBe(secondCommand);
  await frame.commands.execute(firstCommand);
  await frame.commands.execute(secondCommand);
  expect(calls).toBe(11);
  removeFirst();
  expect(frame.commands.get(firstCommand)).toBeUndefined();
  expect(frame.commands.get(secondCommand)).toBeDefined();
  frame.commands.setAvailable(secondCommand, false);
  expect(second.getItemState('c')?.visible).toBe(false);
  const layout = frame.exportLayout();
  expect(
    layout.navigationBars.find((bar) => bar.id === second.ref.id)?.items[0]
      ?.visible
  ).toBe(true);
  frame.commands.setAvailable(secondCommand, true);
  expect(frame.restoreLayout(layout).ok).toBe(true);
  expect(second.getItemState('c')?.visible).toBe(true);
  expect(() =>
    frame.surfaces.navigationBars.register({
      id: 'broken',
      label: 'Broken',
      items: [
        {id: 'same', label: 'One', type: 'action', run() {}},
        {id: 'same', label: 'Two', type: 'action', run() {}},
      ],
    })
  ).toThrow();
  expect(
    frame.commands.get('frame.navigationBars.broken.items.same')
  ).toBeUndefined();
  frame.dispose();
  expect(frame.commands.get(secondCommand)).toBeUndefined();
});
