import {expect, test} from 'bun:test';
import {insertionBefore} from '../packages/core/src/framework/layout/dropInsertion';
import {
  barGapAt,
  barGapMarker,
} from '../packages/core/src/framework/layout/barInsertion';
import {PointerDrag} from '../packages/core/src/framework/layout/pointerDrag';

test('drop insertion chooses either side of sibling items', () => {
  expect(insertionBefore(['a', 'b', 'c'], 'b', false)).toBe('b');
  expect(insertionBefore(['a', 'b', 'c'], 'b', true)).toBe('c');
  expect(insertionBefore(['a', 'b', 'c'], 'c', true)).toBeUndefined();
  expect(insertionBefore(['a'], 'missing', false)).toBeUndefined();
});

test('pointer sessions preview measured insertion gaps and cancel without committing', () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const bus = new EventTarget();
  Object.defineProperty(globalThis, 'window', {configurable: true, value: bus});
  const box = {left: 10, top: 80, width: 32, height: 34};
  const root = {
    querySelectorAll: () => [
      {dataset: {barDropBefore: 'target'}, getBoundingClientRect: () => box},
    ],
  } as unknown as HTMLElement;
  let preview: ReturnType<typeof barGapMarker> | undefined;
  const drops: string[] = [];
  let candidate: string | undefined;
  const begin = () =>
    new PointerDrag(
      {button: 0, pointerId: 1, clientX: 10, clientY: 50} as PointerEvent,
      {
        move: (point) => {
          const gap = barGapAt(root, 'y', point.y)!;
          preview = barGapMarker(gap, 'y');
          candidate = gap.before;
        },
        drop: () => {
          if (candidate) drops.push(candidate);
        },
        end: () => {
          preview = undefined;
        },
      }
    );
  const pointer = (type: string) => {
    const event = new Event(type, {cancelable: true});
    Object.assign(event, {pointerId: 1, clientX: 25, clientY: 100});
    bus.dispatchEvent(event);
  };
  try {
    const session = begin();
    pointer('pointermove');
    expect(preview).toEqual({
      kind: 'insert',
      left: 10,
      top: 96,
      width: 32,
      height: 2,
    });
    expect(candidate).toBe('target');
    session.cancel();
    expect(preview).toBeUndefined();
    pointer('pointerup');
    expect(drops).toEqual([]);
    begin();
    pointer('pointermove');
    pointer('pointerup');
    expect(drops).toEqual(['target']);
    expect(preview).toBeUndefined();
  } finally {
    bus.dispatchEvent(new Event('blur'));
    if (previous) Object.defineProperty(globalThis, 'window', previous);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});
