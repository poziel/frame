import {test, expect} from 'bun:test';
import {createFrame} from '../packages/core/src/framework/frame';

test('command availability and context enabled state are independent execution gates', async () => {
  const f = createFrame();
  let saved = 0,
    document = false;
  f.commands.register({
    id: 'save',
    feature: 'documents',
    label: 'Save',
    enabled: () => document,
    run: () => {
      saved++;
    },
  });
  f.openQuickInput();
  expect(f.quickInputItems.value.find((x) => x.id === 'save')?.disabled).toBe(
    true
  );
  await f.commands.execute('save');
  expect(saved).toBe(0);
  document = true;
  await f.commands.execute('save');
  expect(saved).toBe(1);
  const retained = f.commands.get('save')!;
  f.features.setAvailable('documents', false);
  expect(f.quickInputItems.value.some((x) => x.id === 'save')).toBe(false);
  await f.commands.execute('save');
  await retained.run();
  expect(saved).toBe(1);
  f.commands.setAvailable('save', false);
  f.features.setAvailable('documents', true);
  expect(f.commands.isAvailable('save')).toBe(false);
  f.commands.setAvailable('save', true);
  f.commands.disable('save');
  await f.commands.execute('save');
  expect(saved).toBe(1);
  f.commands.enable('save');
  document = false;
  await f.commands.execute('save');
  expect(saved).toBe(1);
  f.dispose();
});

test('categories default to global, are isolated, and validate prefixes', () => {
  const f = createFrame(),
    other = createFrame();
  const remove = f.commands.prefixes.register({prefix: '!', label: 'Artwork'});
  f.commands.register({id: 'art', label: 'Artwork', quickInput: '!', run() {}});
  f.commands.register({id: 'global', label: 'Global', run() {}});
  f.commands.register({
    id: 'hidden',
    label: 'Hidden',
    quickInput: false,
    run() {},
  });
  f.openQuickInput();
  expect(f.quickInputItems.value.map((x) => x.id)).toEqual(['global']);
  f.openQuickInput('!');
  expect(f.quickInputItems.value.map((x) => x.id)).toEqual(['art']);
  expect(() =>
    f.commands.prefixes.register({prefix: '>', label: 'Override'})
  ).toThrow();
  expect(() =>
    f.commands.prefixes.register({prefix: '!', label: 'Duplicate'})
  ).toThrow();
  expect(() =>
    f.commands.prefixes.register({prefix: 'ab', label: 'Invalid'})
  ).toThrow();
  expect(other.commands.prefixes.get('!')).toBeUndefined();
  remove();
  expect(f.quickInputItems.value.some((x) => x.id === 'art')).toBe(false);
  f.dispose();
  other.dispose();
});

test('unavailable panels cannot reopen through APIs, commands or layout reset', async () => {
  const f = createFrame();
  const panel = f.panels.register({id: 'details', label: 'Details'}).controller;
  panel.registerItem({
    id: 'details',
    label: 'Details',
    component: {render: () => null},
  });
  f.captureLayoutDefaults();
  panel.disable();
  expect(panel.open('details')).toBe(false);
  await f.commands.execute('frame.panels.details.toggle');
  await f.commands.execute(f.panels.getItemCommand('details')!);
  f.resetLayout();
  expect(panel.visible.value).toBe(false);
  expect(f.commands.isEnabled('frame.panels.details.toggle')).toBe(false);
  panel.enable();
  expect(panel.visible.value).toBe(false);
  panel.open('details');
  expect(panel.visible.value).toBe(true);
  f.dispose();
  panel.open();
  expect(panel.visible.value).toBe(false);
});

test('unregister cleanup cannot remove a replacement and disposed frames cannot execute', async () => {
  const f = createFrame();
  let runs = 0;
  const remove = f.commands.register({
    id: 'a',
    label: 'A',
    run() {
      runs++;
    },
  });
  const retained = f.commands.get('a')!;
  f.commands.disable('a');
  remove();
  f.commands.register({
    id: 'a',
    label: 'New A',
    run() {
      runs += 10;
    },
  });
  remove();
  await retained.run();
  expect(runs).toBe(0);
  await f.commands.execute('a');
  expect(runs).toBe(10);
  f.dispose();
  await f.commands.execute('a');
  expect(runs).toBe(10);
});

test('a retained command cannot invoke a replacement that reuses the same callback', async () => {
  const f = createFrame();
  let runs = 0;
  const run = () => {
    runs++;
  };
  const remove = f.commands.register({id: 'replace', label: 'Original', run});
  const retained = f.commands.get('replace')!;
  remove();
  f.commands.register({id: 'replace', label: 'Replacement', run});
  await retained.run();
  expect(runs).toBe(0);
  await f.commands.execute('replace');
  expect(runs).toBe(1);
  f.dispose();
});

