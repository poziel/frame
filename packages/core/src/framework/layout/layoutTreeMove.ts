import {normalizeLayoutTree, validateLayoutTree} from './layoutTree';
import type {LayoutNode, LayoutTrack} from './layoutTree';

/** Side of a reserved target used for an explicit split operation. */
export type LayoutSplitSide = 'before' | 'after' | 'above' | 'below';

/** Finds a node without depending on registration or component state. */
function findNode(node: LayoutNode, id: string): LayoutNode | undefined {
  if (node.id === id) return node;
  if (node.kind === 'split') {
    for (const child of node.children) {
      const found = findNode(child.node, id);
      if (found) return found;
    }
  }
  return undefined;
}

/**
 * Builds a validated reserved-tree relocation without changing the source tree.
 * This low-level draft helper does not grant permissions or move registrations.
 * The transaction owner must gather linked bars and validate availability before
 * using its result. New split identity is supplied by that owner, not generated
 * from a position or label. Workspace relocation is forbidden.
 */
export function moveLayoutNode(
  root: LayoutNode,
  sourceId: string,
  targetId: string,
  side: LayoutSplitSide,
  splitId: string
): LayoutNode {
  const errors = validateLayoutTree(root);
  if (errors.length) throw new Error(errors.join('; '));
  const source = findNode(root, sourceId);
  const target = findNode(root, targetId);
  if (
    !source ||
    !target ||
    source.kind === 'workspace' ||
    findNode(source, targetId) ||
    !splitId.trim() ||
    findNode(root, splitId) ||
    !['before', 'after', 'above', 'below'].includes(side)
  ) {
    throw new Error('Invalid layout relocation');
  }
  const axis = side === 'before' || side === 'after' ? 'x' : 'y';
  const first = side === 'before' || side === 'above';
  const draft = structuredClone(root);
  let allocation: LayoutTrack | undefined;
  function detach(node: LayoutNode): void {
    if (node.kind !== 'split') return;
    const index = node.children.findIndex(
      (child) => child.node.id === sourceId
    );
    if (index >= 0) allocation = node.children.splice(index, 1)[0];
    else node.children.forEach((child) => detach(child.node));
  }
  detach(draft);
  if (!allocation) throw new Error('Cannot move the root');
  const detached = normalizeLayoutTree(draft);
  if (!detached) throw new Error('Cannot remove workspace');
  if (!findNode(detached, targetId))
    throw new Error('Target collapsed during relocation');
  const movedTrack = allocation;
  // Explicit relative placement leaves default-edge membership. Keeping the
  // marker would make future edge registrations join the relocated surface.
  delete movedTrack.edgeGroup;
  // Target allocation stays on its parent axis. Wrapping introduces a flexible
  // allocation on the new axis; surface cross-axis minima belong to the solver.
  function insert(node: LayoutNode): LayoutNode {
    if (node.kind === 'split') {
      const index = node.children.findIndex(
        (child) => child.node.id === targetId
      );
      if (index >= 0 && node.axis === axis) {
        node.children.splice(index + (first ? 0 : 1), 0, movedTrack);
        return node;
      }
    }
    if (node.id === targetId) {
      const targetTrack: LayoutTrack = {node, size: {weight: 1}, min: 0};
      return {
        id: splitId,
        kind: 'split',
        axis,
        children: first ? [movedTrack, targetTrack] : [targetTrack, movedTrack],
      };
    }
    if (node.kind === 'split') {
      node.children = node.children.map((child) => ({
        ...child,
        node: insert(child.node),
      }));
    }
    return node;
  }
  const result = insert(detached);
  const resultErrors = validateLayoutTree(result);
  if (resultErrors.length) throw new Error(resultErrors.join('; '));
  return result;
}
