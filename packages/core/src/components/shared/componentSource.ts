import {cloneVNode, h, isVNode, type Component, type VNode} from 'vue';

/** Vue content supplied as a component definition or an already configured node. */
export type ComponentContent = Component | VNode;

/** Shared input for components that accept shorthand, props, or Vue content. */
export type ComponentSource<Props extends object> =
  string | Props | ComponentContent;

/** Distinguishes Vue content from a plain component props object. */
export function isComponentContent(value: unknown): value is ComponentContent {
  return (
    typeof value === 'function' ||
    isVNode(value) ||
    (value !== null &&
      typeof value === 'object' &&
      ('setup' in value ||
        'render' in value ||
        'template' in value ||
        'extends' in value ||
        'mixins' in value ||
        '__asyncLoader' in value ||
        '__isTeleport' in value ||
        '__isSuspense' in value))
  );
}

/** Gives each consumer its own rendered instance of the supplied content. */
export function renderComponentContent(content: ComponentContent): VNode {
  return isVNode(content) ? cloneVNode(content) : h(content);
}

/** Renders shorthand and props with the supplied component, or renders existing Vue content directly. */
export function ComponentSourceRenderer<Props extends object>(
  {
  source,
  component,
  shorthand,
  defaults,
}: {
  /** String, props, or Vue content to render. */
  source: ComponentSource<Props>;
  /** Component used for shorthand and props. */
  component: Component;
  /** Prop that receives a string source. */
  shorthand: Extract<keyof Props, string>;
  /** Contextual defaults for shorthand and props. */
  defaults?: Partial<Props>;
}
): VNode {
  if (isComponentContent(source)) return renderComponentContent(source);
  const props = typeof source === 'string' ? {[shorthand]: source} : source;
  return h(component, {...defaults, ...props});
}

ComponentSourceRenderer.props = [
  'source',
  'component',
  'shorthand',
  'defaults',
];
