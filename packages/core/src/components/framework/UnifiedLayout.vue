<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowReactive,
  watch,
} from 'vue';
import type {Frame} from '../../framework/frame';
import type {
  LayoutNode,
  LayoutSurfaceRef,
} from '../../framework/layout/layoutTree';
import type {LayoutSplitSide} from '../../framework/layout/layoutTreeMove';
import type {
  PanelViewDefinition,
  PanelViewDestination,
} from '../../framework/views/panelTypes';
import type {
  PlacementOperation,
  PlacementRequest,
  PlacementAnchor,
  PlacementEdge,
} from '../../framework/layout/placementLayout';
import {PointerDrag} from '../../framework/layout/pointerDrag';
import {
  unifiedGeometry,
  unifiedRectStyle,
  type UnifiedRect,
  type UnifiedSash,
} from './unifiedGeometry';
import UnifiedPanel from './UnifiedPanel.vue';
import UnifiedPanelBar from './UnifiedPanelBar.vue';
import UnifiedNavigationItems from './UnifiedNavigationItems.vue';
import UnifiedViewSections from './UnifiedViewSections.vue';
import './styles/unified-layout.css';

const props = defineProps<{
  /** One Frame owns registrations, geometry and interaction permissions. */
  frame: Frame;
}>();
const emit = defineEmits<{
  /** Shell portals use the content boundary above status chrome and its lanes. */
  boundaryHost: [element: HTMLElement | undefined];
}>();
defineSlots<{
  /** Workspace content stays mounted while shell geometry changes. */
  workspace(): unknown;
  /** Optional status chrome participates as a stable attachment anchor. */
  status?(): unknown;
}>();
const root = ref<HTMLElement>();
const boundary = ref<HTMLElement>();
watch(boundary, (element) => emit('boundaryHost', element), {flush: 'post'});
const parking = ref<HTMLElement>();
const status = ref<HTMLElement>();
const statusHeight = ref(0);
const width = ref(0),
  height = ref(0);
const resizePreview = ref<LayoutNode>();
const resizingAxis = ref<'x' | 'y'>();
const resizingBoundary = ref<string>();
const hosts = shallowReactive(new Map<string, HTMLElement>());
const viewHosts = shallowReactive(new Map<string, HTMLElement>());
const anchorHosts = new Map<string, HTMLElement>();
const anchorRects = shallowReactive(new Map<string, UnifiedRect>());
const dockSizes = shallowReactive(
  new Map<string, {width: number; height: number}>()
);
const dockHosts = new Map<string, HTMLElement>();
const statusInsets = computed(() => {
  const result = {top: 0, bottom: 0};
  if (!statusHeight.value) return result;
  for (const attachment of props.frame.placement.attachments.value) {
    if (
      attachment.target.kind !== 'statusBar' ||
      attachment.placement === 'overlay' ||
      !['top', 'bottom'].includes(attachment.edge) ||
      !props.frame.surfaces.docks.get(attachment.surface.id)?.visible.value
    )
      continue;
    result[attachment.edge as 'top' | 'bottom'] +=
      dockSizes.get(attachment.surface.id)?.height ?? 48;
  }
  return result;
});
const chooser = ref<string>();
const dockDropBehavior = ref<'split' | 'inside' | 'outside' | 'overlay'>(
  'split'
);
const chooserElement = ref<HTMLElement>();
let chooserReturnFocus: HTMLElement | undefined;
const message = ref('');
const preview = ref<{operation: PlacementOperation; rect: UnifiedRect}>();
const floatingPreview = ref<{id: string; rect: UnifiedRect}>();
const itemPreview = ref<{
  rect: UnifiedRect;
  viewId: string;
  destination: PanelViewDestination;
}>();
const navPreview = ref<{
  rect: UnifiedRect;
  barId: string;
  id: string;
  before?: string;
}>();
let observer: ResizeObserver | undefined;
let gesture: PointerDrag | undefined;
const sides: {side: LayoutSplitSide; label: string}[] = [
  {side: 'before', label: 'Left of'},
  {side: 'after', label: 'Right of'},
  {side: 'above', label: 'Above'},
  {side: 'below', label: 'Below'},
];
const edges: PlacementEdge[] = ['left', 'right', 'top', 'bottom'];