test('menu presentation distinguishes disabled, hidden and unavailable commands', async () => {
  const f = createFrame();
  let runs = 0;
  f.commands.register({
    id: 'save',
    label: 'Save',
    enabled: false,
    run() {
      runs++;
    },
  });
  f.commands.register({
    id: 'hidden',
    label: 'Hidden',
    visible: false,
    run() {
      runs++;
    },
  });
  const menu = () =>
    f.resolveMenuItems([
      {
        id: 'file',
        label: 'File',
        children: [
          {id: 'save', label: 'Save', command: 'save'},
          {id: 'hidden', label: 'Hidden', command: 'hidden'},
        ],
      },
    ]);
  expect(menu()).toEqual([
    {
      id: 'file',
      label: 'File',
      disabled: false,
      children: [{id: 'save', label: 'Save', command: 'save', disabled: true}],
    },
  ]);
  f.commands.setAvailable('save', false);
  expect(menu()).toEqual([]);
  await f.commands.execute('hidden');
  expect(runs).toBe(1);
  f.dispose();
});

test('boolean initial states can be restored while predicate restrictions remain authoritative', async () => {
  const f = createFrame();
  let runs = 0;
  f.commands.register({
    id: 'optional',
    label: 'Optional',
    available: false,
    enabled: false,
    visible: false,
    run() {
      runs++;
    },
  });
  f.commands.setAvailable('optional', true);
  f.commands.enable('optional');
  f.commands.setVisible('optional', true);
  expect(f.commands.isVisible('optional')).toBe(true);
  await f.commands.execute('optional');
  expect(runs).toBe(1);
  f.commands.register({
    id: 'context',
    label: 'Context',
    available: () => false,
    enabled: () => false,
    run() {
      runs++;
    },
  });
  f.commands.setAvailable('context', true);
  f.commands.enable('context');
  await f.commands.execute('context');
  expect(runs).toBe(1);
  f.dispose();
});

test('item commands follow relocation and unavailable destinations reject transfers', async () => {
  const f = createFrame();
  const first = f.panels.register({id: 'tools', label: 'Tools'}).controller;
  const second = f.panels.register({
    id: 'details',
    label: 'Details',
  }).controller;
  first.registerItem({
    id: 'outline',
    label: 'Outline',
    component: {render: () => null},
  });
  const command = f.panels.getItemCommand('outline')!;
  second.disable();
  expect(f.panels.moveItem('outline', {panelId: second.id})).toBe(false);
  second.enable();
  expect(f.panels.moveItem('outline', {panelId: second.id})).toBe(true);
  second.disable();
  await f.commands.execute(command);
  expect(second.visible.value).toBe(false);
  expect(f.commands.isEnabled(command)).toBe(false);
  second.enable();
  await f.commands.execute(command);
  expect(second.visible.value).toBe(true);
  f.dispose();
});

test('availability survives history, zen and reset without granting features', () => {
  const f = createFrame({navigation: true, features: {menuBar: false}});
  const panel = f.panels.register({
    id: 'details',
    label: 'Details',
    available: false,
  }).controller;
  const navigation = f.surfaces.navigationBars.register({
    id: 'navigation',
    label: 'Navigation',
    available: false,
  }).controller;
  f.menuBar.open();
  f.setZenMode(true);
  f.setZenMode(false);
  f.resetLayout();
  expect(f.layout.menuBarVisible).toBe(false);
  expect(navigation.visible.value).toBe(false);
  expect(panel.available.value).toBe(false);
  navigation.enable();
  expect(navigation.visible.value).toBe(false);
  panel.enable();
  panel.open();
  panel.close();
  panel.disable();
  f.navigation.back();
  expect(panel.visible.value).toBe(false);
  f.dispose();
});

test('panel command restrictions and feature availability gate rendered actions', async () => {
  const f = createFrame();
  const panel = f.panels.register({id: 'tools', label: 'Tools'}).controller;
  const command = 'frame.panels.tools.open';
  f.commands.disable(command);
  await f.commands.execute(command);
  expect(panel.visible.value).toBe(false);
  f.commands.enable(command);
  await f.commands.execute(command);
  expect(panel.visible.value).toBe(true);
  panel.close();
  panel.disable();
  await f.commands.execute(command);
  expect(panel.visible.value).toBe(false);
  f.dispose();
});

test('toolbar and independent navigation actions obey command gates and clean up', async () => {
  const f = createFrame();
  let runs = 0;
  const removeToolbar = f.registerToolbarAction({
    id: 'tool',
    label: 'Tool',
    visible: true,
    run() {
      runs++;
    },
  });
  const bar = f.surfaces.navigationBars.register({
    id: 'navigation',
    label: 'Navigation',
  }).controller;
  const removeNavigation = bar.registerItem({
    id: 'navigate',
    label: 'Navigate',
    type: 'action',
    run() {
      runs++;
    },
  });
  const command = bar.getItemCommand('navigate')!;
  f.commands.disable('tool');
  f.toolbarActions[0]!.run();
  expect(runs).toBe(0);
  f.commands.enable('tool');
  f.toolbarActions[0]!.run();
  expect(runs).toBe(1);
  f.commands.setAvailable(command, false);
  await bar.activate('navigate');
  expect(runs).toBe(1);
  expect(bar.getItemState('navigate')?.visible).toBe(false);
  f.commands.setAvailable(command, true);
  bar.disable();
  await bar.activate('navigate');
  expect(runs).toBe(1);
  removeToolbar();
  removeNavigation();
  expect(f.commands.get('tool')).toBeUndefined();
  expect(f.commands.get(command)).toBeUndefined();
  f.dispose();
});
