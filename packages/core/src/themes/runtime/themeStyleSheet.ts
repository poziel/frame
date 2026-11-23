/** One document or shadow tree containing attached theme surfaces. */
export type ThemeStyleRoot = Document | ShadowRoot;

/** Owns a theme rule shared by one Frame's attached surfaces in a style root. */
export class ThemeStyleSheet {

  /** Style element removed when the last attachment leaves this root. */
  private readonly element: HTMLStyleElement;

  /** Generated scope identity, independent of caller-supplied theme names. */
  private readonly scopeId: string;

  /** Native CSSOM serialization keeps declaration values inside their rule. */
  private readonly declarations: CSSStyleDeclaration;

  /** Creates the rule in the same document or shadow tree as its targets. */
  constructor(root: ThemeStyleRoot, scopeId: string) {
    this.scopeId = scopeId;
    const document =
      root.nodeType === 9 ? (root as Document) : root.ownerDocument!;
    this.declarations = document.createElement('span').style;
    this.element = document.createElement('style');
    this.element.setAttribute('data-frame-theme-styles', scopeId);
    const parent = root.nodeType === 9 ? document.head : root;
    parent.appendChild(this.element);
  }

  /** Replaces the rule using validated catalog keys and theme values only. */
  update(declarations: ReadonlyMap<string, string>): void {
    this.declarations.cssText = '';
    for (const [name, value] of declarations)
      this.declarations.setProperty(name, value);
    this.element.textContent = `:where([data-frame-theme-scope="${this.scopeId}"]) { ${this.declarations.cssText} }`;
  }

  /** Removes the owned rule without changing any host stylesheet. */
  dispose(): void {
    this.element.remove();
  }
}