/** Encodes domain identity without relying on CSS selectors or host aliases. */
function key(surface: LayoutSurfaceRef): string {
  return JSON.stringify([surface.kind, surface.id]);
}
/** Stable retained-host identity for every leaf category. */
function nodeKey(node: LayoutNode): string {
  if (node.kind === 'workspace') return 'workspace';
  if (node.kind === 'surface') return key(node.surface);
  if (node.kind === 'panelViewBar')
    return JSON.stringify(['bar', node.panelId, node.barId]);
  return node.id;
}
/** Projects registration state without removing intended tree membership. */
function visible(node: LayoutNode): boolean {
  if (node.kind === 'workspace')
    return (
      props.frame.features.isAvailable('shell') &&
      props.frame.features.isAvailable('workspace')
    );
  if (props.frame.layout.zenMode) return false;
  if (node.kind === 'panelViewBar') {
    const panel = props.frame.panels.get(node.panelId);
    const bar = panel?.bars.get(node.barId);
    return !!(
      panel?.available.value &&
      bar?.available.value &&
      bar.visible.value
    );
  }
  if (node.kind !== 'surface') return false;
  const surface =
    node.surface.kind === 'panel'
      ? props.frame.panels.get(node.surface.id)
      : node.surface.kind === 'dock'
        ? props.frame.surfaces.docks.get(node.surface.id)
        : props.frame.surfaces.navigationBars.get(node.surface.id);
  return !!(surface?.available.value && surface.visible.value);
}
const spacing = computed(() => {
  void props.frame.theme.current.value;
  if (props.frame.layout.density === 'compact') return 0;
  const value = root.value
    ? parseFloat(
        getComputedStyle(root.value).getPropertyValue(
          '--frame-workbench-body-gap'
        )
      )
    : 6;
  return Number.isFinite(value) && value >= 0 ? value : 6;
});
const geometry = computed(() =>
  unifiedGeometry(
    resizePreview.value ?? props.frame.placement.root.value,
    width.value,
    Math.max(
      0,
      height.value -
        statusHeight.value -
        statusInsets.value.top -
        statusInsets.value.bottom
    ),
    visible,
    spacing.value,
    spacing.value
  )
);
const leaves = computed(() => {
  const result = geometry.value.leaves.map((leaf) => ({
    ...leaf,
    rect: {...leaf.rect},
  }));
  for (const floating of props.frame.placement.floating.value) {
    const node: LayoutNode = {
      id: `floating:${key(floating.surface)}`,
      kind: 'surface',
      surface: floating.surface,
    };
    if (!visible(node)) continue;
    const w = Math.min(width.value, floating.bounds.width),
      h = Math.min(height.value, floating.bounds.height);
    result.push({
      node,
      rect: {
        x: Math.max(0, Math.min(width.value - w, floating.bounds.x)),
        y: Math.max(0, Math.min(height.value - h, floating.bounds.y)),
        width: w,
        height: h,
      },
    });
  }
  const used = new Map<
    string,
    {left: number; right: number; top: number; bottom: number}
  >();
  for (const attachment of [...props.frame.placement.attachments.value].sort(
    (a, b) =>
      Number(a.edge === 'left' || a.edge === 'right') -
        Number(b.edge === 'left' || b.edge === 'right') ||
      a.order - b.order ||
      (key(a.surface) < key(b.surface) ? -1 : 1)
  )) {
    if (attachment.target.kind === 'panel') {
      const owner = props.frame.panels.get(attachment.target.id);
      if (!owner?.available.value || !owner.visible.value) continue;
    } else if (attachment.target.kind === 'navigationBar') {
      const owner = props.frame.surfaces.navigationBars.get(
        attachment.target.id
      );
      if (!owner?.available.value || !owner.visible.value) continue;
    } else if (attachment.target.kind === 'panelViewBar') {
      const target = attachment.target;
      const owner = props.frame.panels.get(target.panelId);
      const bar = owner?.bars.get(target.barId);
      if (
        !owner?.available.value ||
        !bar?.available.value ||
        !bar.visible.value
      )
        continue;
      const external = result.some(
        ({node}) =>
          node.kind === 'panelViewBar' &&
          node.panelId === target.panelId &&
          node.barId === target.barId
      );
      if (!owner.visible.value && !external) continue;
    } else if (attachment.target.kind === 'statusBar' && !statusHeight.value)
      continue;
    const node: LayoutNode = {
      id: `attached:${key(attachment.surface)}`,
      kind: 'surface',
      surface: attachment.surface,
    };
    if (!visible(node)) continue;
    const anchor = result.find(({node: candidate}) => {
      if (attachment.target.kind === 'workspace')
        return candidate.kind === 'workspace';
      if (attachment.target.kind === 'panelViewBar')
        return (
          candidate.kind === 'panelViewBar' &&
          candidate.panelId === attachment.target.panelId &&
          candidate.barId === attachment.target.barId
        );
      return (
        candidate.kind === 'surface' &&
        candidate.surface.kind === attachment.target.kind &&
        candidate.surface.id === attachment.target.id
      );
    });
    const measured =
      attachment.target.kind === 'statusBar'
        ? {
            x: 0,
            y: height.value - statusHeight.value - statusInsets.value.bottom,
            width: width.value,
            height: statusHeight.value,
          }
        : attachment.target.kind === 'panelViewBar'
          ? anchorRects.get(
              JSON.stringify([
                'localbar',
                attachment.target.panelId,
                attachment.target.barId,
              ])
            )
          : attachment.target.kind === 'panel' &&
              attachment.placement === 'inside'
            ? anchorRects.get(`content:${attachment.target.id}`)
            : undefined;
    if (!anchor && !measured) continue;
    const rect = {...(measured ?? anchor!.rect)};
    const usageKey = JSON.stringify([attachment.target, attachment.placement]);
    const insets = used.get(usageKey) ?? {left: 0, right: 0, top: 0, bottom: 0};
    if (measured) {
      rect.x += insets.left;
      rect.y += insets.top;
      rect.width = Math.max(0, rect.width - insets.left - insets.right);
      rect.height = Math.max(0, rect.height - insets.top - insets.bottom);
    }
    const horizontal =
      attachment.edge === 'top' || attachment.edge === 'bottom';
    const size = dockSizes.get(attachment.surface.id);
    let extent = Math.min(
      horizontal ? (size?.height ?? 48) : (size?.width ?? 48),
      horizontal ? rect.height : rect.width
    );
    if (
      attachment.target.kind === 'statusBar' &&
      attachment.placement !== 'overlay' &&
      horizontal
    ) {
      extent = Math.min(size?.height ?? 48, height.value);
      rect.y =
        attachment.edge === 'top'
          ? height.value -
            statusHeight.value -
            statusInsets.value.bottom -
            insets.top -
            extent
          : height.value - statusInsets.value.bottom + insets.bottom;
      rect.height = extent;
      insets[attachment.edge] += extent;
      used.set(usageKey, insets);
      result.push({node, rect});
      continue;
    }
    if (horizontal) {
      if (attachment.edge === 'bottom') rect.y += rect.height - extent;
      rect.height = extent;
    } else {
      if (attachment.edge === 'right') rect.x += rect.width - extent;
      rect.width = extent;
    }
    if (measured) {
      insets[attachment.edge] += extent;
      used.set(usageKey, insets);
    }
    if (attachment.placement !== 'overlay' && !measured && anchor) {
      if (horizontal) {
        anchor.rect.height -= extent;
        if (attachment.edge === 'top') anchor.rect.y += extent;
      } else {
        anchor.rect.width -= extent;
        if (attachment.edge === 'left') anchor.rect.x += extent;
      }
    }
    result.push({node, rect});
  }
  return result;
});
/** Per-panel content-only reservations leave local selectors in place. */
function contentInsets(
  panelId: string
): Partial<Record<'left' | 'right' | 'top' | 'bottom', number>> {
  const insets = {left: 0, right: 0, top: 0, bottom: 0};
  for (const attachment of props.frame.placement.attachments.value) {
    if (
      attachment.placement !== 'inside' ||
      attachment.target.kind !== 'panel' ||
      attachment.target.id !== panelId ||
      !props.frame.surfaces.docks.get(attachment.surface.id)?.visible.value
    )
      continue;
    const size = dockSizes.get(attachment.surface.id);
    insets[attachment.edge] +=
      attachment.edge === 'top' || attachment.edge === 'bottom'
        ? (size?.height ?? 48)
        : (size?.width ?? 48);
  }
  return insets;
}
/** Keeps local selector attachments inside their independently measured frame. */
function barInsets(panelId: string): Record<
  string,
  Partial<Record<'left' | 'right' | 'top' | 'bottom', number>>
