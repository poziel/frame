import {expect, test} from 'bun:test';
import {Frame} from '../packages/core/src/framework/frame';
import {useDragFeedback} from '../packages/core/src/components/framework/useDragFeedback';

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

test('shared source feedback resolves once, projects coordinates and never resurrects an ended gesture', () => {
  let calls = 0;
  const frame = new Frame({
    layout: {
      dragPreview: (source) => {
        calls++;
        return {label: source.label};
      },
    },
  });
  const {feedback, sourceFeedback} = useDragFeedback(
    frame.placement,
    (point) => ({x: point.x / 2, y: point.y / 2})
  );
  const first = sourceFeedback({
    kind: 'workspaceTab',
    id: 'a',
    label: 'A',
    paneId: 'pane-1',
  })!;
  first({x: 20, y: 40});
  first({x: 40, y: 60});
  expect(calls).toBe(1);
  expect(feedback.value?.point).toEqual({x: 20, y: 30});
  const second = sourceFeedback({kind: 'panelItem', id: 'b', label: 'B'})!;
  second({x: 80, y: 100});
  first(undefined);
  first({x: 1, y: 1});
  expect(feedback.value?.source.id).toBe('b');
  second(undefined);
  expect(feedback.value).toBeUndefined();
  frame.dispose();
});
