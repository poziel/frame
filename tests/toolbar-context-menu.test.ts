import {expect, test} from 'bun:test';
import {Toolbar} from '../packages/core/src/framework/views/toolbar';

test('toolbar context menu permission is instance scoped and retained through reset', () => {
  const disabled = new Toolbar({contextMenu: false, customize: true}, () => []);
  const defaults = new Toolbar({}, () => []);
  expect(disabled.contextMenuEnabled).toBe(false);
  expect(defaults.contextMenuEnabled).toBe(true);
  disabled.toggle('customize');
  disabled.reset();
  expect(disabled.contextMenuEnabled).toBe(false);
  expect(disabled.isVisible('customize')).toBe(true);
  disabled.dispose();
  defaults.dispose();
});
