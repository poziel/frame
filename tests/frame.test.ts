import {describe, expect, test} from 'bun:test';
import {createPanelTestFrame as createFrame} from './helpers/panelFrame';

const component = {render: () => null};

describe('Frame contributions', () => {
  test('isolates shells and rejects duplicate command IDs', () => {
    const first = createFrame();
    const second = createFrame();
    first.registerCommand({id: 'app.action', label: 'Action', run() {}});
    expect(second.commands.get('app.action')).toBeUndefined();
    expect(() =>
      first.registerCommand({id: 'app.action', label: 'Duplicate', run() {}})
    ).toThrow();
  });
  test('a stale disposer cannot remove a newer contribution with the same ID', () => {
    const frame = createFrame();
    const remove = frame.registerCommand({
      id: 'app.action',
      label: 'Original',
      run() {},
    });
    remove();
    frame.registerCommand({id: 'app.action', label: 'Replacement', run() {}});
    remove();
    expect(frame.commands.get('app.action')?.label).toBe('Replacement');
  });
  test('removing selected contributions leaves valid panel selections', () => {
    const frame = createFrame();
    frame.panels
      .get('primary')!
      .registerItem({id: 'one', label: 'One', component});
    const removeSide = frame.panels
      .get('primary')!
      .registerItem({id: 'two', label: 'Two', component});
    frame.panels.get('primary')!.open('two');
    removeSide();
    expect(frame.panels.get('primary')!.visible.value).toBe(true);
    expect(frame.panels.get('primary')!.selectedItemId.value).toBe('one');
    expect(frame.panels.get('primary')!.visible.value).toBe(true);
    frame.panels
      .get('bottom')!
      .registerItem({id: 'tab.one', label: 'One', component});
    const removeTab = frame.panels
      .get('bottom')!
      .registerItem({id: 'tab.two', label: 'Two', component});
    frame.panels.get('bottom')!.open('tab.two');
    removeTab();
    expect(frame.panels.get('bottom')!.selectedItemId.value).toBe('tab.one');
    expect(frame.panels.get('bottom')!.visible.value).toBe(true);
  });
  test('disabled commands do not run, and async failures reach the session log', async () => {
    const frame = createFrame();
    let calls = 0;
    frame.registerCommand({
      id: 'disabled',
      label: 'Disabled',
      enabled: () => false,
      run() {
        calls++;
      },
    });
    await frame.executeCommand('disabled');
    expect(calls).toBe(0);
    frame.registerCommand({
      id: 'failure',
      label: 'Failure',
      async run() {
        throw new Error('Test failure');
      },
    });
    await frame.executeCommand('failure');
    expect(frame.state.entries.at(-1)?.message).toContain('Test failure');
  });
  test('quick picks preserve caller data and settle when replaced or disposed', async () => {
    const frame = createFrame();
    const item = {id: 'choice', label: 'Choose', value: 42};
    const pick = frame.showQuickPick([item]);
    frame.acceptQuickInput('choice');
    expect(await pick).toBe(item);
    const cancelled = frame.showQuickPick([item]);
    frame.openCommands();
    expect(await cancelled).toBeUndefined();
    const disposed = frame.showQuickPick([item]);
    frame.dispose();
    expect(await disposed).toBeUndefined();
  });
  test('disabled and unknown quick-pick choices cannot complete a picker', async () => {
    const frame = createFrame();
    const pick = frame.showQuickPick([
      {id: 'disabled', label: 'Disabled', disabled: true},
    ]);
    frame.acceptQuickInput('disabled');
    expect(frame.quickInput.value).not.toBeNull();
    frame.acceptQuickInput('missing');
    expect(frame.quickInput.value).not.toBeNull();
    frame.closeQuickInput();
    expect(await pick).toBeUndefined();
  });
  test('commands registered while quick input is open appear without reopening', () => {
    const frame = createFrame();
    frame.openCommands();
    const remove = frame.registerCommand({
      id: 'late',
      label: 'Late action',
      scope: 'frame',
      run() {},
    });
    expect(frame.quickInputItems.value.map((item) => item.id)).toContain(
      'late'
    );
    remove();
    expect(frame.quickInputItems.value.some((item) => item.id === 'late')).toBe(
      false
    );
  });
});

