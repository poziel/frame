import {test, expect} from 'bun:test';
import {createFrame} from '../packages/core/src/framework/frame';
import {defineTheme} from '../packages/core/src/themes/theme';
import {matchesShortcut} from '../packages/core/src/framework/shortcuts/shortcuts';

test('application and Frame contributions switch live without changing request identity', async () => {
  const frame = createFrame(),
    other = createFrame();
  let calls = 0;
  frame.registerCommand({
    id: 'app.search',
    label: 'Find document',
    shortcut: 'Ctrl+K',
    run() {
      calls++;
    },
  });
  const remove = frame.registerCommand({
    id: 'extension.settings',
    label: 'Extension settings',
    scope: 'frame',
    shortcut: 'Ctrl+Shift+Y',
    run() {
      calls++;
    },
  });
  frame.registerCommand({
    id: 'hidden',
    label: 'Hidden',
    quickInput: false,
    run() {},
  });
  frame.openQuickInput();
  const id = frame.quickInput.value!.id;
  expect(frame.quickInputItems.value.map((x) => x.id)).toEqual(['app.search']);
  frame.setQuickInputMode('frame');
  expect(frame.quickInput.value!.id).toBe(id);
  expect(
    frame.quickInputItems.value
      .filter((x) => !x.id.startsWith('frame.'))
      .map((x) => x.id)
  ).toEqual(['extension.settings']);
  frame.acceptQuickInput('app.search');
  expect(calls).toBe(0);
  frame.acceptQuickInput('extension.settings');
  expect(calls).toBe(1);
  expect(frame.quickInput.value).toBeNull();
  frame.openCommands();
  remove();
  expect(
    frame.quickInputItems.value.some((x) => x.id === 'extension.settings')
  ).toBe(false);
  expect(other.commands.get('extension.settings')).toBeUndefined();
  expect(other.commands.get('app.search')).toBeUndefined();
  frame.dispose();
  other.dispose();
});

test('explicit quick picks retain caller data and do not interpret operators', async () => {
  const frame = createFrame();
  const item = {id: 'literal', label: '> literal'};
  const pending = frame.showQuickPick([item]);
  frame.setQuickInputMode('frame');
  expect(frame.quickInput.value!.mode).toBe('pick');
  frame.acceptQuickInput(item.id);
  expect(await pending).toBe(item);
});

test('theme contributions and workspace activation commands follow their resource lifecycle', async () => {
  const frame = createFrame();
  const theme = defineTheme({
    version: 1,
    id: 'test-theme',
    name: 'Test theme',
    appearance: 'dark',
    tokens: {},
  });
  const remove = frame.theme.register(theme);
  frame.openCommands();
  expect(
    frame.quickInputItems.value.some(
      (x) => x.id === 'frame.theme.select.test-theme'
    )
  ).toBe(false);
  const themePath = ['frame.theme.change'];
  const request = frame.quickInput.value;
  const choices = () =>
    frame.quickInputItems.value.find(({id}) => id === themePath[0])!.items!;
  expect(
    frame.quickInputItems.value.some(({id}) => id === 'frame.theme.reset')
  ).toBe(false);
  expect(choices().find(({id}) => id === 'frame.theme.reset')?.selected).toBe(
    true
  );
  frame.acceptQuickInput('frame.theme.select.test-theme', themePath);
  await Promise.resolve();
  await Promise.resolve();
  expect(frame.theme.current.value!.id).toBe(theme.id);
  expect(frame.quickInput.value).toBe(request);
  expect(
    choices().find(({id}) => id === 'frame.theme.select.test-theme')?.selected
  ).toBe(true);
  frame.acceptQuickInput('frame.theme.reset', themePath);
  expect(frame.theme.current.value).toBeNull();
  remove();
  expect(
    frame.commands.value.some((x) => x.id === 'frame.theme.select.test-theme')
  ).toBe(false);
  frame.workspace.setPaneMode(frame.workspace.initialPaneId, 'tabs');
  const unregister = frame.workspace.registerTab(
    frame.workspace.initialPaneId,
    {id: 'document', title: 'Document'}
  );
  await frame.executeCommand('frame.workspace.activate.document');
  expect(frame.workspace.activeTabs.value[frame.workspace.initialPaneId]).toBe(
    'document'
  );
  unregister();
  expect(
    frame.commands.value.some(
      (x) => x.id === 'frame.workspace.activate.document'
    )
  ).toBe(false);
  frame.dispose();
  expect(frame.theme.available.value).toEqual([]);
});

test('shortcut matching requires exact modifiers and supports command on macOS', () => {
  const event = (extra: object) =>
    ({
      key: 'y',
      ctrlKey: true,
      metaKey: false,
      altKey: false,
      shiftKey: true,
      ...extra,
    }) as KeyboardEvent;
  expect(matchesShortcut(event({}), 'Ctrl+Shift+Y')).toBe(true);
  expect(
    matchesShortcut(event({ctrlKey: false, metaKey: true}), 'Ctrl+Shift+Y')
  ).toBe(true);
  expect(matchesShortcut(event({altKey: true}), 'Ctrl+Shift+Y')).toBe(false);
  expect(matchesShortcut(event({shiftKey: false}), 'Ctrl+Shift+Y')).toBe(false);
  expect(
    matchesShortcut(
      event({
        key: 'π',
        code: 'KeyP',
        ctrlKey: false,
        metaKey: true,
        altKey: true,
        shiftKey: false,
      }),
      'Ctrl+Alt+P'
    )
  ).toBe(true);
});

test('duplicate view names carry panel labels, icons and follow transferred ownership', async () => {
  const frame = createFrame();
  const component = {render: () => null},
    icon = {render: () => null};
  const primary = frame.panels.register({
    id: 'tools',
    label: 'Tools',
  }).controller;
  const secondary = frame.panels.register({
    id: 'details',
    label: 'Details',
  }).controller;
  const output = frame.panels.register({
    id: 'output',
    label: 'Output',
  }).controller;
  const remove = primary.registerItem({
    id: 'explorer',
    label: 'Explorer',
    children: [{id: 'nested-outline', label: 'Outline', component, icon}],
  });
  secondary.registerItem({
    id: 'secondary-outline',
    label: 'Outline',
    component,
    icon,
  });
  frame.openCommands();
  const first = frame.quickInputItems.value.find(
    (item) => item.id === frame.panels.getItemCommand('nested-outline')
  )!;
  const second = frame.quickInputItems.value.find(
    (item) => item.id === frame.panels.getItemCommand('secondary-outline')
  )!;
  expect(first.label).toBe('View: Outline (Tools / nested-outline)');
  expect(second.label).toBe('View: Outline (Details / secondary-outline)');
  expect(second.icon).toBe(icon);
  frame.acceptQuickInput(second.id);
  expect(secondary.selectedItemId.value).toBe('secondary-outline');
  expect(secondary.visible.value).toBe(true);
  await frame.executeCommand(first.id);
  expect(primary.selectedItemId.value).toBe('explorer');
  expect(frame.panels.getItem('explorer')?.collapsed).toBe(false);
  frame.panels.moveItem('secondary-outline', {panelId: output.id});
  frame.openCommands();
  expect(
    frame.quickInputItems.value.find((item) => item.id === second.id)!.label
  ).toBe('View: Outline (Output / secondary-outline)');
  remove();
  expect(
    frame.quickInputItems.value.find((item) => item.id === second.id)!.label
  ).toBe('View: Outline');
  frame.dispose();
});
