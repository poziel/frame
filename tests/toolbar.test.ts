import {expect, test} from 'bun:test';
import {createFrame} from '../packages/core/src/framework/frame';

test('toolbar configuration and changes are isolated on the Frame instance', () => {
  const first = createFrame({toolbar: {customize: true, commandCenter: false}}),
    second = createFrame();
  expect(first.toolbar.isVisible('customize')).toBe(true);
  expect(first.toolbar.isVisible('commandCenter')).toBe(false);
  expect(second.toolbar.isVisible('customize')).toBe(true);
  first.toolbar.toggle('layoutControls');
  expect(first.toolbar.isVisible('layoutControls')).toBe(false);
  expect(second.toolbar.isVisible('layoutControls')).toBe(true);
  first.resetLayout();
  expect(first.toolbar.isVisible('customize')).toBe(true);
  expect(first.toolbar.isVisible('layoutControls')).toBe(true);
  first.dispose();
  second.dispose();
});

test('custom toolbar actions use their existing registration and cannot collide with built-in control keys', () => {
  const frame = createFrame();
  let calls = 0;
  const remove = frame.registerToolbarAction({
    id: 'primary',
    label: 'Custom primary',
    run() {
      calls++;
    },
  });
  expect(frame.toolbar.setActionVisible('primary', true)).toBe(true);
  expect(frame.toolbarActions[0]!.visible).toBe(true);
  expect(frame.toolbar.isVisible('customize')).toBe(true);
  frame.toolbarActions[0]!.run();
  expect(calls).toBe(1);
  remove();
  expect(frame.toolbar.setActionVisible('primary', true)).toBe(false);
  const unregister = frame.registerToolbarAction({
    id: 'later',
    label: 'Later',
    run() {},
  });
  frame.dispose();
  expect(frame.toolbar.setVisible('customize', true)).toBe(false);
  expect(frame.toolbar.setActionVisible('later', true)).toBe(false);
  expect(frame.toolbarActions.length).toBe(0);
  unregister();
});

test('hosts can hide customization and still open it by command', async () => {
  const frame = createFrame({
    toolbar: {customize: false},
  });
  const other = createFrame();
  expect(frame.toolbar.isVisible('customize')).toBe(false);
  expect(frame.toolbar.isVisible('customize')).toBe(false);

  expect(frame.toolbar.isVisible('layoutControls')).toBe(true);
  expect(frame.commands.isEnabled('frame.layout.customize')).toBe(true);
  expect(other.toolbar.isVisible('customize')).toBe(true);
  frame.toolbar.setVisible('layoutControls', false);
  frame.resetLayout();
  expect(frame.toolbar.isVisible('customize')).toBe(false);
  expect(frame.toolbar.isVisible('customize')).toBe(false);
  expect(frame.toolbar.isVisible('layoutControls')).toBe(true);
  frame.dispose();
  other.dispose();
});