> {
  const result: Record<
    string,
    Record<'left' | 'right' | 'top' | 'bottom', number>
  > = {};
  for (const attachment of props.frame.placement.attachments.value) {
    if (
      attachment.target.kind !== 'panelViewBar' ||
      attachment.target.panelId !== panelId ||
      attachment.placement === 'overlay' ||
      !props.frame.surfaces.docks.get(attachment.surface.id)?.visible.value
    )
      continue;
    const insets = (result[attachment.target.barId] ??= {
      top: 0,
      bottom: 0,
      left: 0,
      right: 0,
    });
    const size = dockSizes.get(attachment.surface.id);
    insets[attachment.edge] +=
      attachment.edge === 'top' || attachment.edge === 'bottom'
        ? (size?.height ?? 48)
        : (size?.width ?? 48);
  }
  return result;
}
const externalBars = computed(() => {
  const bars: {panelId: string; barId: string; node: LayoutNode}[] = [];
  function visit(node: LayoutNode): void {
    if (node.kind === 'panelViewBar')
      bars.push({panelId: node.panelId, barId: node.barId, node});
    if (node.kind === 'split')
      node.children.forEach(({node: child}) => visit(child));
  }
  visit(props.frame.placement.root.value);
  return bars;
});
const chosenDock = computed(() => {
  const leaf = leaves.value.find(({node}) => node.id === chooser.value)?.node;
  return leaf?.kind === 'surface' && leaf.surface.kind === 'dock'
    ? props.frame.surfaces.docks.get(leaf.surface.id)
    : undefined;
});
/** Enumerates typed non-dock anchors using actual local bar/content frames. */
const attachmentTargets = computed(() => {
  const targets: {
    id: string;
    label: string;
    target: PlacementAnchor;
    rect: UnifiedRect;
  }[] = [];
  for (const leaf of leaves.value) {
    const node = leaf.node;
    if (node.kind === 'workspace')
      targets.push({
        id: node.id,
        label: 'Workspace',
        target: {kind: 'workspace'},
        rect: leaf.rect,
      });
    else if (node.kind === 'surface' && node.surface.kind !== 'dock') {
      let rect = leaf.rect;
      if (
        node.surface.kind === 'panel' &&
        dockDropBehavior.value === 'inside'
      ) {
        const content = anchorRects.get(`content:${node.surface.id}`);
        const insets = contentInsets(node.surface.id);
        if (content)
          rect = {
            x: content.x + (insets.left ?? 0),
            y: content.y + (insets.top ?? 0),
            width: Math.max(
              0,
              content.width - (insets.left ?? 0) - (insets.right ?? 0)
            ),
            height: Math.max(
              0,
              content.height - (insets.top ?? 0) - (insets.bottom ?? 0)
            ),
          };
      }
      targets.push({
        id: node.id,
        label: label(node),
        target: {kind: node.surface.kind, id: node.surface.id},
        rect,
      });
    } else if (node.kind === 'panelViewBar')
      targets.push({
        id: node.id,
        label: label(node),
        target: {
          kind: 'panelViewBar',
          panelId: node.panelId,
          barId: node.barId,
        },
        rect: leaf.rect,
      });
  }
  for (const panel of props.frame.panels.items.value) {
    if (!panel.visible.value || !panel.available.value) continue;
    for (const bar of panel.bars.items.value) {
      if (
        !bar.available.value ||
        !bar.visible.value ||
        externalBars.value.some(
          (entry) => entry.panelId === panel.id && entry.barId === bar.id
        )
      )
        continue;
      const rect = anchorRects.get(
        JSON.stringify(['localbar', panel.id, bar.id])
      );
      if (rect)
        targets.push({
          id: JSON.stringify(['localbar', panel.id, bar.id]),
          label: `${panel.label} ${bar.id} selector`,
          target: {kind: 'panelViewBar', panelId: panel.id, barId: bar.id},
          rect,
        });
    }
  }
  if (statusHeight.value)
    targets.push({
      id: 'status-anchor',
      label: 'Status bar',
      target: {kind: 'statusBar'},
      rect: {
        x: 0,
        y: height.value - statusHeight.value - statusInsets.value.bottom,
        width: width.value,
        height: statusHeight.value,
      },
    });
  return targets;
});

