import type {PanelBarState} from './panelBar';

/** Plain requested presentation for one stable panel identity. */
export interface PanelState {

  /** Host panel identity, including dormant registrations. */
  id: string;

  /** Requested content visibility. */
  visible: boolean;

  /** Selected root identity, retained while its registration is absent. */
  selectedItemId: string | null;

  /** Ordered root membership. */
  items: string[];

  /** Preferences for local selector identities. */
  bars: PanelBarState[];
}

/** Stable membership and presentation for a leaf or group registration. */
export interface PanelItemState {

  /** Global item identity. */
  id: string;

  /** Assigned panel, or explicit parking. */
  panelId: string | null;

  /** Parent group, or root membership. */
  parentId: string | null;

  /** Ordered children; components have no children. */
  children: string[];

  /** Requested content visibility. */
  visible: boolean;

  /** Retained group expansion preference. */
  collapsed: boolean;
}

/** Versioned plain presentation; host grants and components are excluded. */
export interface PanelPresentationSnapshot {

  /** Current schema version. */
  version: 1;

  /** Panel preferences and root order. */
  panels: PanelState[];

  /** Panel item hierarchy, membership and requested presentation. */
  items: PanelItemState[];
}

/** Narrows untrusted plain structured objects. */
function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Checks a stable nonempty identity. */
function id(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/** Rejects non-schema fields rather than cloning callbacks or host policy. */
function fields(value: Record<string, unknown>, names: string[]): boolean {
  return Object.keys(value).every((key) => names.includes(key));
}

/** Checks a bounded unique identity sequence, rejecting sparse arrays. */
function ids(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= 4096 &&
    Array.from(value).every(id) &&
    new Set(value).size === value.length
  );
}

/** Validates complete membership atomically before any live state is changed. */
export function validatePanelSnapshot(value: unknown): string[] {
  const errors: string[] = [];
  if (
    !record(value) ||
    !fields(value, ['version', 'panels', 'items']) ||
    value.version !== 1 ||
    !Array.isArray(value.panels) ||
    !Array.isArray(value.items) ||
    value.panels.length > 4096 ||
    value.items.length > 4096
  )
    return ['Invalid panel presentation snapshot'];
  const panels = new Map<string, Record<string, unknown>>(),
    items = new Map<string, Record<string, unknown>>();
  for (const panel of Array.from(value.panels)) {
    if (
      !record(panel) ||
      !fields(panel, ['id', 'visible', 'selectedItemId', 'items', 'bars']) ||
      !id(panel.id) ||
      panels.has(panel.id) ||
      typeof panel.visible !== 'boolean' ||
      !(panel.selectedItemId === null || id(panel.selectedItemId)) ||
      !ids(panel.items) ||
      !Array.isArray(panel.bars) ||
      panel.bars.length > 4096
    ) {
      errors.push('Invalid or duplicate panel state');
      continue;
    }
    panels.set(panel.id, panel);
    const bars = new Set<string>();
    for (const bar of Array.from(panel.bars)) {
      if (
        !record(bar) ||
        !fields(bar, [
          'id',
          'visible',
          'edge',
          'display',
          'size',
          'hidden',
          'hiddenBadges',
          'badges',
          'separators',
        ]) ||
        !id(bar.id) ||
        bars.has(bar.id) ||
        typeof bar.visible !== 'boolean' ||
        typeof bar.edge !== 'string' ||
        !['left', 'right', 'top', 'bottom'].includes(bar.edge) ||
        typeof bar.display !== 'string' ||
        !['icons', 'text', 'both'].includes(bar.display) ||
        typeof bar.size !== 'string' ||
        !['default', 'compact'].includes(bar.size) ||
        !ids(bar.hidden) ||
        !ids(bar.hiddenBadges) ||
        !Array.isArray(bar.badges) ||
        !Array.isArray(bar.separators) ||
        bar.badges.length > 4096 ||
        bar.separators.length > 4096
      ) {
        errors.push('Invalid selector state');
        continue;
      }
      bars.add(bar.id);
      const badges = new Set<string>(),
        separators = new Set<string>();
      for (const badge of Array.from(bar.badges)) {
        if (
          !Array.isArray(badge) ||
          badge.length !== 2 ||
          !id(badge[0]) ||
          badges.has(badge[0]) ||
          !(
            typeof badge[1] === 'string' ||
            (typeof badge[1] === 'number' && Number.isFinite(badge[1]))
          )
        )
          errors.push('Invalid badge state');
        else badges.add(badge[0]);
      }
      for (const separator of Array.from(bar.separators)) {
        if (
          !record(separator) ||
          !fields(separator, ['id', 'before']) ||
          !id(separator.id) ||
          separators.has(separator.id) ||
          (separator.before !== undefined && !id(separator.before)) ||
          (panel.items as string[]).includes(separator.id)
        )
          errors.push('Invalid separator state');
        else separators.add(separator.id);
      }
    }
  }
  for (const item of Array.from(value.items)) {
    if (
      !record(item) ||
      !fields(item, [
        'id',
        'panelId',
        'parentId',
        'children',
        'visible',
        'collapsed',
      ]) ||
      !id(item.id) ||
      items.has(item.id) ||
      !(item.panelId === null || id(item.panelId)) ||
      !(item.parentId === null || id(item.parentId)) ||
      !ids(item.children) ||
      typeof item.visible !== 'boolean' ||
      typeof item.collapsed !== 'boolean'
    ) {
      errors.push('Invalid or duplicate item state');
      continue;
    }
    items.set(item.id, item);
  }
  const assigned = new Set<string>();
  for (const panel of panels.values()) {
    for (const root of panel.items as string[]) {
      const item = items.get(root);
      if (
        !item ||
        item.panelId !== panel.id ||
        item.parentId !== null ||
        assigned.has(root)
      )
        errors.push('Invalid root membership');
      assigned.add(root);
    }
    if (
      panel.selectedItemId !== null &&
      !(panel.items as string[]).includes(panel.selectedItemId as string)
    )
      errors.push('Selection must reference a panel root');
  }
  for (const item of items.values()) {
    if (item.panelId !== null && !panels.has(item.panelId as string))
      errors.push('Unknown panel membership');
    if (item.parentId !== null && !items.has(item.parentId as string))
      errors.push('Unknown parent membership');
    for (const child of item.children as string[]) {
      const entry = items.get(child);
      if (
        !entry ||
        entry.parentId !== item.id ||
        entry.panelId !== item.panelId ||
        assigned.has(child)
      )
        errors.push('Invalid child membership');
      assigned.add(child);
    }
    const chain = new Set<string>();
    let current: Record<string, unknown> | undefined = item;
    while (current) {
      if (chain.has(current.id as string)) {
        errors.push('Cyclic item hierarchy');
        break;
      }
      chain.add(current.id as string);
      current =
        current.parentId === null
          ? undefined
          : items.get(current.parentId as string);
    }
  }
  for (const item of items.values())
    if (
      !assigned.has(item.id as string) &&
      (item.panelId !== null || item.parentId !== null)
    )
      errors.push('Unassigned item membership');
  return errors;
}
