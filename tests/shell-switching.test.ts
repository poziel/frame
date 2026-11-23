import {expect, test} from 'bun:test';
import {watch} from 'vue';
import {
  createFrame,
  type FrameOptions,
} from '../packages/core/src/framework/frame';

const configurable = () =>
  createFrame({
    shell: {
      mode: 'desktop',
      allowRuntimeSwitching: true,
      navigation: {items: []},
    },
  });

test('active reset leaves other mode preferences and invalid stored header profiles intact', () => {
  const frame = configurable();
  try {
    frame.layout.menuBarVisible = false;
    frame.status.setBarVisible(false);
    frame.shell.setMode('web');
    frame.status.setBarVisible(true);
    frame.resetLayout();
    expect(frame.layout.statusBarVisible).toBe(false);
    frame.shell.setNavigationPlacement('left');
    frame.shell.setHeaderVisible(false);
    frame.shell.setMode('desktop');
    expect(frame.layout.menuBarVisible).toBe(false);
    expect(frame.layout.statusBarVisible).toBe(false);
    frame.shell.setNavigationPlacement('header');
    const before = frame.exportLayout();
    expect(frame.shell.setMode('web')).toBe(false);
    expect(frame.shell.mode.value).toBe('desktop');
    expect(frame.exportLayout()).toEqual(before);
  } finally {
    frame.dispose();
  }
});

test('runtime switching and its commands require immutable host opt-in', async () => {
  const locked = createFrame({
    shell: {mode: 'desktop', navigation: {items: []}},
  });
  try {
    expect(locked.shell.switchingAllowed.value).toBe(false);
    expect(locked.shell.setMode('web')).toBe(false);
    expect(locked.commands.isVisible('frame.shell.web')).toBe(false);
    await locked.executeCommand('frame.shell.web');
    expect(locked.shell.mode.value).toBe('desktop');
    const allowed = configurable();
    try {
      expect(allowed.commands.isVisible('frame.shell.web')).toBe(true);
      await allowed.executeCommand('frame.shell.web');
      expect(allowed.shell.mode.value).toBe('web');
    } finally {
      allowed.dispose();
    }
  } finally {
    locked.dispose();
  }
});

test('revisiting shells restores chrome without replacing data or navigation', () => {
  const frame = configurable();
  try {
    const workspace = frame.workspace;
    const navigation = frame.shell.navigation;
    navigation.register({
      id: 'current',
      type: 'destination',
      label: 'Current',
      href: '/current',
      active: true,
    });
    frame.layout.menuBarVisible = false;
    frame.status.setBarVisible(false);
    expect(frame.shell.setMode('web')).toBe(true);
    expect(frame.layout.statusBarVisible).toBe(false);
    frame.shell.setNavigationPlacement('left');
    frame.shell.setHeaderVisible(false);
    frame.shell.setNavigationCollapsed(true);
    frame.status.setBarVisible(true);
    expect(frame.shell.setMode('desktop')).toBe(true);
    expect(frame.layout.menuBarVisible).toBe(false);
    expect(frame.layout.statusBarVisible).toBe(false);
    expect(frame.shell.headerVisible.value).toBe(true);
    frame.shell.setMode('web');
    expect(frame.shell.headerVisible.value).toBe(false);
    expect(frame.shell.effectiveNavigationCollapsed.value).toBe(true);
    expect(frame.layout.statusBarVisible).toBe(true);
    expect(frame.workspace).toBe(workspace);
    expect(frame.shell.navigation).toBe(navigation);
    expect(navigation.getItemState('current')?.active).toBe(true);
  } finally {
    frame.dispose();
  }
});

test('invalid transitions are atomic and snapshots cannot grant switching', () => {
  const frame = createFrame({
    shell: {mode: 'desktop', allowRuntimeSwitching: true},
  });
  const locked = createFrame();
  try {
    const before = frame.exportLayout();
    expect(frame.shell.setMode('web')).toBe(false);
    expect(frame.exportLayout()).toEqual(before);
    expect(frame.shell.setMode('invalid' as 'web')).toBe(false);
    locked.restoreLayout({
      ...before,
      shell: {mode: 'web', allowRuntimeSwitching: true},
    });
    expect(locked.shell.mode.value).toBe('desktop');
    expect(locked.shell.switchingAllowed.value).toBe(false);
    expect(locked.shell.setMode('web')).toBe(false);
  } finally {
    frame.dispose();
    locked.dispose();
  }
  expect(() => {
    createFrame({
      shell: {allowRuntimeSwitching: 'yes'},
    } as unknown as FrameOptions);
  }).toThrow();
});

test('Zen restores the target shell preferences and reset uses the current shell', () => {
  const frame = configurable();
  try {
    frame.setZenMode(true);
    frame.shell.setMode('web');
    frame.setZenMode(false);
    expect(frame.layout.statusBarVisible).toBe(false);
    frame.status.setBarVisible(true);
    frame.setZenMode(true);
    frame.shell.setMode('desktop');
    frame.setZenMode(false);
    expect(frame.layout.menuBarVisible).toBe(true);
    expect(frame.layout.statusBarVisible).toBe(true);
    frame.shell.setMode('web');
    expect(frame.layout.statusBarVisible).toBe(true);
    frame.resetLayout();
    expect(frame.shell.mode.value).toBe('web');
    expect(frame.layout.statusBarVisible).toBe(false);
    expect(frame.shell.switchingAllowed.value).toBe(true);
  } finally {
    frame.dispose();
  }
});

test('switch publication rejects reentrancy, respects features and releases resources', () => {
  const frame = configurable();
  const reentrant: boolean[] = [];
  const stop = watch(
    () => frame.shell.mode.value,
    () => {
      reentrant.push(frame.shell.setMode('desktop'));
    },
    {flush: 'sync'}
  );
  try {
    expect(frame.shell.setMode('web')).toBe(true);
    expect(reentrant).toEqual([false]);
    expect(frame.shell.mode.value).toBe('web');
    expect(frame.shell.setMode('web')).toBe(true);
    frame.features.disable('statusBar');
    frame.shell.setMode('desktop');
    expect(frame.layout.statusBarVisible).toBe(false);
    frame.features.disable('shell');
    expect(frame.shell.setMode('web')).toBe(false);
  } finally {
    stop();
    frame.dispose();
  }
  expect(frame.shell.setMode('web')).toBe(false);
  expect(frame.shell.switchingAllowed.value).toBe(false);
});
