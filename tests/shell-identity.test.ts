import {expect, test} from 'bun:test';
import {watch} from 'vue';
import {createFrame} from '../packages/core/src/framework/frame';
import {layoutChoices} from '../packages/core/src/components/framework/layoutChoices';

test('shell identity is fixed at construction and absent from runtime choices', () => {
  const options = {mode: 'web' as const, navigation: {items: []}};
  const web = createFrame({shell: options});
  const desktop = createFrame();
  try {
    Reflect.set(options, 'mode', 'desktop');
    expect(web.shell.mode.value).toBe('web');
    expect(desktop.shell.mode.value).toBe('desktop');
    expect('setMode' in web.shell).toBe(false);
    expect('canSetMode' in web.shell).toBe(false);
    expect(web.commands.isVisible('frame.shell.desktop')).toBe(false);
    expect(desktop.commands.isVisible('frame.shell.web')).toBe(false);
    expect(layoutChoices(web).some((item) => item.id === 'shell-mode')).toBe(
      false
    );
    const snapshot = desktop.exportLayout();
    desktop.restoreLayout({...snapshot, shell: {mode: 'web'}});
    expect(desktop.shell.mode.value).toBe('desktop');
  } finally {
    web.dispose();
    desktop.dispose();
  }
});

test('reset and Zen restore only the configured instance presentation', () => {
  const web = createFrame({
    shell: {
      mode: 'web',
      header: false,
      footer: true,
      navigation: {placement: 'left', collapsed: true, items: []},
    },
  });
  const desktop = createFrame();
  try {
    web.shell.setHeaderVisible(true);
    web.shell.setNavigationPlacement('right');
    web.shell.setNavigationCollapsed(false);
    web.setZenMode(true);
    web.setZenMode(false);
    expect(web.layout.statusBarVisible).toBe(true);
    web.resetLayout();
    expect(web.shell.mode.value).toBe('web');
    expect(web.shell.headerVisible.value).toBe(false);
    expect(web.shell.navigationPlacement.value).toBe('left');
    expect(web.shell.navigationCollapsed.value).toBe(true);
    expect(web.layout.statusBarVisible).toBe(true);
    expect(desktop.shell.headerVisible.value).toBe(true);
    expect(desktop.layout.statusBarVisible).toBe(true);
    web.features.disable('statusBar');
    web.resetLayout();
    expect(web.layout.statusBarVisible).toBe(false);
  } finally {
    web.dispose();
    desktop.dispose();
  }
  expect(web.shell.setHeaderVisible(true)).toBe(false);
  expect(web.shell.setNavigationPlacement('right')).toBe(false);
});

test('synchronous reset observers cannot move navigation into a hidden header', () => {
  const frame = createFrame({
    shell: {
      mode: 'web',
      header: false,
      navigation: {placement: 'left', items: []},
    },
  });
  frame.shell.setHeaderVisible(true);
  frame.shell.setNavigationPlacement('right');
  const attempts: boolean[] = [];
  const stop = watch(
    frame.shell.navigationPlacement,
    () => {
      attempts.push(frame.shell.setNavigationPlacement('header'));
    },
    {flush: 'sync'}
  );
  try {
    frame.resetLayout();
    expect(attempts).toEqual([false]);
    expect(frame.shell.navigationPlacement.value).toBe('left');
    expect(frame.shell.headerVisible.value).toBe(false);
  } finally {
    stop();
    frame.dispose();
  }
});
