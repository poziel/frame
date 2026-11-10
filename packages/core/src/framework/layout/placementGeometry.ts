import {
  normalizeLayoutTree,
  validateLayoutTree,
  type LayoutNode,
  type LayoutTrack,
  type LayoutSurfaceRef,
} from './layoutTree';
import type {PlacementRequest, PlacementSnapshot} from './placementTypes';

/** Stable collision-free category identity. */
export function placementKey(ref: LayoutSurfaceRef): string {
  return JSON.stringify([ref.kind, ref.id]);
}
/** Finds a stable node without resolving registrations. */
export function placementNode(
  root: LayoutNode,
  id: string
): LayoutNode | undefined {
  if (root.id === id) return root;
  if (root.kind === 'split')
    for (const child of root.children) {
      const found = placementNode(child.node, id);
      if (found) return found;
    }
  return undefined;
}
/** Lists leaves and splits in deterministic preorder. */
export function placementNodes(root: LayoutNode): LayoutNode[] {
  return [
    root,
    ...(root.kind === 'split'
      ? root.children.flatMap((child) => placementNodes(child.node))
      : []),
  ];
}
/** Removes a leaf and collapses its parent without losing surviving allocations. */
export function removePlacementNode(root: LayoutNode, id: string): LayoutNode {
  const draft = structuredClone(root);
  function remove(node: LayoutNode): void {
    if (node.kind !== 'split') return;
    node.children = node.children.filter((child) => child.node.id !== id);
    node.children.forEach((child) => remove(child.node));
  }
  if (root.id === id) throw new Error('Cannot remove the workspace root');
  remove(draft);
  const normalized = normalizeLayoutTree(draft);
  if (!normalized) throw new Error('Cannot remove workspace');
  return normalized;
}
/** Inserts a new leaf relative to a target or along a shell edge. */
export function insertPlacementNode(
  root: LayoutNode,
  leaf: LayoutNode,
  placement: PlacementRequest,
  splitId: string
): LayoutNode {
  const edge = 'edge' in placement ? placement.edge : undefined;
  const draft = structuredClone(root);
  if (edge) {
    const perpendicular = edge === 'left' || edge === 'right' ? 'y' : 'x';
    const append = (node: LayoutNode): boolean => {
      if (node.kind !== 'split') return false;
      for (const allocation of node.children) {
        if (allocation.edgeGroup === edge) {
          const next: LayoutTrack = {
            node: structuredClone(leaf),
            size: {weight: 1},
            min: 0,
          };
          if (
            allocation.node.kind === 'split' &&
            allocation.node.axis === perpendicular
          )
            allocation.node.children.push(next);
          else
            allocation.node = {
              id: splitId,
              kind: 'split',
              axis: perpendicular,
              children: [
                {node: allocation.node, size: {weight: 1}, min: 0},
                next,
              ],
            };
          return true;
        }
        if (append(allocation.node)) return true;
      }
      return false;
    };
    if (append(draft)) return draft;
  }
  const side = edge
    ? (
        {left: 'before', right: 'after', top: 'above', bottom: 'below'} as const
      )[edge]
    : placement.mode === 'reserved'
      ? placement.side
      : undefined;
  if (!side) throw new Error('Expected reserved placement');
  const target =
    placement.mode === 'reserved' && placement.target.kind === 'node'
      ? placement.target.id
      : root.id;
  if (!placementNode(root, target)) throw new Error('Unknown placement target');
  const axis = side === 'before' || side === 'after' ? 'x' : 'y';
  const first = side === 'before' || side === 'above';
  const track: LayoutTrack = {
    node: leaf,
    size: {weight: 1},
    min: 0,
    ...(edge ? {edgeGroup: edge} : {}),
  };
  function insert(node: LayoutNode): LayoutNode {
    if (node.id === target) {
      if (node.kind === 'split' && node.axis === axis) {
        node.children.splice(first ? 0 : node.children.length, 0, track);
        return node;
      }
      const original = {node, size: {weight: 1}, min: 0};
      return {
        kind: 'split',
        id: splitId,
        axis,
        children: first ? [track, original] : [original, track],
      };
    }
    if (node.kind === 'split')
      node.children.forEach((child) => {
        child.node = insert(child.node);
      });
    return node;
  }
  return insert(draft);
}
/** Validates schema and cross-mode ownership before data can be committed. */
export function validatePlacementSnapshot(input: unknown): string[] {
  if (!input || typeof input !== 'object') return ['Invalid snapshot'];
  const value = input as PlacementSnapshot;
  if (value.version !== 1) return ['Unsupported snapshot version'];
  const errors = validateLayoutTree(value.root);
  if (errors.length) return errors;
  if (![value.attachments, value.floating, value.parked].every(Array.isArray))
    return ['Missing placement collections'];
  const seen = new Set<string>();
  function surface(ref: LayoutSurfaceRef): void {
    if (
      !ref ||
      !['panel', 'dock', 'navigationBar'].includes(ref.kind) ||
      typeof ref.id !== 'string' ||
      !ref.id.trim()
    )
      throw new Error('Invalid surface reference');
    const key = placementKey(ref);
    if (seen.has(key)) throw new Error('Duplicate surface placement');
    seen.add(key);
  }
  try {
    placementNodes(value.root).forEach((node) => {
      if (node.kind === 'surface') surface(node.surface);
    });
    if (
      value.attachments.length + value.floating.length + value.parked.length >
      4096
    )
      throw new Error('Placement collection limit exceeded');
    value.attachments.forEach((item) => {
      surface(item.surface);
      const target = item.target;
      if (
        !target ||
        ![
          'panel',
          'workspace',
          'panelBar',
          'navigationBar',
          'titleBar',
          'statusBar',
        ].includes(target.kind)
      )
        throw new Error('Invalid attachment target');
      const shellBoundary =
        target.kind === 'titleBar' || target.kind === 'statusBar';
      if (shellBoundary) {
        if (
          item.edge !== (target.kind === 'titleBar' ? 'bottom' : 'top') ||
          item.placement !== 'outside'
        )
          throw new Error(
            'Shell boundaries only accept inward-facing reserved attachments'
          );
      } else if (item.surface.kind !== 'dock')
        throw new Error('Only docks may attach to content anchors');
      if (
        (target.kind === 'panel' || target.kind === 'navigationBar') &&
        (typeof target.id !== 'string' || !target.id.trim())
      )
        throw new Error('Invalid anchor identity');
      if (
        target.kind === 'panelBar' &&
        (!target.panelId?.trim() || !target.barId?.trim())
      )
        throw new Error('Invalid bar anchor');
      if (
        !['left', 'right', 'top', 'bottom'].includes(item.edge) ||
        !['inside', 'outside', 'overlay'].includes(item.placement) ||
        !Number.isFinite(item.order)
      )
        throw new Error('Invalid attachment geometry');
    });
    value.floating.forEach((item) => {
      surface(item.surface);
      const b = item.bounds;
      if (
        !b ||
        ![b.x, b.y, b.width, b.height].every(Number.isFinite) ||
        b.width <= 0 ||
        b.height <= 0
      )
        throw new Error('Invalid floating bounds');
      if (item.returnPlacement && !validReturnPlacement(item.returnPlacement))
        throw new Error('Invalid floating return placement');
    });
    value.parked.forEach(surface);
  } catch (error) {
    errors.push(error instanceof Error ? error.message : 'Invalid snapshot');
  }
  return errors;
}

/** Validates a nonrecursive saved docking destination without resolving IDs. */
function validReturnPlacement(input: unknown): boolean {
  if (!input || typeof input !== 'object') return false;
  const value = input as Record<string, unknown>;
  if (value.mode === 'parked') return true;
  if (value.mode === 'edge' || value.mode === undefined)
    return ['left', 'right', 'top', 'bottom'].includes(value.edge as string);
  if (
    value.mode !== 'reserved' ||
    !['before', 'after', 'above', 'below'].includes(value.side as string) ||
    !value.target ||
    typeof value.target !== 'object'
  )
    return false;
  const target = value.target as Record<string, unknown>;
  return (
    target.kind === 'boundary' ||
    (target.kind === 'node' &&
      typeof target.id === 'string' &&
      !!target.id.trim())
  );
}
/** Freezes every nested JSON value owned by the live layout. */
export function freezePlacement<T>(value: T): T {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freezePlacement);
    Object.freeze(value);
  }
  return value;
}
