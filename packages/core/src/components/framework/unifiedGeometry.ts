import {allocateLayoutTracks} from '../../framework/layout/layoutAllocation';
import type {LayoutNode} from '../../framework/layout/layoutTree';

/** One rendered rectangle in shell-local CSS pixels. */
export interface UnifiedRect {

  /** Horizontal offset. */
  x: number;

  /** Vertical offset. */
  y: number;

  /** Allocated width. */
  width: number;

  /** Allocated height. */
  height: number;
}

/** Keyboard and pointer resize boundary within a split. */
export interface UnifiedSash extends UnifiedRect {

  /** Owning split. */
  nodeId: string;

  /** First adjacent track's original index. */
  index: number;

  /** Main allocation axis. */
  axis: 'x' | 'y';

  /** First adjacent track's solved size. */
  pixels: number;

  /** Adjacent allocation retained as part of the same resize boundary. */
  adjacentPixels: number;
}

/**
 * Computes live geometry without rewriting the intended placement tree.
 * @param spacing - Reserved gutter between visible tracks.
 * @param inset - Outer breathing room per axis; compact shells supply zero.
 */
export function unifiedGeometry(
  root: LayoutNode,
  width: number,
  height: number,
  visible: (node: LayoutNode) => boolean,
  spacing = 4,
  inset: number | {horizontal: number; vertical: number} = 0
): {leaves: {node: LayoutNode; rect: UnifiedRect}[]; sashes: UnifiedSash[]} {
  const leaves: {node: LayoutNode; rect: UnifiedRect}[] = [];
  const sashes: UnifiedSash[] = [];
  function shown(node: LayoutNode): boolean {
    return node.kind === 'split'
      ? node.children.some((track) => shown(track.node))
      : visible(node);
  }
  /** Content absorbs spare space before preferred navigation/bar thicknesses. */
  function content(node: LayoutNode): boolean {
    return (
      node.kind === 'workspace' ||
      (node.kind === 'surface' && node.surface.kind === 'panel') ||
      (node.kind === 'split' &&
        node.children.some((track) => shown(track.node) && content(track.node)))
    );
  }
  /** Propagates subtree constraints through both axes before allocation. */
  function minimum(node: LayoutNode): {width: number; height: number} {
    if (node.kind !== 'split') return {width: 0, height: 0};
    const tracks = node.children.filter((track) => shown(track.node));
    const bounds = tracks.map((track) => {
      const size = minimum(track.node);
      return node.axis === 'x'
        ? {
            width: Math.min(
              track.max ?? Infinity,
              Math.max(track.min, size.width)
            ),
            height: size.height,
          }
        : {
            width: size.width,
            height: Math.min(
              track.max ?? Infinity,
              Math.max(track.min, size.height)
            ),
          };
    });
    const gap = Math.max(0, tracks.length - 1) * spacing;
    return {
      width:
        node.axis === 'x'
          ? bounds.reduce((sum, size) => sum + size.width, gap)
          : Math.max(0, ...bounds.map((size) => size.width)),
      height:
        node.axis === 'y'
          ? bounds.reduce((sum, size) => sum + size.height, gap)
          : Math.max(0, ...bounds.map((size) => size.height)),
    };
  }
  function visit(node: LayoutNode, rect: UnifiedRect): void {
    if (node.kind !== 'split') {
      if (shown(node)) leaves.push({node, rect});
      return;
    }
    const tracks = node.children
      .map((track, index) => ({track, index}))
      .filter(({track}) => shown(track.node));
    const allocation = allocateLayoutTracks(
      tracks.map(({track}) => ({
        ...track,
        min: Math.min(
          track.max ?? Infinity,
          Math.max(
            track.min,
            node.axis === 'x'
              ? minimum(track.node).width
              : minimum(track.node).height
          )
        ),
      })),
      node.axis === 'x' ? rect.width : rect.height,
      spacing,
      tracks.reduce(
        (selected, {track}, index) => (content(track.node) ? index : selected),
        -1
      )
    );
    let offset = 0;
    tracks.forEach(({track, index}, position) => {
      const pixels = allocation.sizes[position]!;
      const child = {...rect};
      const bounds = minimum(track.node);
      child.width = Math.max(child.width, bounds.width);
      child.height = Math.max(child.height, bounds.height);
      if (node.axis === 'x') {
        child.x += offset;
        child.width = pixels;
      } else {
        child.y += offset;
        child.height = pixels;
      }
      visit(track.node, child);
      offset += pixels;
      if (position < tracks.length - 1) {
        // Resizing nonadjacent intended tracks would resize hidden content.
        if (tracks[position + 1]!.index === index + 1) {
          sashes.push({
            ...rect,
            x: rect.x + (node.axis === 'x' ? offset + spacing / 2 - 6 : 0),
            y: rect.y + (node.axis === 'y' ? offset + spacing / 2 - 6 : 0),
            width: node.axis === 'x' ? 12 : rect.width,
            height: node.axis === 'y' ? 12 : rect.height,
            nodeId: node.id,
            index,
            axis: node.axis,
            pixels,
            adjacentPixels: allocation.sizes[position + 1]!,
          });
        }
        offset += spacing;
      }
    });
  }
  const bounds = minimum(root);
  const horizontal = typeof inset === 'number' ? inset : inset.horizontal;
  const vertical = typeof inset === 'number' ? inset : inset.vertical;
  visit(root, {
    x: horizontal,
    y: vertical,
    width: Math.max(width - horizontal * 2, bounds.width),
    height: Math.max(height - vertical * 2, bounds.height),
  });
  return {leaves, sashes};
}

/** Applies a shell-local rectangle without rounding away solver precision. */
export function unifiedRectStyle(rect: UnifiedRect): Record<string, string> {
  return {
    left: `${rect.x}px`,
    top: `${rect.y}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
  };
}
