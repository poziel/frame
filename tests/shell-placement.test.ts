import {expect, test} from 'bun:test';
import {
  createFrame,
  type FrameOptions,
} from '../packages/core/src/framework/frame';

test('navigation placement protects its header and retains side collapse preferences', () => {
  const frame = createFrame({shell: {mode: 'web', navigation: {items: []}}});
  try {
    const navigation = frame.shell.navigation;
    expect(frame.shell.navigationPlacement.value).toBe('header');
    expect(frame.shell.setHeaderVisible(false)).toBe(false);
    expect(frame.shell.headerVisible.value).toBe(true);
    expect(frame.shell.setNavigationPlacement('left')).toBe(true);
    expect(frame.shell.setHeaderVisible(false)).toBe(true);
    expect(frame.shell.setNavigationCollapsed(true)).toBe(true);
    expect(frame.shell.effectiveNavigationCollapsed.value).toBe(true);
    expect(frame.shell.setNavigationPlacement('header')).toBe(false);
    expect(frame.shell.navigationPlacement.value).toBe('left');
    frame.shell.setHeaderVisible(true);
    expect(frame.shell.setNavigationPlacement('header')).toBe(true);
    expect(frame.shell.effectiveNavigationCollapsed.value).toBe(false);
    frame.shell.setNavigationPlacement('right');
    expect(frame.shell.effectiveNavigationCollapsed.value).toBe(true);
    expect(frame.shell.navigation).toBe(navigation);
    frame.status.setBarVisible(true);
    expect(frame.layout.statusBarVisible).toBe(true);
    expect(frame.shell.navigationPlacement.value).toBe('right');
  } finally {
    frame.dispose();
  }
  expect(frame.shell.setNavigationPlacement('left')).toBe(false);
  expect(frame.shell.setHeaderVisible(false)).toBe(false);
});

test('side navigation and optional regions are isolated from content snapshots', () => {
  const first = createFrame({
    shell: {
      mode: 'web',
      header: false,
      footer: true,
      navigation: {placement: 'left', collapsed: true, items: []},
    },
  });
  const second = createFrame({
    shell: {mode: 'web', navigation: {placement: 'right', items: []}},
  });
  try {
    expect(first.shell.headerVisible.value).toBe(false);
    expect(first.layout.statusBarVisible).toBe(true);
    expect(second.shell.headerVisible.value).toBe(true);
    expect(second.shell.effectiveNavigationCollapsed.value).toBe(false);
    const saved = first.exportLayout();
    first.shell.setNavigationPlacement('right');
    first.restoreLayout(saved);
    expect(first.shell.navigationPlacement.value).toBe('right');
    expect(first.shell.headerVisible.value).toBe(false);
    expect(second.shell.navigationPlacement.value).toBe('right');
  } finally {
    first.dispose();
    second.dispose();
  }
});

test('invalid shell placement or header policy fails before allocation', () => {
  for (const shell of [
    {mode: 'web', header: false, navigation: {items: []}},
    {mode: 'web', navigation: {placement: 'bottom', items: []}},
    {mode: 'web', navigation: {collapsed: 'yes', items: []}},
    {mode: 'web', navigation: {display: 'unknown', items: []}},
  ])
    expect(() => {
      createFrame({shell} as unknown as FrameOptions);
    }).toThrow();
});

test('header display is guarded and retained independently of side collapse and content snapshots', () => {
  const frame = createFrame({
    shell: {
      mode: 'web',
      allowRuntimeSwitching: true,
      navigation: {items: [], display: 'icons'},
    },
  });
  const other = createFrame({shell: {mode: 'web', navigation: {items: []}}});
  try {
    expect(frame.shell.navigationDisplay.value).toBe('icons');
    expect(frame.shell.effectiveNavigationDisplay.value).toBe('icons');
    expect(frame.shell.setNavigationDisplay('text')).toBe(true);
    expect(frame.shell.setNavigationDisplay('invalid' as 'icons')).toBe(false);
    expect(frame.shell.navigationDisplay.value).toBe('text');
    frame.shell.setNavigationPlacement('left');
    expect(frame.shell.effectiveNavigationDisplay.value).toBe('both');
    frame.shell.setNavigationCollapsed(true);
    expect(frame.shell.effectiveNavigationDisplay.value).toBe('icons');
    const snapshot = frame.exportLayout();
    frame.shell.setNavigationDisplay('both');
    frame.restoreLayout(snapshot);
    expect(frame.shell.navigationDisplay.value).toBe('both');
    frame.shell.setNavigationDisplay('text');
    frame.shell.setMode('desktop');
    frame.resetLayout();
    frame.shell.setMode('web');
    frame.shell.setNavigationPlacement('header');
    expect(frame.shell.effectiveNavigationDisplay.value).toBe('text');
    expect(other.shell.navigationDisplay.value).toBe('both');
    frame.resetLayout();
    expect(frame.shell.navigationDisplay.value).toBe('icons');
    expect(frame.shell.effectiveNavigationDisplay.value).toBe('icons');
  } finally {
    frame.dispose();
    other.dispose();
  }
  expect(frame.shell.setNavigationDisplay('text')).toBe(false);
});
test('web side submenu preferences survive collapse and reset to host defaults', () => {
  const frame = createFrame({
    shell: {
      mode: 'web',
      navigation: {items: [], placement: 'left', submenu: 'inline'},
    },
  });
  const shell = frame.shell;
  expect(shell.allowSubmenuCustomization).toBe(false);
  expect(shell.effectiveNavigationSubmenu.value).toBe('inline');
  shell.setNavigationCollapsed(true);
  expect(shell.effectiveNavigationSubmenu.value).toBe('popup');
  expect(shell.navigationSubmenu.value).toBe('inline');
  shell.setNavigationCollapsed(false);
  expect(shell.setNavigationSubmenuTrigger('hover')).toBe(true);
  shell.setNavigationPlacement('header');
  expect(shell.effectiveNavigationSubmenu.value).toBe('popup');
  shell.setNavigationPlacement('right');
  expect(shell.effectiveNavigationSubmenu.value).toBe('inline');
  frame.resetLayout();
  expect(shell.navigationSubmenuTrigger.value).toBe('click');
  frame.dispose();
  expect(shell.setNavigationSubmenu('popup')).toBe(false);
});
