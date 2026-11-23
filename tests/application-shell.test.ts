import {expect, test} from 'bun:test';
import {
  createFrame,
  type FrameOptions,
} from '../packages/core/src/framework/frame';

const web = () => ({mode: 'web' as const, navigation: {items: []}});

test('desktop remains default while web navigation and footer are per instance', () => {
  const desktop = createFrame();
  const first = createFrame({shell: web()});
  const second = createFrame({shell: {...web(), footer: true}});
  try {
    expect(desktop.shell.mode.value).toBe('desktop');
    expect(desktop.layout.statusBarVisible).toBe(true);
    expect(first.shell.mode.value).toBe('web');
    expect(first.layout.statusBarVisible).toBe(false);
    expect(second.layout.statusBarVisible).toBe(true);
    expect(first.shell.navigation).not.toBe(second.shell.navigation);
    expect(first.surfaces.menus.items.value).toEqual([]);
  } finally {
    desktop.dispose();
    first.dispose();
    second.dispose();
  }
});

test('invalid web configuration fails before host settings start', () => {
  for (const shell of [
    {mode: 'unknown'},
    {mode: 'web'},
    {mode: 'web', navigation: {items: null}},
  ]) {
    expect(() => {
      createFrame({shell} as unknown as FrameOptions);
    }).toThrow(/shell|navigation/i);
  }
  expect(() =>
    createFrame({
      shell: {
        mode: 'web',
        navigation: {
          items: [
            {id: 'duplicate', type: 'separator'},
            {id: 'duplicate', type: 'separator'},
          ],
        },
      },
    })
  ).toThrow();
});

test('protected shell navigation is independent from placements, snapshots and menu visibility', async () => {
  const frame = createFrame({shell: web()});
  let calls = 0;
  const remove = frame.shell.navigation.register({
    id: 'run',
    type: 'action',
    label: 'Run',
    run: () => {
      calls++;
    },
  });
  try {
    expect(await frame.shell.navigation.activate('run')).toBe(true);
    const snapshot = frame.exportLayout();
    frame.layout.menuBarVisible = false;
    frame.setZenMode(true);
    expect(frame.restoreLayout(snapshot).ok).toBe(true);
    expect(frame.shell.navigation.items.value.map((item) => item.id)).toEqual([
      'run',
    ]);
    expect('ref' in frame.shell.navigation).toBe(false);
    expect(
      frame.requestPresentation(
        {kind: 'navigationBar', id: 'shell-navigation'},
        false
      )
    ).toBe(false);
    expect(frame.exportLayout()).toEqual(snapshot);
    frame.resetLayout();
    expect(frame.shell.mode.value).toBe('web');
    expect(calls).toBe(1);
    remove();
    remove();
    expect(await frame.shell.navigation.activate('run')).toBe(false);
  } finally {
    frame.dispose();
  }
  expect(frame.shell.navigation.items.value).toEqual([]);
  expect(() =>
    frame.shell.navigation.register({id: 'late', type: 'separator'})
  ).toThrow();
});

test('web shell rejects desktop menu commands and respects footer feature availability', async () => {
  const frame = createFrame({
    shell: {...web(), footer: true},
    features: {statusBar: false},
  });
  try {
    expect(frame.layout.statusBarVisible).toBe(false);
    frame.menuBar.enable();
    frame.menuBar.open();
    expect(frame.menuBar.visible.value).toBe(false);
    expect(frame.commands.isVisible('frame.layout.menuBarVisible')).toBe(false);
    expect(
      await frame.executeCommand('frame.layout.menuBarVisible')
    ).toBeUndefined();
  } finally {
    frame.dispose();
  }
});

test('invalid configuration does not initialize unrelated host services or execute menu actions', () => {
  let reads = 0;
  let calls = 0;
  const options = {
    shell: {mode: 'web'},
    get settings() {
      reads++;
      return false;
    },
  } as unknown as FrameOptions;
  expect(() => {
    createFrame(options);
  }).toThrow();
  expect(reads).toBe(0);
  const frame = createFrame({
    shell: {
      mode: 'web',
      navigation: {
        items: [
          {
            id: 'run',
            type: 'action',
            label: 'Run',
            run: () => {
              calls++;
            },
          },
        ],
      },
    },
  });
  expect(calls).toBe(0);
  frame.dispose();
});