test('panel contributions automatically add and remove searchable actions', async () => {
  const frame = createFrame();
  const removeSide = frame.panels
    .get('primary')!
    .registerItem({id: 'app.side', label: 'App side', component});
  const removeTab = frame.panels
    .get('bottom')!
    .registerItem({id: 'app.tab', label: 'App output', component});
  await frame.executeCommand('frame.items.open.app.side');
  expect(frame.panels.get('primary')!.selectedItemId.value).toBe('app.side');
  expect(frame.panels.get('primary')!.visible.value).toBe(true);
  await frame.executeCommand('frame.items.open.app.tab');
  expect(frame.panels.get('bottom')!.selectedItemId.value).toBe('app.tab');
  expect(frame.panels.get('bottom')!.visible.value).toBe(true);
  removeSide();
  removeTab();
  expect(frame.commands.get('frame.items.open.app.side')).toBeUndefined();
  expect(frame.commands.get('frame.items.open.app.tab')).toBeUndefined();
  expect(frame.panels.get('bottom')!.items.value).toHaveLength(0);
  expect(frame.panels.get('bottom')!.visible.value).toBe(true);
});

test('each quick-input request has a distinct identity even with the same title', () => {
  const frame = createFrame();
  frame.openCommands();
  const first = frame.quickInput.value?.id;
  frame.openCommands();
  expect(frame.quickInput.value?.id).not.toBe(first);
  frame.closeQuickInput();
});

test('views reorder, travel between regions, and retain identity and commands', async () => {
  const frame = createFrame({layout: {user: {moveItems: true, reorder: true}}});
  const remove = frame.panels
    .get('primary')!
    .registerItem({id: 'a', label: 'A', component});
  frame.panels.get('primary')!.registerItem({id: 'b', label: 'B', component});
  const original = frame.panels.get('primary')!.items.value[0];
  expect(
    frame.panels.requestItemMove('b', {
      panelId: 'primary',
      before: 'a',
      parentId: null,
    })
  ).toBe(true);
  expect(
    frame.panels.get('primary')!.items.value.map((view) => view.id)
  ).toEqual(['b', 'a']);
  expect(
    frame.panels.requestItemMove('a', {
      panelId: 'secondary',
      before: undefined,
      parentId: null,
    })
  ).toBe(true);
  expect(frame.panels.get('secondary')!.items.value[0]).toBe(original);
  expect(frame.panels.get('primary')!.selectedItemId.value).toBe('b');
  expect(frame.panels.get('secondary')!.selectedItemId.value).toBe('a');
  frame.panels.get('secondary')!.close();
  await frame.executeCommand('frame.items.open.a');
  expect(frame.panels.get('secondary')!.visible.value).toBe(true);
  remove();
  remove();
  expect(frame.panels.get('secondary')!.items.value).toHaveLength(0);
  expect(
    frame.commands.value.some((command) => command.id === 'frame.items.open.a')
  ).toBe(false);
});

test('drag policies and globally unique view IDs protect host contributions', () => {
  const frame = createFrame();
  frame.panels
    .get('primary')!
    .registerItem({id: 'locked', label: 'Locked', component, movable: false});
  frame.panels
    .get('bottom')!
    .registerItem({id: 'fixed', label: 'Fixed', component, movable: false});
  expect(
    frame.panels.requestItemMove('locked', {
      panelId: 'bottom',
      before: undefined,
      parentId: null,
    })
  ).toBe(false);
  expect(
    frame.panels.requestItemMove('fixed', {
      panelId: 'secondary',
      before: undefined,
      parentId: null,
    })
  ).toBe(false);
  expect(() =>
    frame.panels
      .get('secondary')!
      .registerItem({id: 'fixed', label: 'Duplicate', component})
  ).toThrow();
  frame.placement.configure({user: {reorder: false, moveItems: false}});
  expect(
    frame.panels.requestItemMove('locked', {
      panelId: 'primary',
      before: undefined,
      parentId: null,
    })
  ).toBe(false);
  frame.placement.configure({user: {reorder: false, moveItems: true}});
  expect(
    frame.panels.requestItemMove('locked', {
      panelId: 'primary',
      before: undefined,
      parentId: null,
    })
  ).toBe(false);
});

test('toolbar actions are isolated, opt-in, and dispose safely', () => {
  const frame = createFrame();
  const remove = frame.registerToolbarAction({
    id: 'save',
    label: 'Save',
    run() {},
  });
  expect(frame.toolbarActions[0]?.visible).toBe(false);
  frame.toolbarActions[0]!.visible = true;
  expect(() =>
    frame.registerToolbarAction({id: 'save', label: 'Save', run() {}})
  ).toThrow();
  remove();
  frame.registerToolbarAction({id: 'save', label: 'New', run() {}});
  remove();
  expect(frame.toolbarActions[0]?.label).toBe('New');
  frame.dispose();
  expect(frame.toolbarActions).toHaveLength(0);
});
