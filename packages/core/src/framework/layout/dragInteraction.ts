import {suppressDragSelection} from './dragSelection';

/** Shared document shield retained until the final active gesture ends. */
const shields = new WeakMap<Document, {element: HTMLElement; owners: number}>();

/** Prevents real controls from receiving hover, pointer or wheel interaction. */
export function acquireDragInteraction(
  document: Document,
  pointerId: number,
  cursor: string
): () => void {
  const releaseSelection = suppressDragSelection(document);
  let shield = shields.get(document);
  if (!shield) {
    const element = document.createElement('div');
    element.dataset.frameDragShield = '';
    element.setAttribute('aria-hidden', 'true');
    element.style.cssText =
      'position:fixed;inset:0;z-index:2147483647;pointer-events:auto;touch-action:none';
    const block = (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
    };
    for (const type of ['pointerdown', 'click', 'dblclick', 'contextmenu'])
      element.addEventListener(type, block);
    element.addEventListener('wheel', block, {passive: false});
    document.body.append(element);
    shield = {element, owners: 0};
    shields.set(document, shield);
  }
  shield.owners++;
  shield.element.style.cursor = cursor;
  // The pointer is already active; capture prevents hover dispatch underneath.
  try {
    shield.element.setPointerCapture(pointerId);
  } catch {
    /* Synthetic gestures may have no active pointer. */
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (shield.element.hasPointerCapture(pointerId))
      shield.element.releasePointerCapture(pointerId);
    if (--shield.owners === 0) {
      shield.element.remove();
      shields.delete(document);
    }
    releaseSelection();
  };
}

/** Looks through the shield only for synchronous drop-zone hit testing. */
export function dragElementFromPoint(
  document: Document,
  x: number,
  y: number
): Element | null {
  const shield = shields.get(document)?.element;
  if (!shield) return document.elementFromPoint(x, y);
  const value = shield.style.getPropertyValue('pointer-events');
  const priority = shield.style.getPropertyPriority('pointer-events');
  shield.style.setProperty('pointer-events', 'none', 'important');
  try {
    return document.elementFromPoint(x, y);
  } finally {
    shield.style.setProperty('pointer-events', value, priority);
  }
}
