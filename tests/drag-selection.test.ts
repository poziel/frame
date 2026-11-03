import {expect, test} from 'bun:test';
import {suppressDragSelection} from '../packages/core/src/framework/layout/dragSelection';

test('document selection lock clears selection and remains until all owners release it', () => {
  const document = new EventTarget();
  let cleared = 0,
    attached = 0,
    removed = 0;
  Object.assign(document, {
    head: {append: () => attached++},
    createElement: () => ({textContent: '', remove: () => removed++}),
    getSelection: () => ({removeAllRanges: () => cleared++}),
  });
  const first = suppressDragSelection(document as Document);
  const second = suppressDragSelection(document as Document);
  expect(cleared).toBe(2);
  expect(attached).toBe(1);
  for (const type of ['selectstart', 'dragstart']) {
    const event = new Event(type, {cancelable: true});
    document.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  }
  first();
  first();
  expect(removed).toBe(0);
  second();
  expect(removed).toBe(1);
  const event = new Event('selectstart', {cancelable: true});
  document.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(false);
});
