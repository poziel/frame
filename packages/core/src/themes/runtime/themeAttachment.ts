/** Exclusive DOM ownership only; selected themes remain instance-local. */
const owners = new WeakMap<HTMLElement, ThemeAttachment>();

/**
 * Associates one element with its controller's scoped theme stylesheet.
 *
 * Host inline token overrides are temporarily suspended while themed. Later
 * host writes survive cleanup, as do unrelated inline declarations.
 * Callers receive a bound, idempotent detach callback from the controller.
 */
export class ThemeAttachment {

  /** Attribute identifying theme scopes for shared CSS fallbacks. */
  private readonly scopeAttribute = 'data-frame-theme-scope';

  /** Host attribute value restored when this scope is released. */
  private readonly previousScope: string | null;

  /** Inline values and priorities captured before managed writes. */
  private readonly previous = new Map<string, [string, string]>();

  /** Generated attribute value shared by this controller's attached surfaces. */
  private readonly scopeId: string;

  /** Prevents stale cleanup from releasing a replacement attachment. */
  private detached = false;

  /** Element whose inline declarations this attachment manages. */
  private readonly element: HTMLElement;

  /** Removes this attachment from the owning controller. */
  private readonly release: () => void;

  /**
   * Claims an element without accessing browser globals during module import.
   * @throws If another attachment already owns the element.
   */
  constructor(element: HTMLElement, scopeId: string, release: () => void) {
    if (owners.has(element))
      throw new Error('Theme target is already attached');
    this.element = element;
    this.scopeId = scopeId;
    this.release = release;
    this.previousScope = element.getAttribute(this.scopeAttribute);
    owners.set(element, this);
    element.setAttribute(this.scopeAttribute, scopeId);
    this.detach = this.detach.bind(this);
  }

  /** Allows the stylesheet to override existing host token values reversibly. */
  update(declarations: ReadonlyMap<string, string>): void {
    if (this.detached) return;
    this.restore();
    for (const name of declarations.keys()) {
      const value = this.element.style.getPropertyValue(name);
      if (value !== '') {
        this.previous.set(name, [
          value,
          this.element.style.getPropertyPriority(name),
        ]);
        this.element.style.removeProperty(name);
      }
    }
  }

  /** Restores managed styles and releases exclusive ownership exactly once. */
  detach(): void {
    if (this.detached) return;
    this.detached = true;
    this.restore();
    this.release();
    owners.delete(this.element);
    if (this.element.getAttribute(this.scopeAttribute) === this.scopeId) {
      if (this.previousScope === null)
        this.element.removeAttribute(this.scopeAttribute);
      else this.element.setAttribute(this.scopeAttribute, this.previousScope);
    }
  }

  /** Restores suspended host values unless the host has supplied a new value. */
  private restore(): void {
    for (const [key, [value, priority]] of this.previous) {
      if (this.element.style.getPropertyValue(key) === '')
        this.element.style.setProperty(key, value, priority);
    }
    this.previous.clear();
  }
}
