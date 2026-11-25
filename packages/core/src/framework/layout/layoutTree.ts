/** Stable registration referenced by reserved shell geometry. */
export interface LayoutSurfaceRef {

  /** Contribution category; content remains in its registry. */
  kind: 'panel' | 'dock' | 'navigationBar';

  /** Host-defined identity within the category. */
  id: string;
}

/** Reserved shell geometry, independent of Vue component registrations. */
export type LayoutNode =
  | {id: string; kind: 'workspace'}
  | {id: string; kind: 'surface'; surface: LayoutSurfaceRef}
  | {id: string; kind: 'panelBar'; panelId: string; barId: string}
  | {id: string; kind: 'split'; axis: 'x' | 'y'; children: LayoutTrack[]};

/** A rendered content allocation, excluding structural split nodes. */
export type LayoutRegion = Exclude<LayoutNode, {kind: 'split'}>;

/** Preferred allocation of one child, preserved across viewport clamping. */
export interface LayoutTrack {

  /** Allocated subtree. */
  node: LayoutNode;

  /** Positive flexible weight or nonnegative preferred pixels. */
  size: {px: number} | {weight: number};

  /** Nonnegative minimum in CSS pixels. */
  min: number;

  /** Optional maximum, at least the minimum. */
  max?: number;

  /** Default shell edge grouping, retained through snapshots and normalization. */
  edgeGroup?: 'left' | 'right' | 'top' | 'bottom';
}

/** Tests whether untrusted data has named properties. */
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Tests a serializable nonempty identity. */
function identity(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/** Tests a finite nonnegative pixel dimension. */
function dimension(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

/**
 * Validates external reserved geometry without mutating it or resolving content.
 * Unknown registrations are legal dormant references. Limits bound recursion and
 * traversal cost. Diagnostics identify paths, rather than silently repairing data.
 */
export function validateLayoutTree(value: unknown): string[] {
  const errors: string[] = [];
  const nodes = new Set<string>();
  const surfaces = new Set<string>();
  const edgeGroups = new Set<string>();
  const visited = new Set<object>();
  let count = 0;
  let workspaces = 0;
  function visit(input: unknown, path: string, depth: number): void {
    if (++count > 4096 || depth > 64) {
      errors.push(`${path}: layout traversal limit exceeded`);
      return;
    }
    if (!record(input) || visited.has(input)) {
      errors.push(`${path}: invalid or repeated node object`);
      return;
    }
    visited.add(input);
    if (!identity(input.id) || nodes.has(input.id)) {
      errors.push(`${path}: missing or duplicate node ID`);
    } else nodes.add(input.id);
    switch (input.kind) {
      case 'workspace':
        workspaces++;
        break;
      case 'surface': {
        const ref = input.surface;
        if (
          !record(ref) ||
          typeof ref.kind !== 'string' ||
          !['panel', 'dock', 'navigationBar'].includes(ref.kind) ||
          !identity(ref.id)
        ) {
          errors.push(`${path}: invalid surface reference`);
          break;
        }
        const key = JSON.stringify([ref.kind, ref.id]);
        if (surfaces.has(key))
          errors.push(`${path}: duplicate surface placement`);
        surfaces.add(key);
        break;
      }
      case 'panelBar': {
        if (!identity(input.panelId) || !identity(input.barId)) {
          errors.push(`${path}: invalid panel bar reference`);
          break;
        }
        const key = JSON.stringify(['panelBar', input.panelId, input.barId]);
        if (surfaces.has(key)) errors.push(`${path}: duplicate bar placement`);
        surfaces.add(key);
        break;
      }
      case 'split':
        if (input.axis !== 'x' && input.axis !== 'y')
          errors.push(`${path}: invalid axis`);
        if (
          !Array.isArray(input.children) ||
          input.children.length < 2 ||
          input.children.length > 4096
        ) {
          errors.push(`${path}: a split requires 2 through 4096 children`);
          break;
        }
        Array.from(input.children).forEach((child: unknown, index: number) => {
          const childPath = `${path}.children[${index}]`;
          if (!record(child)) {
            errors.push(`${childPath}: invalid track`);
            return;
          }
          const size = child.size;
          if (child.edgeGroup !== undefined) {
            if (
              typeof child.edgeGroup !== 'string' ||
              !['left', 'right', 'top', 'bottom'].includes(child.edgeGroup)
            ) {
              errors.push(`${childPath}: invalid edge group`);
            } else {
              if (edgeGroups.has(child.edgeGroup))
                errors.push(`${childPath}: duplicate edge group`);
              edgeGroups.add(child.edgeGroup);
              const expectedAxis =
                child.edgeGroup === 'left' || child.edgeGroup === 'right'
                  ? 'x'
                  : 'y';
              if (input.axis !== expectedAxis)
                errors.push(
                  `${childPath}: edge group axis does not match its edge`
                );
            }
          }
          if (
            !record(size) ||
            !(
              Object.keys(size).length === 1 &&
              (('px' in size && dimension(size.px)) ||
                ('weight' in size && dimension(size.weight) && size.weight > 0))
            )
          )
            errors.push(`${childPath}: invalid preferred size`);
          if (
            !dimension(child.min) ||
            (child.max !== undefined &&
              (!dimension(child.max) || child.max < child.min))
          ) {
            errors.push(`${childPath}: invalid size bounds`);
          }
          visit(child.node, childPath, depth + 1);
        });
        break;
      default:
        errors.push(`${path}: unknown node kind`);
    }
  }
  visit(value, 'root', 0);
  if (workspaces !== 1) errors.push('root: exactly one workspace is required');
  return errors;
}

/**
 * Removes empty splits and promotes singleton children in trusted draft trees.
 * Validate the final tree before commit. Surviving node IDs and track sizes stay
 * stable; the caller's objects are never mutated. Invalid drafts throw.
 */
export function normalizeLayoutTree(value: unknown): LayoutNode | undefined {
  const visited = new Set<object>();
  let count = 0;
  function normalize(input: unknown, depth: number): LayoutNode | undefined {
    if (!record(input) || visited.has(input) || ++count > 4096 || depth > 64) {
      throw new Error('Invalid layout draft');
    }
    visited.add(input);
    if (input.kind !== 'split') return structuredClone(input) as LayoutNode;
    if (!Array.isArray(input.children) || input.children.length > 4096)
      throw new Error('Invalid split draft');
    const children: LayoutTrack[] = [];
    for (const child of input.children) {
      if (!record(child)) throw new Error('Invalid track draft');
      const node = normalize(child.node, depth + 1);
      if (node) {
        const {node: originalNode, ...allocation} = child;
        children.push({...structuredClone(allocation), node} as LayoutTrack);
      }
    }
    if (!children.length) return undefined;
    if (children.length === 1) return children[0].node;
    return {
      id: input.id as string,
      kind: 'split',
      axis: input.axis as 'x' | 'y',
      children,
    };
  }
  return normalize(value, 0);
}
