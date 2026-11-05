import type {PlacementSnapshot} from '../layout/placementLayout';
import type {PanelPresentationSnapshot} from '../views/panelSnapshot';
import type {ViewBadge} from '../layout/barTypes';
import {validAppearance, type LayoutDensity} from '../layout/shellAppearance';

/** Serializable item preferences; no application callbacks or registrations. */
export interface NavigationItemLayoutState {

  /** Stable item identity within a navigation bar. */
  id: string;

  /** Requested item visibility. */
  visible: boolean;

  /** Requested badge visibility. */
  badgeVisible: boolean;

  /** Optional badge override. */
  badge?: ViewBadge;
}

/** Presentation owned by an independent action bar. */
export interface NavigationLayoutState {

  /** Stable bar identity. */
  id: string;

  /** Requested presentation. */
  visible: boolean;

  /** Explicit orientation or automatic placement derivation. */
  orientation: 'horizontal' | 'vertical' | 'auto';

  /** Horizontal alignment retained independently of bar placement. */
  justification: 'left' | 'center' | 'right';

  /** Icon and text treatment. */
  display: 'icons' | 'text' | 'both';

  /** Control density. */
  size: 'default' | 'compact';

  /** Retained collapse preference. */
  collapsed: boolean;

  /** Ordered root identities. */
  order: string[];

  /** Root and descendant preferences. */
  items: NavigationItemLayoutState[];
}

/** Full framework layout state; host resources and authority are excluded. */
export interface FrameLayoutSnapshot {

  /** Instance UI preferences; contains no persistence or host data. */
  appearance: {density: LayoutDensity; zoom: number};

  /** Supported schema version. */
  version: 2;

  /** Authoritative reserved, attached, floating and parked geometry. */
  placement: PlacementSnapshot;

  /** Panel membership, selection, hierarchy and bar preferences. */
  panels: PanelPresentationSnapshot;

  /** Arbitrary content presentation. */
  docks: {id: string; visible: boolean}[];

  /** Independent action-bar presentation. */
  navigationBars: NavigationLayoutState[];
}

/** Checks external plain data without granting features or invoking callbacks. */
export function validateSurfaceLayoutState(
  value: unknown
): value is FrameLayoutSnapshot {
  if (!value || typeof value !== 'object') return false;
  const snapshot = value as Partial<FrameLayoutSnapshot>;
  if (
    snapshot.version !== 2 ||
    !snapshot.appearance ||
    !validAppearance(snapshot.appearance.density, snapshot.appearance.zoom) ||
    !Array.isArray(snapshot.docks) ||
    !Array.isArray(snapshot.navigationBars) ||
    snapshot.docks.length > 4096 ||
    snapshot.navigationBars.length > 4096
  )
    return false;
  const ids = new Set<string>();
  for (const dock of Array.from(snapshot.docks)) {
    if (
      !dock ||
      typeof dock.id !== 'string' ||
      !dock.id.trim() ||
      ids.has(dock.id) ||
      typeof dock.visible !== 'boolean'
    )
      return false;
    ids.add(dock.id);
  }
  ids.clear();
  for (const bar of Array.from(snapshot.navigationBars)) {
    if (
      !bar ||
      typeof bar.id !== 'string' ||
      !bar.id.trim() ||
      ids.has(bar.id) ||
      typeof bar.visible !== 'boolean' ||
      typeof bar.collapsed !== 'boolean' ||
      !['left', 'center', 'right'].includes(bar.justification) ||
      !['icons', 'text', 'both'].includes(bar.display) ||
      !['default', 'compact'].includes(bar.size) ||
      !['horizontal', 'vertical', 'auto'].includes(bar.orientation) ||
      !Array.isArray(bar.order) ||
      bar.order.length > 4096 ||
      !Array.from(bar.order).every(
        (id) => typeof id === 'string' && !!id.trim()
      ) ||
      new Set(bar.order).size !== bar.order.length ||
      !Array.isArray(bar.items) ||
      bar.items.length > 4096
    )
      return false;
    ids.add(bar.id);
    const items = new Set<string>();
    for (const item of Array.from(bar.items)) {
      if (
        !item ||
        typeof item.id !== 'string' ||
        !item.id.trim() ||
        items.has(item.id) ||
        typeof item.visible !== 'boolean' ||
        typeof item.badgeVisible !== 'boolean' ||
        (item.badge !== undefined &&
          typeof item.badge !== 'string' &&
          !(typeof item.badge === 'number' && Number.isFinite(item.badge)))
      )
        return false;
      items.add(item.id);
    }
  }
  return true;
}