/** Assigns only this shell's element handles; no global DOM lookup is used. */
function host(
  map: Map<string, HTMLElement>,
  id: string,
  element: unknown
): void {
  if (element instanceof HTMLElement && map.get(id) !== element)
    map.set(id, element);
}
/** Observes intrinsic content independently of allocated destination bounds. */
function dockHost(id: string, element: unknown): void {
  if (!(element instanceof HTMLElement) || dockHosts.get(id) === element)
    return;
  const previous = dockHosts.get(id);
  if (previous) observer?.unobserve(previous);
  dockHosts.set(id, element);
  observer?.observe(element);
  measure();
}
/** Captures anchor handles through explicit component events. */
function anchorHost(id: string, element: unknown): void {
  if (!(element instanceof HTMLElement) || anchorHosts.get(id) === element)
    return;
  const previous = anchorHosts.get(id);
  if (previous) observer?.unobserve(previous);
  anchorHosts.set(id, element);
  observer?.observe(element);
  measure();
}
/** Converts viewport hit tests into the shell's logical scrolled CSS space. */
function localPoint(x: number, y: number): {x: number; y: number} {
  const bounds = root.value!.getBoundingClientRect();
  return {
    x:
      (x - bounds.left) * (width.value / (bounds.width || 1)) +
      root.value!.scrollLeft,
    y:
      (y - bounds.top) * (height.value / (bounds.height || 1)) +
      root.value!.scrollTop,
  };
}
/** Converts measured rectangles through the same scale used by all gestures. */
function localRect(rect: DOMRect): UnifiedRect {
  const bounds = root.value!.getBoundingClientRect();
  return {
    ...localPoint(rect.left, rect.top),
    width: (rect.width * width.value) / (bounds.width || 1),
    height: (rect.height * height.value) / (bounds.height || 1),
  };
}
/** Updates only changed measurements to avoid observer/render feedback loops. */
function measure(): void {
  if (!root.value) return;
  if (status.value)
    statusHeight.value = localRect(status.value.getBoundingClientRect()).height;
  for (const [id, element] of anchorHosts) {
    if (!element.isConnected) {
      anchorRects.delete(id);
      continue;
    }
    const rect = element.getBoundingClientRect();
    const next = localRect(rect);
    if (JSON.stringify(anchorRects.get(id)) !== JSON.stringify(next))
      anchorRects.set(id, next);
  }
  for (const [id, element] of dockHosts) {
    if (parking.value?.contains(element) || !element.isConnected) continue;
    const next = {
      width: Math.max(1, element.scrollWidth),
      height: Math.max(1, element.scrollHeight),
    };
    if (JSON.stringify(dockSizes.get(id)) !== JSON.stringify(next))
      dockSizes.set(id, next);
  }
}
/** Sends parked content to a real hidden target, preserving its Vue instance. */
function target(id: string): HTMLElement | undefined {
  return leaves.value.some(({node}) => nodeKey(node) === id)
    ? (hosts.get(id) ?? parking.value)
    : parking.value;
}
/** Matches retained leaves through the selected root's visible expanded path. */
function selectedContains(
  view: Readonly<PanelViewDefinition>,
  id: string
): boolean {
  if (view.visible === false || view.available === false) return false;
  if (view.children)
    return (
      !view.collapsed &&
      view.children.some((child) => selectedContains(child, id))
    );
  return view.id === id;
}
/** Finds retained panel content's current owning selection. */
function viewTarget(id: string): HTMLElement | undefined {
  const panel = props.frame.panels.getViewPanel(id);
  const selected = panel?.views.value.find(
    (view) => view.id === panel.selectedViewId.value
  );
  return panel &&
    selected &&
    selectedContains(selected, id) &&
    panel.visible.value &&
    panel.available.value
    ? (viewHosts.get(id) ?? parking.value)
    : parking.value;
}
/** Label for keyboard destination choices, independent of physical location. */
function label(node: LayoutNode): string {
  if (node.kind === 'workspace') return 'Workspace';
  if (node.kind === 'surface') {
    if (node.surface.kind === 'panel')
      return props.frame.panels.get(node.surface.id)?.label ?? node.surface.id;
    return node.surface.id;
  }
  return node.kind === 'panelViewBar' ? `${node.panelId} selector` : node.id;
}
/** Resolves reserved and nonreserved moves through one typed operation. */
function moveOperation(
  sourceId: string,
  targetId: string,
  side: LayoutSplitSide
): PlacementOperation {
  const source = leaves.value.find(({node}) => node.id === sourceId)?.node;
  if (
    source?.kind === 'surface' &&
    !props.frame.placement.nodeFor(source.surface)
  ) {
    return {
      kind: 'place',
      surface: source.surface,
      placement: {mode: 'reserved', target: {kind: 'node', id: targetId}, side},
    };
  }
  return {kind: 'move', sourceId, targetId, side};
}
/** Builds a typed attachment with stable ordering and no implicit dock nesting. */
function attachmentOperation(
  surface: LayoutSurfaceRef,
  target: PlacementAnchor,
  edge: PlacementEdge
): PlacementOperation {
  const matching = props.frame.placement.attachments.value.filter(
    (entry) => JSON.stringify(entry.target) === JSON.stringify(target)
  );
  const order = Math.max(-1, ...matching.map((entry) => entry.order)) + 1;
  return {
    kind: 'place',
    surface,
    placement: {
      mode: 'attached',
      target,
      edge,
      placement:
        dockDropBehavior.value === 'split' ? 'inside' : dockDropBehavior.value,
      order,
    },
  };
}
/** Reserves the same measured attachment lane shown after commit. */
function attachmentLane(
  rect: UnifiedRect,
  surfaceId: string,
  edge: PlacementEdge,
  target?: PlacementAnchor
): UnifiedRect {
  const lane = {...rect};
  const size = dockSizes.get(surfaceId);
  const horizontal = edge === 'top' || edge === 'bottom';
  const thickness = Math.min(
    horizontal ? (size?.height ?? 48) : (size?.width ?? 48),
    horizontal ? lane.height : lane.width
  );
  if (
    target?.kind === 'statusBar' &&
    dockDropBehavior.value !== 'overlay' &&
    horizontal
  ) {
    lane.height = size?.height ?? 48;
    lane.y =
      edge === 'top'
        ? rect.y - statusInsets.value.top - lane.height
        : height.value - lane.height;
    return lane;
  }
  if (horizontal) {
    if (edge === 'bottom') lane.y += lane.height - thickness;
    lane.height = thickness;
  } else {
    if (edge === 'right') lane.x += lane.width - thickness;
    lane.width = thickness;
  }
  return lane;
}
/** Executes a chosen explicit attachment target through current user policies. */
function attachDock(target: PlacementAnchor, edge: PlacementEdge): void {
  if (!chosenDock.value) return;
  const result = props.frame.placement.request(
    attachmentOperation(chosenDock.value.ref, target, edge)
  );
  message.value = result.ok ? 'Dock attached' : result.reason;
  if (result.ok) chooser.value = undefined;
}
/** Floats with a useful workspace-relative return point that survives removal. */
function floatSurface(id: string): void {
  const leaf = leaves.value.find(({node}) => node.id === id);
  if (!leaf || leaf.node.kind !== 'surface') return;
  const workspace = leaves.value.find(({node}) => node.kind === 'workspace');
  const result = props.frame.placement.request({
    kind: 'place',
    surface: leaf.node.surface,
    placement: {
      mode: 'floating',
      bounds: {...leaf.rect},
      returnPlacement: {
        mode: 'reserved',
        target: workspace
          ? {kind: 'node', id: workspace.node.id}
          : {kind: 'boundary'},
        side: 'after',
      },
    },
  });
  message.value = result.ok ? 'Region floating' : result.reason;
  if (result.ok) chooser.value = undefined;
}
/** Returns floating content through its saved placement and current policies. */
function dockFloating(id: string): void {
  const leaf = leaves.value.find(({node}) => node.id === id);
  if (!leaf || leaf.node.kind !== 'surface') return;
  const floating = props.frame.placement.floating.value.find(
    (entry) => key(entry.surface) === nodeKey(leaf.node)
  );
  const placement: PlacementRequest = floating?.returnPlacement ?? {
    mode: 'edge',
    edge: 'right',
  };
  const result = props.frame.placement.request({
    kind: 'place',
    surface: leaf.node.surface,
    placement,
  });
  message.value = result.ok ? 'Region docked' : result.reason;
  if (result.ok) chooser.value = undefined;
}
/** Bounded floating gesture uses preview-only geometry until pointer release. */
function startFloating(event: PointerEvent, id: string, resizing = false): void {
  const leaf = leaves.value.find(({node}) => node.id === id);
  if (!root.value || !leaf || leaf.node.kind !== 'surface') return;
  const surface = leaf.node.surface;
  if (!props.frame.placement.can(resizing ? 'resize' : 'move', surface.id))
    return;
  const floating = props.frame.placement.floating.value.find(
    (entry) => key(entry.surface) === key(surface)
  );
  if (!floating) return;
  const original = {...floating.bounds};
  const origin = localPoint(event.clientX, event.clientY);
  const revision = props.frame.placement.revision;
  gesture?.cancel();
  gesture = new PointerDrag(event, {
    scope: root.value,
    move(point) {
      const local = localPoint(point.x, point.y);
      const dx = local.x - origin.x,
        dy = local.y - origin.y;
      const rect = resizing
        ? {
            ...original,
            width: Math.max(
              48,
              Math.min(width.value - original.x, original.width + dx)
            ),
            height: Math.max(
              48,
              Math.min(height.value - original.y, original.height + dy)
            ),
          }
        : {
            ...original,
            x: Math.max(
              0,
              Math.min(width.value - original.width, original.x + dx)
            ),
            y: Math.max(
              0,
              Math.min(height.value - original.height, original.y + dy)
            ),
          };
      floatingPreview.value = {id, rect};
    },
    drop() {
      if (!floatingPreview.value) return;
      if (!props.frame.placement.can(resizing ? 'resize' : 'move', surface.id))
        return;
      const result = props.frame.placement.request({
        kind: 'floatingBounds',
        surface,
        bounds: floatingPreview.value.rect,
        action: resizing ? 'resize' : 'move',
        revision,
      });
      message.value = result.ok ? 'Floating region updated' : result.reason;
    },
    end() {
      floatingPreview.value = undefined;
      gesture = undefined;
    },
  });
}
/** Arrow keys move or resize a float without requiring a pointer gesture. */
function floatingKey(event: KeyboardEvent, id: string, resizing = false): void {
  if (
    !id.startsWith('floating:') ||
    !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)
  )
    return;
  const leaf = leaves.value.find(({node}) => node.id === id);
  if (leaf?.node.kind !== 'surface') return;
  const floating = props.frame.placement.floating.value.find(
    (entry) =>
      key(entry.surface) ===
      key((leaf.node as Extract<LayoutNode, {kind: 'surface'}>).surface)
  );
  if (!floating) return;
  event.preventDefault();
  const bounds = {...floating.bounds};
  const step = event.shiftKey ? 1 : 10;
  const dx =
    event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
  const dy =
    event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;
  if (resizing) {
    bounds.width = Math.max(
      48,
      Math.min(width.value - bounds.x, bounds.width + dx)
    );
    bounds.height = Math.max(
      48,
      Math.min(height.value - bounds.y, bounds.height + dy)
    );
  } else {
    bounds.x = Math.max(0, Math.min(width.value - bounds.width, bounds.x + dx));
    bounds.y = Math.max(
      0,
      Math.min(height.value - bounds.height, bounds.y + dy)
    );
  }
  const result = props.frame.placement.request({
    kind: 'floatingBounds',
    surface: leaf.node.surface,
    bounds,
    action: resizing ? 'resize' : 'move',
  });
  message.value = result.ok ? 'Floating region updated' : result.reason;
}
/** Dispatches a policy-checked keyboard operation and reports denials accessibly. */
function move(sourceId: string, targetId: string, side: LayoutSplitSide): void {
  const result = props.frame.placement.request(
    moveOperation(sourceId, targetId, side)
  );
  message.value = result.ok ? 'Layout updated' : result.reason;
  if (result.ok) chooser.value = undefined;
}
/** Tracks exact instance-local targets with shared threshold and cancellation. */
function startMove(event: PointerEvent, sourceId: string): void {
  if (sourceId.startsWith('floating:') && dockDropBehavior.value === 'split') {
    startFloating(event, sourceId);
    return;
  }
  if (!root.value || !props.frame.placement.can('move', sourceId)) return;
  const dragged = leaves.value.find(({node}) => node.id === sourceId)?.node;
  const surface = dragged?.kind === 'surface' ? dragged.surface : undefined;
  const registration =
    surface?.kind === 'dock'
      ? props.frame.surfaces.docks.get(surface.id)
      : surface?.kind === 'panel'
        ? props.frame.panels.get(surface.id)
        : surface
          ? props.frame.surfaces.navigationBars.get(surface.id)
          : undefined;
  const revision = props.frame.placement.revision;
  gesture?.cancel();
  gesture = new PointerDrag(event, {
    scope: root.value,
    move(point) {
      preview.value = undefined;
      const {x, y} = localPoint(point.x, point.y);
      if (surface?.kind === 'dock' && dockDropBehavior.value !== 'split') {
        const target = [...attachmentTargets.value]
          .sort(
            (a, b) =>
              a.rect.width * a.rect.height - b.rect.width * b.rect.height
          )
          .find(
            ({rect}) =>
              rect.width > 0 &&
              rect.height > 0 &&
              x >= rect.x &&
              x <= rect.x + rect.width &&
              y >= rect.y &&
              y <= rect.y + rect.height
          );
        if (!target) return;
        const rect = target.rect;
        const edge = [
          {edge: 'left' as const, distance: (x - rect.x) / rect.width},
          {
            edge: 'right' as const,
            distance: (rect.x + rect.width - x) / rect.width,
          },
          {edge: 'top' as const, distance: (y - rect.y) / rect.height},
          {
            edge: 'bottom' as const,
            distance: (rect.y + rect.height - y) / rect.height,
          },
        ].sort((a, b) => a.distance - b.distance)[0]!.edge;
        const operation = {
          ...attachmentOperation(surface, target.target, edge),
          revision,
        };
        if (props.frame.placement.preview(operation, {source: 'user'}).ok)
          preview.value = {
            operation,
            rect: attachmentLane(target.rect, surface.id, edge, target.target),
          };
        return;
      }
      const leaf = leaves.value.find(
        ({node, rect}) =>
          node.id !== sourceId &&
          x >= rect.x &&
          x <= rect.x + rect.width &&
          y >= rect.y &&
          y <= rect.y + rect.height
      );
      if (!leaf) return;
      const {rect, node} = leaf;
      const distances = [
        {side: 'before' as const, value: (x - rect.x) / rect.width},
        {side: 'after' as const, value: (rect.x + rect.width - x) / rect.width},
        {side: 'above' as const, value: (y - rect.y) / rect.height},
        {
          side: 'below' as const,
          value: (rect.y + rect.height - y) / rect.height,
        },
      ].sort((a, b) => a.value - b.value);
      const side = distances[0]!.side;
      const operation: PlacementOperation = {
        ...moveOperation(sourceId, node.id, side),
        revision,
      };
      const validated = props.frame.placement.preview(operation, {
        source: 'user',
      });
      if (!validated.ok || !validated.candidate) return;
      const source = leaves.value.find(({node}) => node.id === sourceId)?.node;
      const solved = unifiedGeometry(
        validated.candidate.root,
        width.value,
        Math.max(
          0,
          height.value -
            statusHeight.value -
            statusInsets.value.top -
            statusInsets.value.bottom
        ),
        visible,
        spacing.value,
        spacing.value
      );
      const moved = solved.leaves.find(
        ({node}) =>
          node.id === sourceId ||
          (source?.kind === 'surface' &&
            node.kind === 'surface' &&
            key(source.surface) === key(node.surface))
      );
      if (moved) preview.value = {operation, rect: moved.rect};
    },
    drop() {
      if (!preview.value) return;
      const current =
        surface?.kind === 'dock'
          ? props.frame.surfaces.docks.get(surface.id)
          : surface?.kind === 'panel'
            ? props.frame.panels.get(surface.id)
            : surface
              ? props.frame.surfaces.navigationBars.get(surface.id)
              : undefined;
      if (current !== registration) return;
      const result = props.frame.placement.request(preview.value.operation);
      message.value = result.ok ? 'Layout updated' : result.reason;
    },
    end() {
      preview.value = undefined;
      gesture = undefined;
    },
  });
}
/** Item moves use explicit handles and only this Frame's visible panel targets. */
function startViewDrag(id: string, event: PointerEvent): void {
  if (!root.value) return;
  const source = props.frame.panels.getView(id);
  if (!source) return;
  gesture?.cancel();
  gesture = new PointerDrag(event, {
    scope: root.value,
    move(point) {
      itemPreview.value = undefined;
      const hit = document.elementFromPoint(point.x, point.y);
      if (
        !(hit instanceof HTMLElement) ||
        hit.closest('.unified-layout') !== root.value
      )
        return;
      const panelElement = hit.closest<HTMLElement>('[data-unified-panel-id]');
      const panelId = panelElement?.dataset.unifiedPanelId;
      if (!panelId) return;
      const panel = props.frame.panels.get(panelId);
      if (!panel?.available.value || !panel.visible.value) return;
      const item = hit.closest<HTMLElement>('[data-unified-view-id]');
      const targetId = item?.dataset.unifiedViewId;
      const vertical =
        item
          ?.closest('[aria-orientation]')
          ?.getAttribute('aria-orientation') === 'vertical';
      const rect = (item ?? panelElement!).getBoundingClientRect();
      const after =
        !!item &&
        (vertical
          ? point.y >= rect.top + rect.height / 2
          : point.x >= rect.left + rect.width / 2);
      const index = panel.views.value.findIndex((view) => view.id === targetId);
      const before = targetId
        ? after
          ? panel.views.value[index + 1]?.id
          : targetId
        : undefined;
      const destination: PanelViewDestination = {panelId, before};
      if (!props.frame.panels.canRequestViewMove(id, destination)) return;
      const marker = localRect(rect);
      if (!item || vertical) {
        marker.y += after || !item ? marker.height - 3 : 0;
        marker.height = 3;
      } else {
        marker.x += after ? marker.width - 3 : 0;
        marker.width = 3;
      }
      itemPreview.value = {rect: marker, viewId: id, destination};
    },
    drop() {
      const candidate = itemPreview.value;
      if (!candidate || props.frame.panels.getView(id) !== source) return;
      const moved = props.frame.panels.requestViewMove(
        id,
        candidate.destination
      );
      message.value = moved
        ? 'View moved'
        : 'View movement is no longer available';
    },
    end() {
      itemPreview.value = undefined;
      gesture = undefined;
    },
  });
}
/** Keyboard root ordering uses the same restrictive navigation controller. */
function navigationKey(barId: string, id: string, event: KeyboardEvent): void {
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key))
    return;
  const bar = props.frame.surfaces.navigationBars.get(barId);
  if (!bar) return;
  const index = bar.items.value.findIndex((item) => item.id === id);
  const delta = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1;
  if (index < 0 || index + delta < 0 || index + delta >= bar.items.value.length)
    return;
  event.preventDefault();
  bar.requestMoveItem(
    id,
    delta < 0 ? bar.items.value[index - 1]!.id : bar.items.value[index + 2]?.id
  );
}
/** Independent navigation roots reorder only within their original bar. */
function startNavigationDrag(
  barId: string,
  id: string,
  event: PointerEvent
): void {
  if (!root.value) return;
  const bar = props.frame.surfaces.navigationBars.get(barId);
  const source = bar?.find(id);
  if (!bar || !source || source.draggable === false) return;
  gesture?.cancel();
  gesture = new PointerDrag(event, {
    scope: root.value,
    move(point) {
      navPreview.value = undefined;
      const hit = document.elementFromPoint(point.x, point.y);
      if (
        !(hit instanceof HTMLElement) ||
        hit.closest('.unified-layout') !== root.value
      )
        return;
      const owner = hit.closest<HTMLElement>('[data-unified-navigation]');
      if (owner?.dataset.unifiedNavigation !== barId) return;
      const item = hit.closest<HTMLElement>('[data-unified-nav-item]');
      const targetId = item?.dataset.unifiedNavItem;
      if (!targetId || targetId === id || !item) return;
      const index = bar.items.value.findIndex((item) => item.id === targetId);
      const rect = item.getBoundingClientRect();
      const vertical = bar.orientation.value === 'vertical';
      const after = vertical
        ? point.y > rect.top + rect.height / 2
        : point.x > rect.left + rect.width / 2;
      const before = after ? bar.items.value[index + 1]?.id : targetId;
      if (!bar.canMoveItem(id, before)) return;
      const local = localRect(rect);
      navPreview.value = {
        barId,
        id,
        before,
        rect: {
          x: local.x + (!vertical && after ? local.width - 3 : 0),
          y: local.y + (vertical && after ? local.height - 3 : 0),
          width: vertical ? local.width : 3,
          height: vertical ? 3 : local.height,
        },
      };
    },
    drop() {
      const candidate = navPreview.value;
      if (
        !candidate ||
        props.frame.surfaces.navigationBars.get(barId) !== bar ||
        bar.find(id) !== source
      )
        return;
      message.value = bar.requestMoveItem(id, candidate.before)
        ? 'Navigation item moved'
        : 'Navigation movement is no longer available';
    },
    end() {
      navPreview.value = undefined;
      gesture = undefined;
    },
  });
}
/** Pointer and keyboard resizing share the placement transaction validator. */
function resize(sash: UnifiedSash, pixels: number, revision?: number): void {
  const result = props.frame.placement.request({
    kind: 'resize',
    nodeId: sash.nodeId,
    index: sash.index,
    pixels,
    revision,
  });
  message.value = result.ok ? 'Layout resized' : result.reason;
}
/** Previews live allocations; only release commits, so Escape retains geometry. */
function startResize(event: PointerEvent, sash: UnifiedSash): void {
  if (!root.value || event.button !== 0) return;
  event.preventDefault();
  (event.currentTarget as HTMLElement).focus();
  const origin = localPoint(event.clientX, event.clientY);
  const revision = props.frame.placement.revision;
  let pixels = sash.pixels;
  gesture?.cancel();
  resizingAxis.value = sash.axis;
  resizingBoundary.value = `${sash.nodeId}:${sash.index}`;
  gesture = new PointerDrag(event, {
    scope: root.value,
    move(point) {
      const local = localPoint(point.x, point.y);
      pixels =
        sash.pixels +
        (sash.axis === 'x' ? local.x - origin.x : local.y - origin.y);
      const result = props.frame.placement.preview(
        {
          kind: 'resize',
          nodeId: sash.nodeId,
          index: sash.index,
          pixels: Math.max(0, pixels),
          revision,
        },
        {source: 'user'}
      );
      resizePreview.value = result.ok ? result.candidate?.root : undefined;
    },
    drop() {
      resize(sash, Math.max(0, pixels), revision);
    },
    end() {
      resizePreview.value = undefined;
      resizingAxis.value = undefined;
      resizingBoundary.value = undefined;
      gesture = undefined;
    },
  });
}
/** Uses familiar arrow/Home keys on a focusable ARIA separator. */
function resizeKey(event: KeyboardEvent, sash: UnifiedSash): void {
  if (!props.frame.placement.can('resize', sash.nodeId)) return;
  const keys =
    sash.axis === 'x' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'];
  if (![...keys, 'Home'].includes(event.key)) return;
  event.preventDefault();
  const delta = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -10 : 10;
  if (event.key === 'Home')
    props.frame.placement.request({
      kind: 'resizeReset',
      nodeId: sash.nodeId,
      index: sash.index,
    });
  else resize(sash, sash.pixels + delta);
}
/** Restores focus to the invoking handle after closing the inline chooser. */
function closeChooser(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    chooser.value = undefined;
    event.preventDefault();
  }
}
onMounted(() => {
  observer = new ResizeObserver((entries) => {
    const entry = entries.find((entry) => entry.target === root.value);
    if (entry) {
      width.value = entry.contentRect.width;
      height.value = entry.contentRect.height;
    }
    measure();
  });
  observer.observe(root.value!);
  if (status.value) observer.observe(status.value);
  dockHosts.forEach((element) => observer!.observe(element));
  anchorHosts.forEach((element) => observer!.observe(element));
});
watch(
  () => props.frame.placement.root.value,
  () => {
    const active = document.activeElement;
    void nextTick(() => {
      measure();
      if (
        active instanceof HTMLElement &&
        active.isConnected &&
        root.value?.contains(active)
      )
        active.focus({preventScroll: true});
    });
  }
);
watch(chooser, (value) => {
  if (value) {
    chooserReturnFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : undefined;
    void nextTick(() =>
      chooserElement.value
        ?.querySelector<HTMLButtonElement>('button:not([disabled])')
        ?.focus()
    );
  } else if (chooserReturnFocus?.isConnected)
    chooserReturnFocus.focus({preventScroll: true});
});
watch(
  () => [
    props.frame.panels.items.value,
    props.frame.panels.allViews.value,
    props.frame.surfaces.docks.items.value,
    props.frame.surfaces.navigationBars.items.value,
  ],
  () => {
    const views = new Set(
      props.frame.panels.allViews.value.map((view) => view.id)
    );
    for (const id of viewHosts.keys()) if (!views.has(id)) viewHosts.delete(id);
    const docks = new Set(
      props.frame.surfaces.docks.items.value.map((dock) => dock.id)
    );
    for (const [id, element] of dockHosts) {
      if (docks.has(id)) continue;
      observer?.unobserve(element);
      dockHosts.delete(id);
      dockSizes.delete(id);
    }
    for (const [id, element] of anchorHosts) {
      const panelId = id.startsWith('content:')
        ? id.slice('content:'.length)
        : (JSON.parse(id) as string[])[1];
      if (props.frame.panels.get(panelId)) continue;
      observer?.unobserve(element);
      anchorHosts.delete(id);
      anchorRects.delete(id);
    }
    const registrations = new Set([
      'workspace',
      ...props.frame.panels.items.value.map((panel) =>
        key({kind: 'panel', id: panel.id})
      ),
      ...props.frame.surfaces.docks.items.value.map((dock) => key(dock.ref)),
      ...props.frame.surfaces.navigationBars.items.value.map((bar) =>
        key(bar.ref)
      ),
      ...externalBars.value.map(({node}) => nodeKey(node)),
    ]);
    for (const id of hosts.keys()) if (!registrations.has(id)) hosts.delete(id);
  },
  {flush: 'post'}
);
watch(
  () =>
    JSON.stringify([
      props.frame.placement.root.value,
      props.frame.placement.attachments.value,
      props.frame.placement.floating.value,
      props.frame.panels.items.value.map((panel) => [
        panel.id,
        panel.available.value,
        panel.visible.value,
      ]),
      props.frame.panels.allViews.value.map((view) => [
        view.id,
        view.available,
        view.visible,
      ]),
      props.frame.surfaces.docks.items.value.map((dock) => [
        dock.id,
        dock.available.value,
        dock.visible.value,
      ]),
      props.frame.surfaces.navigationBars.items.value.map((bar) => [
        bar.id,
        bar.available.value,
        bar.visible.value,
      ]),
      leaves.value.map(({node}) => [
        node.id,
        props.frame.placement.can('move', node.id),
        props.frame.placement.can('resize', node.id),
        props.frame.placement.can('reorder', node.id),
      ]),
      props.frame.placement.can('moveViews'),
      props.frame.placement.can('float'),
    ]),
  () => {
    gesture?.cancel();
    if (
      chooser.value &&
      (!leaves.value.some(({node}) => node.id === chooser.value) ||
        !props.frame.placement.can('move', chooser.value))
    )
      chooser.value = undefined;
  }
);
onBeforeUnmount(() => {
  gesture?.cancel();
  observer?.disconnect();
});
</script>

