import {expect, test} from 'bun:test';
import {
  acquireDragInteraction,
  dragElementFromPoint,
} from '../packages/core/src/framework/layout/dragInteraction';

test('document drag shields retain concurrent owners and isolate hit tests without leaking state', () => {
  const children = new Set<unknown>();
  const captured = new Set<number>();
  const target = {id: 'drop-target'};
  let fail = false;
  let shield: ReturnType<typeof element>;
  function element() {
    const style = new Map<string, string>();
    return {
      dataset: {} as Record<string, string>,
      textContent: '',
      style: {
        cssText: '',
        cursor: '',
        getPropertyValue: (key: string) => style.get(key) ?? 'auto',
        getPropertyPriority: () => '',
        setProperty: (key: string, value: string) => style.set(key, value),
      },
      setAttribute() {},
      addEventListener() {},
      setPointerCapture: (id: number) => captured.add(id),
      hasPointerCapture: (id: number) => captured.has(id),
      releasePointerCapture: (id: number) => captured.delete(id),
      remove() {
        children.delete(this);
      },
    };
  }
  const document = Object.assign(new EventTarget(), {
    head: {append: (node: unknown) => children.add(node)},
    body: {append: (node: unknown) => children.add(node)},
    createElement: (tag: string) => {
      const node = element();
      if (tag === 'div') shield = node;
      return node;
    },
    getSelection: () => null,
    elementFromPoint: () => {
      if (fail) throw new Error('hit test failed');
      return shield.style.getPropertyValue('pointer-events') === 'none'
        ? target
        : shield;
    },
  }) as unknown as Document;
  const first = acquireDragInteraction(document, 1, 'grabbing');
  const second = acquireDragInteraction(document, 2, 'col-resize');
  expect(children.size).toBe(2);
  expect(captured.size).toBe(2);
  expect(dragElementFromPoint(document, 10, 20)).toBe(target);
  fail = true;
  expect(() => dragElementFromPoint(document, 10, 20)).toThrow(
    'hit test failed'
  );
  expect(shield!.style.getPropertyValue('pointer-events')).toBe('auto');
  first();
  first();
  expect(children.size).toBe(2);
  expect(captured.has(2)).toBe(true);
  second();
  expect(children.size).toBe(0);
  expect(captured.size).toBe(0);
});
