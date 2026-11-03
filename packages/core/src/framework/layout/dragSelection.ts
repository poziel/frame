/** Active sessions sharing the same document retain one selection lock. */
const locks = new WeakMap<Document, {count: number; release(): void}>();

/** Blocks selection and native browser drags until every session has ended. */
export function suppressDragSelection(document: Document): () => void {
  let lock = locks.get(document);
  if (!lock) {
    const style = document.createElement('style');
    style.textContent =
      '* { user-select: none !important; -webkit-user-select: none !important; }';
    document.head.append(style);
    const prevent = (event: Event) => event.preventDefault();
    document.addEventListener('selectstart', prevent, true);
    document.addEventListener('dragstart', prevent, true);
    lock = {
      count: 0,
      release() {
        style.remove();
        document.removeEventListener('selectstart', prevent, true);
        document.removeEventListener('dragstart', prevent, true);
        locks.delete(document);
      },
    };
    locks.set(document, lock);
  }
  lock.count++;
  document.getSelection()?.removeAllRanges();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--lock.count === 0) lock.release();
  };
}
