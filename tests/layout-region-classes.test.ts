import {expect, test} from 'bun:test';
import {createFrame} from '../packages/core/src/framework/frame';

test('layout region classes are per-instance policies outside geometry snapshots', () => {
  const frame = createFrame({
    layout: {
      regionClass: (region) =>
        region.kind === 'workspace' ? ['app-editor', 'app-content'] : undefined,
    },
  });
  const other = createFrame();
  const workspace = {id: 'workspace', kind: 'workspace'} as const;
  try {
    const snapshot = frame.exportLayout();
    expect(frame.placement.resolveRegionClass(workspace)).toEqual([
      'app-editor',
      'app-content',
    ]);
    expect(other.placement.resolveRegionClass(workspace)).toBeUndefined();
    frame.placement.configure({regionClass: (region) => `app-${region.kind}`});
    expect(frame.placement.resolveRegionClass(workspace)).toBe('app-workspace');
    frame.restoreLayout(snapshot);
    expect(frame.placement.resolveRegionClass(workspace)).toBe('app-workspace');
    expect(frame.exportLayout()).toEqual(snapshot);
  } finally {
    frame.dispose();
    other.dispose();
  }
  expect(frame.placement.resolveRegionClass(workspace)).toBeUndefined();
});
