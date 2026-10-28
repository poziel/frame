import type {PanelBarState} from './panelSelector';

/** Plain requested presentation for one stable panel identity. */
export interface PanelState {

  /** Host panel identity, including dormant registrations. */
  id: string;

  /** Requested content visibility. */
  visible: boolean;

  /** Selected root identity, retained while its registration is absent. */
  selectedViewId: string | null;

  /** Ordered root membership. */
  views: string[];

  /** Preferences for local selector identities. */
  bars: PanelBarState[];
}

/** Stable membership and presentation for a leaf or group registration. */
export interface PanelViewState {

  /** Global view identity. */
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

  /** View hierarchy, membership and requested presentation. */
  views: PanelViewState[];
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
    !fields(value, ['version', 'panels', 'views']) ||
    value.version !== 1 ||
    !Array.isArray(value.panels) ||
    !Array.isArray(value.views) ||
    value.panels.length > 4096 ||
    value.views.length > 4096
  )
    return ['Invalid panel presentation snapshot'];
  const panels = new Map<string, Record<string, unknown>>(),
    views = new Map<string, Record<string, unknown>>();
  for (const panel of Array.from(value.panels)) {
    if (
      !record(panel) ||
      !fields(panel, ['id', 'visible', 'selectedViewId', 'views', 'bars']) ||
      !id(panel.id) ||
      panels.has(panel.id) ||
      typeof panel.visible !== 'boolean' ||
      !(panel.selectedViewId === null || id(panel.selectedViewId)) ||
      !ids(panel.views) ||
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
          (panel.views as string[]).includes(separator.id)
        )
          errors.push('Invalid separator state');
        else separators.add(separator.id);
      }
    }
  }
  for (const view of Array.from(value.views)) {
    if (
      !record(view) ||
      !fields(view, [
        'id',
        'panelId',
        'parentId',
        'children',
        'visible',
        'collapsed',
      ]) ||
      !id(view.id) ||
      views.has(view.id) ||
      !(view.panelId === null || id(view.panelId)) ||
      !(view.parentId === null || id(view.parentId)) ||
      !ids(view.children) ||
      typeof view.visible !== 'boolean' ||
      typeof view.collapsed !== 'boolean'
    ) {
      errors.push('Invalid or duplicate view state');
      continue;
    }
    views.set(view.id, view);
  }
  const assigned = new Set<string>();
  for (const panel of panels.values()) {
    for (const root of panel.views as string[]) {
      const view = views.get(root);
      if (
        !view ||
        view.panelId !== panel.id ||
        view.parentId !== null ||
        assigned.has(root)
      )
        errors.push('Invalid root membership');
      assigned.add(root);
    }
    if (
      panel.selectedViewId !== null &&
      !(panel.views as string[]).includes(panel.selectedViewId as string)
    )
      errors.push('Selection must reference a panel root');
  }
  for (const view of views.values()) {
    if (view.panelId !== null && !panels.has(view.panelId as string))
      errors.push('Unknown panel membership');
    if (view.parentId !== null && !views.has(view.parentId as string))
      errors.push('Unknown parent membership');
    for (const child of view.children as string[]) {
      const entry = views.get(child);
      if (
        !entry ||
        entry.parentId !== view.id ||
        entry.panelId !== view.panelId ||
        assigned.has(child)
      )
        errors.push('Invalid child membership');
      assigned.add(child);
    }
    const chain = new Set<string>();
    let current: Record<string, unknown> | undefined = view;
    while (current) {
      if (chain.has(current.id as string)) {
        errors.push('Cyclic view hierarchy');
        break;
      }
      chain.add(current.id as string);
      current =
        current.parentId === null
          ? undefined
          : views.get(current.parentId as string);
    }
  }
  for (const view of views.values())
    if (
      !assigned.has(view.id as string) &&
      (view.panelId !== null || view.parentId !== null)
    )
      errors.push('Unassigned view membership');
  return errors;
}