<template>
  <div
    ref="root"
    class="unified-layout"
    :data-density="frame.layout.density"
    :class="resizingAxis ? `unified-resizing-${resizingAxis}` : undefined"
  >
    <div
      ref="boundary"
      aria-hidden="true"
      :style="{
        position: 'sticky',
        top: 0,
        left: 0,
        width: '100%',
        height: `${Math.max(0, height - statusHeight - statusInsets.top - statusInsets.bottom)}px`,
        pointerEvents: 'none',
      }"
    ></div>
    <div
      v-for="leaf in leaves"
      :key="nodeKey(leaf.node)"
      :ref="(element) => host(hosts, nodeKey(leaf.node), element)"
      class="unified-layout-leaf"
      :data-layout-node="leaf.node.id"
      :class="{
        'unified-floating': leaf.node.id.startsWith('floating:'),
        'unified-attached': leaf.node.id.startsWith('attached:'),
      }"
      :style="
        unifiedRectStyle(
          floatingPreview?.id === leaf.node.id
            ? floatingPreview.rect
            : leaf.rect
        )
      "
    >
      <button
        v-if="
          leaf.node.kind === 'surface' &&
          leaf.node.surface.kind !== 'panel' &&
          frame.placement.can('move', leaf.node.id)
        "
        class="unified-surface-handle"
        type="button"
        :aria-label="`Move ${label(leaf.node)}`"
        @pointerdown="startMove($event, leaf.node.id)"
        @keydown="floatingKey($event, leaf.node.id)"
        @click="chooser = leaf.node.id"
        >⠿</button
      >
      <button
        v-if="
          leaf.node.id.startsWith('floating:') && frame.placement.can('resize')
        "
        type="button"
        class="unified-floating-resize"
        aria-label="Resize floating region"
        @pointerdown="startFloating($event, leaf.node.id, true)"
        @keydown="floatingKey($event, leaf.node.id, true)"
        >◢</button
      >
    </div>
    <div
      v-for="sash in geometry.sashes"
      :key="`${sash.nodeId}:${sash.index}`"
      v-show="frame.placement.can('resize', sash.nodeId)"
      class="unified-layout-sash resize-handle has-grip"
      :class="[
        `unified-sash-${sash.axis}`,
        sash.axis === 'x' ? 'vertical' : 'horizontal',
        {dragging: resizingBoundary === `${sash.nodeId}:${sash.index}`},
      ]"
      :style="unifiedRectStyle(sash)"
      role="separator"
      :tabindex="frame.placement.can('resize', sash.nodeId) ? 0 : -1"
      aria-label="Resize adjacent regions"
      :aria-orientation="sash.axis === 'x' ? 'vertical' : 'horizontal'"
      :aria-valuenow="sash.pixels"
      @pointerdown="
        frame.placement.can('resize', sash.nodeId) && startResize($event, sash)
      "
      @keydown="resizeKey($event, sash)"
      @dblclick="
        frame.placement.request({
          kind: 'resizeReset',
          nodeId: sash.nodeId,
          index: sash.index,
        })
      "
    />
    <div ref="parking" class="unified-parking" hidden></div>
    <Teleport v-if="parking" :to="target('workspace')"
      ><div class="unified-workspace"><slot name="workspace" /></div
    ></Teleport>
    <Teleport
      v-for="panel in frame.panels.items.value"
      v-if="parking"
      :key="key({kind: 'panel', id: panel.id})"
      :to="target(key({kind: 'panel', id: panel.id}))"
    >
      <UnifiedPanel
        :frame="frame"
        :panel="panel"
        :node-id="
          leaves.find(
            ({node}) =>
              node.kind === 'surface' &&
              node.surface.kind === 'panel' &&
              node.surface.id === panel.id
          )?.node.id ?? ''
        "
        :content-insets="contentInsets(panel.id)"
        :bar-insets="barInsets(panel.id)"
        @view-drag="startViewDrag"
        @move-key="
          floatingKey(
            $event,
            leaves.find(
              ({node}) =>
                node.kind === 'surface' &&
                node.surface.kind === 'panel' &&
                node.surface.id === panel.id
            )?.node.id ?? ''
          )
        "
        @content-host="anchorHost(`content:${panel.id}`, $event)"
        @bar-host="
          (id, element) =>
            anchorHost(JSON.stringify(['localbar', panel.id, id]), element)
        "
        :external-bars="
          externalBars
            .filter((bar) => bar.panelId === panel.id)
            .map((bar) => bar.barId)
        "
        @move="
          startMove(
            $event,
            leaves.find(
              ({node}) =>
                node.kind === 'surface' &&
                node.surface.kind === 'panel' &&
                node.surface.id === panel.id
            )?.node.id ?? ''
          )
        "
        @customize="
          chooser = leaves.find(
            ({node}) =>
              node.kind === 'surface' &&
              node.surface.kind === 'panel' &&
              node.surface.id === panel.id
          )?.node.id
        "
      >
        <UnifiedViewSections
          v-for="view in panel.views.value.filter(
            (item) => item.id === panel.selectedViewId.value
          )"
          :key="view.id"
          :view="view"
          :panel="panel"
          :host="(id, element) => host(viewHosts, id, element)"
        />
        <p v-if="!panel.selectedViewId.value" class="unified-empty"
          >No view selected</p
        >
      </UnifiedPanel>
    </Teleport>
    <Teleport
      v-for="view in frame.panels.allViews.value"
      v-if="parking"
      :key="view.id"
      :to="viewTarget(view.id)"
      ><component :is="view.component" v-bind="view.props"
    /></Teleport>
    <Teleport
      v-for="entry in externalBars"
      v-if="parking"
      :key="nodeKey(entry.node)"
      :to="target(nodeKey(entry.node))"
      ><UnifiedPanelBar
        v-if="frame.panels.get(entry.panelId)?.bars.get(entry.barId)"
        :bar="frame.panels.get(entry.panelId)!.bars.get(entry.barId)!"
        :label="frame.panels.get(entry.panelId)!.label"
        :frame="frame"
        :panel-id="entry.panelId"
        @view-drag="startViewDrag"
    /></Teleport>
    <Teleport
      v-for="dock in frame.surfaces.docks.items.value"
      v-if="parking"
      :key="key(dock.ref)"
      :to="target(key(dock.ref))"
      ><div
        :ref="(element) => dockHost(dock.id, element)"
        class="unified-dock-content"
        ><component :is="dock.component" v-bind="dock.props" /></div
    ></Teleport>
    <Teleport
      v-for="bar in frame.surfaces.navigationBars.items.value"
      v-if="parking"
      :key="key(bar.ref)"
      :to="target(key(bar.ref))"
      ><nav
        class="unified-navigation"
        :class="`unified-navigation-${bar.orientation.value}`"
        :data-size="bar.size.value"
        :aria-label="bar.label"
        :data-unified-navigation="bar.id"
        ><UnifiedNavigationItems
          :items="bar.items.value"
          :visible="(id) => !!bar.getItemState(id)?.visible"
          :enabled="(id) => bar.enabled(id)"
          :activate="(id) => bar.activate(id)"
          :display="bar.effectiveDisplay.value"
          :badge="
            (id) =>
              bar.getItemState(id)?.badgeVisible
                ? bar.getItemState(id)?.badge
                : undefined
          "
          :can-reorder="
            frame.placement.can(
              'reorder',
              frame.placement.nodeFor(bar.ref) ?? bar.id
            ) && bar.permissions.reorder !== false
          "
          @item-drag="(id, event) => startNavigationDrag(bar.id, id, event)"
          @item-key="(id, event) => navigationKey(bar.id, id, event)" /></nav
    ></Teleport>
    <div
      v-if="preview"
      class="unified-drop-preview"
      :style="unifiedRectStyle(preview.rect)"
    ></div>
    <div
      v-if="itemPreview"
      class="unified-item-preview"
      :style="unifiedRectStyle(itemPreview.rect)"
    ></div>
    <div
      v-if="navPreview"
      class="unified-item-preview"
      :style="unifiedRectStyle(navPreview.rect)"
    ></div>
    <section
      v-if="chooser"
      ref="chooserElement"
      class="unified-layout-chooser"
      role="dialog"
      aria-label="Move region"
      @keydown="closeChooser"
    >
      <label v-if="chosenDock" class="unified-drop-mode"
        >Dock drop behavior
        <select v-model="dockDropBehavior" aria-label="Dock drop behavior">
          <option value="split">Split beside a region</option>
          <option value="inside">Attach inside content</option>
          <option value="outside">Attach outside frame</option>
          <option value="overlay">Bounded overlay</option>
        </select>
      </label>
      <button
        v-if="frame.placement.can('float') && !chooser.startsWith('floating:')"
        type="button"
        @click="floatSurface(chooser)"
        >Float region</button
      >
      <button
        v-if="chooser.startsWith('floating:')"
        type="button"
        @click="dockFloating(chooser)"
        >Return to docked placement</button
      >
      <header
        ><strong>Move region</strong
        ><button
          type="button"
          aria-label="Close move options"
          @click="chooser = undefined"
          >×</button
        ></header
      >
      <template v-if="chosenDock && dockDropBehavior !== 'split'">
        <div v-for="anchor in attachmentTargets" :key="anchor.id">
          <span>{{ anchor.label }}</span>
          <button
            v-for="edge in edges"
            :key="edge"
            type="button"
            :disabled="
              !frame.placement.preview(
                attachmentOperation(chosenDock.ref, anchor.target, edge),
                {source: 'user'}
              ).ok
            "
            @click="attachDock(anchor.target, edge)"
            >{{ edge }}</button
          >
        </div>
      </template>
      <template
        v-for="leaf in !chosenDock || dockDropBehavior === 'split'
          ? leaves
          : []"
        :key="leaf.node.id"
        ><div v-if="leaf.node.id !== chooser"
          ><button
            v-for="side in sides"
            :key="side.side"
            type="button"
            :disabled="
              !frame.placement.preview(
                moveOperation(chooser, leaf.node.id, side.side),
                {source: 'user'}
              ).ok
            "
            @click="move(chooser, leaf.node.id, side.side)"
            >{{ side.label }} {{ label(leaf.node) }}</button
          ></div
        ></template
      >
    </section>
    <span class="unified-announcement" role="status">{{ message }}</span>
    <div
      v-if="$slots.status"
      ref="status"
      class="unified-status"
      :style="{bottom: `${statusInsets.bottom}px`}"
      ><slot name="status"
    /></div>
  </div>
</template>
