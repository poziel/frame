import type {LayoutNode} from '../../framework/layout/layoutTree';

/** Compact dimensions of a leaf whose content is closed or unavailable. */
export interface CollapsedPanelBox {

  /** Compact horizontal extent. */
  width: number;

  /** Compact vertical extent. */
  height: number;
}

/** Projects collapsed subtrees without changing preferred sizes or identities. */
export function projectCollapsedLayout(
  root: LayoutNode,
  collapsed: (node: LayoutNode) => CollapsedPanelBox | null,
  spacing: number
): {root: LayoutNode; lockedSashes: Set<string>} {
  const lockedSashes = new Set<string>();
  function visit(node: LayoutNode): {
    node: LayoutNode;
    box: CollapsedPanelBox | null;
  } {
    if (node.kind !== 'split') return {node, box: collapsed(node)};
    const children = node.children.map((track) => visit(track.node));
    const projected: LayoutNode = {
      ...node,
      children: node.children.map((track, index) => {
        const child = children[index]!;
        if (!child.box) return {...track, node: child.node};
        const size = node.axis === 'x' ? child.box.width : child.box.height;
        if (index > 0) lockedSashes.add(`${node.id}:${index - 1}`);
        if (index < children.length - 1)
          lockedSashes.add(`${node.id}:${index}`);
        return {
          ...track,
          node: child.node,
          size: {px: size},
          min: size,
          max: size,
        };
      }),
    };
    if (children.some((child) => child.box === null))
      return {node: projected, box: null};
    const boxes = children.flatMap((child) =>
      child.box && (child.box.width > 0 || child.box.height > 0)
        ? [child.box]
        : []
    );
    const gap = Math.max(0, boxes.length - 1) * spacing;
    return {
      node: projected,
      box: {
        width:
          node.axis === 'x'
            ? boxes.reduce((sum, box) => sum + box.width, gap)
            : Math.max(0, ...boxes.map((box) => box.width)),
        height:
          node.axis === 'y'
            ? boxes.reduce((sum, box) => sum + box.height, gap)
            : Math.max(0, ...boxes.map((box) => box.height)),
      },
    };
  }
  return {root: visit(root).node, lockedSashes};
}
