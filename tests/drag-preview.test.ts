import {expect, test} from 'bun:test';
import {Frame} from '../packages/core/src/framework/frame';

test('drag feedback policy is per Frame, configurable and excluded from snapshots', () => {
  const source = {kind: 'dock', id: 'tools', label: 'Tools'} as const;
  const first = new Frame({
    layout: {
      dragPreview: (source) => ({label: `Moving ${source.label}`}),
    },
  });
  const second = new Frame();
  const snapshot = first.exportLayout();
  expect(first.placement.resolveDragPreview(source)).toEqual({
    label: 'Moving Tools',
  });
  expect(second.placement.resolveDragPreview(source)).toEqual({
    label: 'Tools',
    icon: undefined,
  });
  first.placement.configure({dragPreview: () => false});
  expect(first.placement.resolveDragPreview(source)).toBe(false);
  expect(first.exportLayout()).toEqual(snapshot);
  first.placement.configure({dragPreview: undefined});
  expect(first.placement.resolveDragPreview(source)).toMatchObject({
    label: 'Tools',
  });
  first.dispose();
  second.dispose();
});
