<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowReactive,
  shallowRef,
  watch,
} from 'vue';
import type {Frame} from '../../framework/frame';
import type {
  LayoutNode,
  LayoutSurfaceRef,
} from '../../framework/layout/layoutTree';
import type {LayoutSplitSide} from '../../framework/layout/layoutTreeMove';
import type {
  PanelItemDefinition,
  PanelItemDestination,
} from '../../framework/views/panelTypes';
import type {
  PlacementOperation,
  PlacementAttachment,
  PlacementAnchor,
  PlacementEdge,
} from '../../framework/layout/placementLayout';
import {PointerDrag} from '../../framework/layout/pointerDrag';
import {useDragFeedback} from './useDragFeedback';
import {dragElementFromPoint} from '../../framework/layout/dragInteraction';
import type {LayoutDragSource} from '../../framework/layout/dragPreview';
import UnifiedDragPreview from './UnifiedDragPreview.vue';
import {
  unifiedGeometry,
  unifiedRectStyle,
  type UnifiedRect,
  type UnifiedSash,
} from './unifiedGeometry';
import UnifiedPanel from './UnifiedPanel.vue';
import UnifiedPanelBar from './UnifiedPanelBar.vue';
import UnifiedNavigationItems from './UnifiedNavigationItems.vue';
import UnifiedPanelItem from './UnifiedPanelItem.vue';
import './styles/unified-layout.scss';
import {
  projectCollapsedLayout,
  type CollapsedPanelBox,
} from './collapsedPanelGeometry';
import FrameContextMenu from '../navigation/FrameContextMenu.vue';
import type {FrameMenuItem} from '../navigation/generalMenu';
import {
  buildLayoutMoveMenu,
  addSurfacePresentation,
  runLayoutMoveMenu,
  type LayoutMoveMenu,
  type LayoutMoveTarget,
} from './layoutMoveMenu';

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
}>();
const root = ref<HTMLElement>();
const boundary = ref<HTMLElement>();
watch(boundary, (element) => emit('boundaryHost', element), {flush: 'post'});
const parking = ref<HTMLElement>();
const width = ref(0),
  height = ref(0);
const resizePreview = ref<LayoutNode>();
const resizingAxis = ref<'x' | 'y'>();
const resizingBoundary = ref<string>();
const hosts = shallowReactive(new Map<string, HTMLElement>());
const viewHosts = shallowReactive(new Map<string, HTMLElement>());
const fixedHosts = shallowReactive(new Map<string, HTMLElement>());
const fixedContent = computed(() =>
  props.frame.panels.allItems.value.flatMap((item) =>
    Object.entries(item.fixed ?? {}).map(([edge, content]) => ({
      id: item.id,
      edge,
      content: content!,
      key: JSON.stringify([item.id, edge]),
    }))
  )
);
const anchorHosts = new Map<string, HTMLElement>();
const anchorRects = shallowReactive(new Map<string, UnifiedRect>());
const dockSizes = shallowReactive(
  new Map<string, {width: number; height: number}>()
);
const dockHosts = new Map<string, HTMLElement>();
/** Intrinsic navigation measurements remain independent of split preferences. */
const navigationHosts = new Map<string, HTMLElement>();
const navigationSizes = shallowReactive(new Map<string, CollapsedPanelBox>());
/** Measures shell lanes without making header/footer DOM part of the layout. */
function shellLaneHeight(surface: LayoutSurfaceRef): number {
  if (surface.kind === 'dock') return dockSizes.get(surface.id)?.height ?? 48;
  if (surface.kind === 'navigationBar')
    return navigationSizes.get(surface.id)?.height ?? 32;
  return 240;
}
/** Boundary attachments occupy full-width lanes inside the content rectangle. */
function projectShellLanes(attachments: readonly PlacementAttachment[]) {
  const insets = {top: 0, bottom: 0};
  const leaves: {node: LayoutNode; rect: UnifiedRect}[] = [];
  if (!props.frame.panels.maximizedPanelId.value)
    for (const attachment of attachments) {
      const title = attachment.target.kind === 'titleBar';
      if (!title && attachment.target.kind !== 'statusBar') continue;
      if (!title && !props.frame.layout.statusBarVisible) continue;
      const node: LayoutNode = {
        id: 'attached:' + key(attachment.surface),
        kind: 'surface',
        surface: attachment.surface,
      };
      if (!visible(node)) continue;
      const extent = Math.min(
        shellLaneHeight(attachment.surface),
        Math.max(0, height.value - insets.top - insets.bottom)
      );
      const y = title ? insets.top : height.value - insets.bottom - extent;
      insets[title ? 'top' : 'bottom'] += extent;
      leaves.push({node, rect: {x: 0, y, width: width.value, height: extent}});
    }
  return {insets, leaves};
}
const shellLanes = computed(() =>
  projectShellLanes(props.frame.placement.attachments.value)
);
const shellInsets = computed(() => shellLanes.value.insets);

const dockDropBehavior = ref<'split' | 'inside' | 'outside' | 'overlay'>(
  'split'
);

const message = ref('');
const movementContext = shallowRef<{
  anchor: HTMLElement;
  point: {x: number; y: number};
  menu: LayoutMoveMenu;
}>();
/** Placement operations retain cloneable plain data until the transactional drop. */
const preview = shallowRef<{
  operation: PlacementOperation;
  rect: UnifiedRect;
}>();
const floatingPreview = ref<{id: string; rect: UnifiedRect}>();
const itemPreview = ref<{
  rect: UnifiedRect;
  viewId: string;
  destination: PanelItemDestination;
}>();
const navPreview = ref<{
  rect: UnifiedRect;
  barId: string;
  id: string;
  before?: string;
}>();
let observer: ResizeObserver | undefined;
let gesture: PointerDrag | undefined;

/** Source feedback uses the same lifecycle as workspace-tab previews. */
const {feedback: dragFeedback, sourceFeedback} = useDragFeedback(
  props.frame.placement,
  (point) => localPoint(point.x, point.y)
);

/** Captures names and glyphs without cloning mounted content or controls. */
function surfaceFeedback(node: LayoutNode): LayoutDragSource | undefined {
  if (node.kind !== 'surface' && node.kind !== 'panelBar') return;
  const panelId =
    node.kind === 'panelBar'
      ? node.panelId
      : node.surface.kind === 'panel'
        ? node.surface.id
        : undefined;
  const panel = panelId ? props.frame.panels.get(panelId) : undefined;
  return {
    kind: node.kind === 'panelBar' ? 'panelBar' : node.surface.kind,
    id: node.kind === 'panelBar' ? node.barId : node.surface.id,
    label: label(node),
    icon: panel?.items.value.find(
      (item) => item.id === panel.selectedItemId.value
    )?.icon,
    panelId,
    barId: node.kind === 'panelBar' ? node.barId : undefined,
    items: panel
      ? Object.freeze(
          panel.items.value
            .filter(
              (item) => item.visible !== false && item.available !== false
            )
            .map((item) =>
              Object.freeze({id: item.id, label: item.label, icon: item.icon})
            )
        )
      : undefined,
  };
}

/** Encodes domain identity without relying on CSS selectors or host aliases. */
function key(surface: LayoutSurfaceRef): string {
  return JSON.stringify([surface.kind, surface.id]);
}
/** Stable retained-host identity for every leaf category. */
function nodeKey(node: LayoutNode): string {
  if (node.kind === 'workspace') return 'workspace';
  if (node.kind === 'surface') return key(node.surface);
  if (node.kind === 'panelBar')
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
  if (node.kind === 'panelBar') {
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
  if (node.surface.kind === 'panel') {
    const panel = props.frame.panels.get(node.surface.id);
    return !!(
      panel?.available.value &&
      (panel.visible.value ||
        panel.bars.items.value.some(
          (bar) =>
            bar.available.value &&
            bar.visible.value &&
            !isExternalBar(panel.id, bar.id)
        ))
    );
  }
  return !!(surface?.available.value && surface.visible.value);
}
/** Independent rails already reserve geometry outside the local panel frame. */
function isExternalBar(panelId: string, barId: string): boolean {
  function contains(node: LayoutNode): boolean {
    return node.kind === 'panelBar'
      ? node.panelId === panelId && node.barId === barId
      : node.kind === 'split' &&
          node.children.some((track) => contains(track.node));
  }
  return contains(props.frame.placement.root.value);
}
/** Collapsed content projects bars to a compact track; preferred sizes stay owned. */
function collapsedBox(node: LayoutNode): CollapsedPanelBox | null {
  if (node.kind === 'surface' && node.surface.kind === 'navigationBar')
    return visible(node)
      ? (navigationSizes.get(node.surface.id) ?? {width: 32, height: 32})
      : {width: 0, height: 0};
  if (node.kind !== 'surface' || node.surface.kind !== 'panel')
    return visible(node) ? null : {width: 0, height: 0};
  const panel = props.frame.panels.get(node.surface.id);
  if (!panel?.available.value) return {width: 0, height: 0};
  if (panel.visible.value) return null;
  const bars = panel.bars.items.value.filter(
    (bar) =>
      bar.available.value &&
      bar.visible.value &&
      !isExternalBar(panel.id, bar.id)
  );
  const extent = (axis: 'x' | 'y') => {
    const matching = bars.filter((bar) =>
      axis === 'x'
        ? ['left', 'right'].includes(bar.edge.value)
        : ['top', 'bottom'].includes(bar.edge.value)
    );
    return matching.length
      ? matching.reduce((sum, bar) => {
          const rect = anchorRects.get(
            JSON.stringify(['localbar', panel.id, bar.id])
          );
          return (
            sum +
            Math.max(28, rect ? (axis === 'x' ? rect.width : rect.height) : 38)
          );
        }, 2)
      : bars.length
        ? 40
        : 0;
  };
  return {width: extent('x'), height: extent('y')};
}
const presentation = computed(() =>
  projectCollapsedLayout(
    props.frame.placement.root.value,
    collapsedBox,
    spacing.value
  )
);
/** Floating collapse uses the same bar extents while preserving saved bounds. */
function collapsedFloat(node: LayoutNode, rect: UnifiedRect): UnifiedRect {
  if (node.kind === 'surface' && node.surface.kind === 'navigationBar') {
    const size = navigationSizes.get(node.surface.id);
    return size
      ? {
          ...rect,
          width: Math.min(width.value, size.width),
          height: Math.min(height.value, size.height),
        }
      : rect;
  }
  if (node.kind !== 'surface' || node.surface.kind !== 'panel') return rect;
  const panel = props.frame.panels.get(node.surface.id);
  const box = collapsedBox(node);
  if (!panel || !box) return rect;
  const bars = panel.bars.items.value.filter(
    (bar) =>
      bar.available.value &&
      bar.visible.value &&
      !isExternalBar(panel.id, bar.id)
  );
  return {
    ...rect,
    width: bars.some((bar) => ['left', 'right'].includes(bar.edge.value))
      ? Math.min(rect.width, box.width)
      : rect.width,
    height: bars.some((bar) => ['top', 'bottom'].includes(bar.edge.value))
      ? Math.min(rect.height, box.height)
      : rect.height,
  };
}
const spacing = computed(() => {
  void props.frame.theme.current.value;
  if (props.frame.layout.density === 'compact') return 0;
  const style = root.value ? getComputedStyle(root.value) : undefined;
  const value = parseFloat(
    style?.getPropertyValue('--frame-workbench-body-gap') ||
      style?.getPropertyValue('--frame-spacing-small') ||
      '4'
  );
  return (
    (Number.isFinite(value) && value >= 0 ? value : 4) *
    (props.frame.layout.density === 'comfortable' ? 1.5 : 1)
  );
});
/** Projects reserved content between the two inward shell boundaries. */
function reservedGeometry(tree: LayoutNode, insets = shellInsets.value) {
  const result = unifiedGeometry(
    tree,
    width.value,
    Math.max(0, height.value - insets.top - insets.bottom),
    visible,
    spacing.value,
    {horizontal: spacing.value, vertical: 0}
  );
  for (const leaf of result.leaves) {
    leaf.rect.y = Math.min(
      height.value - insets.bottom,
      leaf.rect.y + insets.top
    );
    leaf.rect.height = Math.max(
      0,
      Math.min(leaf.rect.height, height.value - insets.bottom - leaf.rect.y)
    );
  }
  for (const sash of result.sashes) sash.y += insets.top;
  return result;
}
const geometry = computed(() =>
  reservedGeometry(resizePreview.value ?? presentation.value.root)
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
    const intrinsic = collapsedFloat(node, floating.bounds);
    const w = Math.min(width.value, intrinsic.width),
      h = Math.min(height.value, intrinsic.height);
    result.push({
      node,
      rect: collapsedFloat(node, {
        x: Math.max(0, Math.min(width.value - w, floating.bounds.x)),
        y: Math.max(0, Math.min(height.value - h, floating.bounds.y)),
        width: w,
        height: h,
      }),
    });
  }
  result.push(
    ...shellLanes.value.leaves.map((leaf) => ({...leaf, rect: {...leaf.rect}}))
  );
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
    if (
      attachment.target.kind === 'titleBar' ||
      attachment.target.kind === 'statusBar'
    )
      continue;
    if (attachment.target.kind === 'panel') {
      const owner = props.frame.panels.get(attachment.target.id);
      if (!owner?.available.value || !owner.visible.value) continue;
    } else if (attachment.target.kind === 'navigationBar') {
      const owner = props.frame.surfaces.navigationBars.get(
        attachment.target.id
      );
      if (!owner?.available.value || !owner.visible.value) continue;
    } else if (attachment.target.kind === 'panelBar') {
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
          node.kind === 'panelBar' &&
          node.panelId === target.panelId &&
          node.barId === target.barId
      );
      if (!owner.visible.value && !external) continue;
    }
    const node: LayoutNode = {
      id: `attached:${key(attachment.surface)}`,
      kind: 'surface',
      surface: attachment.surface,
    };
    if (!visible(node)) continue;
    const anchor = result.find(({node: candidate}) => {
      if (attachment.target.kind === 'workspace')
        return candidate.kind === 'workspace';
      if (attachment.target.kind === 'panelBar')
        return (
          candidate.kind === 'panelBar' &&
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
      attachment.target.kind === 'panelBar'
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
    const extent = Math.min(
      horizontal ? (size?.height ?? 48) : (size?.width ?? 48),
      horizontal ? rect.height : rect.width
    );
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
  const maximized = props.frame.panels.maximizedPanelId.value;
  if (maximized) {
    let selected = result.find(
      ({node}) =>
        node.kind === 'surface' &&
        node.surface.kind === 'panel' &&
        node.surface.id === maximized
    );
    if (!selected) {
      const attachment = props.frame.placement.attachments.value.find(
        (entry) =>
          entry.surface.kind === 'panel' &&
          entry.surface.id === maximized &&
          (entry.target.kind === 'titleBar' ||
            entry.target.kind === 'statusBar')
      );
      if (attachment) {
        const node: LayoutNode = {
          id: 'attached:' + key(attachment.surface),
          kind: 'surface',
          surface: attachment.surface,
        };
        if (visible(node)) {
          selected = {
            node,
            rect: {x: 0, y: 0, width: width.value, height: height.value},
          };
          result.push(selected);
        }
      }
    }
    if (selected)
      selected.rect = {
        x: 0,
        y: 0,
        width: width.value,
        height: height.value,
      };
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
      attachment.target.kind !== 'panelBar' ||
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
    if (node.kind === 'panelBar')
      bars.push({panelId: node.panelId, barId: node.barId, node});
    if (node.kind === 'split')
      node.children.forEach(({node: child}) => visit(child));
  }
  visit(props.frame.placement.root.value);
  return bars;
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
    } else if (node.kind === 'panelBar')
      targets.push({
        id: node.id,
        label: label(node),
        target: {
          kind: 'panelBar',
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
          target: {kind: 'panelBar', panelId: panel.id, barId: bar.id},
          rect,
        });
    }
  }
  const strip = Math.min(24, height.value / 2);
  targets.push({
    id: 'title-anchor',
    label: 'Title bar',
    target: {kind: 'titleBar'},
    rect: {x: 0, y: 0, width: width.value, height: strip},
  });
  if (props.frame.layout.statusBarVisible)
    targets.push({
      id: 'status-anchor',
      label: 'Status bar',
      target: {kind: 'statusBar'},
      rect: {x: 0, y: height.value - strip, width: width.value, height: strip},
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
/** Measures retained navigation content without making its allocated track authoritative. */
function navigationHost(id: string, element: unknown): void {
  if (!(element instanceof HTMLElement) || navigationHosts.get(id) === element)
    return;
  const previous = navigationHosts.get(id);
  if (previous) observer?.unobserve(previous);
  navigationHosts.set(id, element);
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
  for (const [id, element] of navigationHosts) {
    if (parking.value?.contains(element) || !element.isConnected) continue;
    const style = getComputedStyle(element);
    const vertical = style.flexDirection === 'column';
    const children = [...element.children].map((child) =>
      localRect(child.getBoundingClientRect())
    );
    const gap =
      (parseFloat(vertical ? style.rowGap : style.columnGap) || 0) *
      Math.max(0, children.length - 1);
    const next = {
      width:
        (vertical
          ? Math.max(0, ...children.map((child) => child.width))
          : children.reduce((sum, child) => sum + child.width, gap)) +
        parseFloat(style.paddingLeft) +
        parseFloat(style.paddingRight),
      height:
        (vertical
          ? children.reduce((sum, child) => sum + child.height, gap)
          : Math.max(0, ...children.map((child) => child.height))) +
        parseFloat(style.paddingTop) +
        parseFloat(style.paddingBottom),
    };
    if (JSON.stringify(navigationSizes.get(id)) !== JSON.stringify(next))
      navigationSizes.set(id, next);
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
  view: Readonly<PanelItemDefinition>,
  id: string
): boolean {
  if (view.visible === false || view.available === false) return false;
  if (view.id === id) return true;
  if (view.children)
    return (
      !view.collapsed &&
      view.children.some((child) => selectedContains(child, id))
    );
  return view.id === id;
}
/** Finds retained panel content's current owning selection. */
function viewTarget(id: string): HTMLElement | undefined {
  const panel = props.frame.panels.getItemPanel(id);
  const selected = panel?.items.value.find(
    (view) => view.id === panel.selectedItemId.value
  );
  return panel &&
    selected &&
    selectedContains(selected, id) &&
    panel.visible.value &&
    panel.available.value
    ? (viewHosts.get(id) ?? parking.value)
    : parking.value;
}
/** Fixed components follow the same expanded ownership path as their main item. */
function fixedTarget(id: string, edge: string): HTMLElement | undefined {
  const panel = props.frame.panels.getItemPanel(id);
  const selected = panel?.items.value.find(
    (item) => item.id === panel.selectedItemId.value
  );
  return panel?.visible.value &&
    panel.available.value &&
    selected &&
    selectedContains(selected, id)
    ? (fixedHosts.get(JSON.stringify([id, edge])) ?? parking.value)
    : parking.value;
}
/** Label for keyboard destination choices, independent of physical location. */
function label(node: LayoutNode): string {
  if (node.kind === 'workspace') return 'Workspace';
  if (node.kind === 'surface') {
    if (node.surface.kind === 'panel')
      return props.frame.panels.get(node.surface.id)?.label ?? node.surface.id;
    return (
      (node.surface.kind === 'dock'
        ? props.frame.surfaces.docks.get(node.surface.id)?.label
        : props.frame.surfaces.navigationBars.get(node.surface.id)?.label) ??
      node.surface.id
    );
  }
  return node.kind === 'panelBar' ? `${node.panelId} selector` : node.id;
}
/** Builds one captured menu from visible regions and typed attachment anchors. */
function movementMenu(sourceId: string): LayoutMoveMenu | undefined {
  const source = leaves.value.find(({node}) => node.id === sourceId);
  if (source?.node.kind !== 'surface') return undefined;
  const targets: LayoutMoveTarget[] = leaves.value.map(({node}) => ({
    id: node.id,
    nodeId: node.id,
    label: label(node),
    anchor:
      node.kind === 'workspace'
        ? {kind: 'workspace'}
        : node.kind === 'panelBar'
          ? {kind: 'panelBar', panelId: node.panelId, barId: node.barId}
          : node.kind === 'surface' && node.surface.kind !== 'dock'
            ? {kind: node.surface.kind, id: node.surface.id}
            : undefined,
  }));
  for (const target of attachmentTargets.value) {
    if (
      !targets.some(
        (item) =>
          item.anchor &&
          JSON.stringify(item.anchor) === JSON.stringify(target.target)
      )
    )
      targets.push({id: target.id, label: target.label, anchor: target.target});
  }
  const preferred =
    reservedGeometry(props.frame.placement.root.value).leaves.find(
      ({node}) => node.id === sourceId
    )?.rect ?? source.rect;
  const menu = buildLayoutMoveMenu(
    props.frame.placement,
    {id: sourceId, surface: source.node.surface, bounds: preferred},
    targets
  );
  addSurfacePresentation(props.frame, source.node.surface, menu);
  return menu;
}
/** Opens the shared themed menu without changing placement or focus ownership. */
function openMovementMenu(
  event: MouseEvent | KeyboardEvent,
  sourceId: string
): void {
  const menu = movementMenu(sourceId);
  if (!menu?.items.length) return;
  event.preventDefault();
  event.stopPropagation();
  const anchor = event.currentTarget as HTMLElement;
  const bounds = anchor.getBoundingClientRect();
  movementContext.value = {
    anchor,
    point: {
      x: 'clientX' in event ? event.clientX : bounds.left,
      y: 'clientY' in event ? event.clientY : bounds.top,
    },
    menu,
  };
}
/** ContextMenu and Shift+F10 expose the same destination hierarchy. */
function movementKey(event: KeyboardEvent, sourceId: string): void {
  if (event.target !== event.currentTarget) return;
  if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10'))
    openMovementMenu(event, sourceId);
  else if (
    sourceId.startsWith('floating:') &&
    props.frame.placement.canInteract('drag', 'move', sourceId)
  )
    floatingKey(event, sourceId);
}
/** Rechecks the captured operation and reports stale or denied selections. */
function chooseMovement(item: FrameMenuItem): void {
  const menu = movementContext.value?.menu;
  if (!menu) return;
  const result = runLayoutMoveMenu(props.frame.placement, menu, item.id);
  if (result) message.value = result.ok ? 'Layout updated' : result.reason;
}
/** AnchoredMenu dismisses before emitting select; retain its capture that tick. */
function closeMovementMenu(): void {
  const opened = movementContext.value;
  void nextTick(() => {
    if (movementContext.value === opened) movementContext.value = undefined;
  });
}
/** Background/header dragging leaves contributed controls and text inputs usable. */
function surfacePointer(event: PointerEvent, node: LayoutNode): void {
  if (props.frame.panels.maximizedPanelId.value) return;
  if (event.button !== 0) return;
  if (
    node.kind !== 'surface' ||
    !props.frame.placement.canInteract('drag', 'move', node.id)
  )
    return;
  const target = event.target as HTMLElement;
  if (
    target.closest('.frame-content') !== root.value ||
    target.closest(
      'button,a,input,select,textarea,[contenteditable="true"],[data-unified-item-id]'
    )
  )
    return;
  if (node.surface.kind === 'panel' && !target.closest('.unified-item-header'))
    return;
  startMove(event, node.id);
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
  if (target?.kind === 'titleBar' || target?.kind === 'statusBar') {
    lane.height = Math.min(
      size?.height ?? 48,
      Math.max(
        0,
        height.value - shellInsets.value.top - shellInsets.value.bottom
      )
    );
    lane.y =
      target.kind === 'titleBar'
        ? shellInsets.value.top
        : height.value - shellInsets.value.bottom - lane.height;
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
/** Bounded floating gesture uses preview-only geometry until pointer release. */
function startFloating(event: PointerEvent, id: string, resizing = false): void {
  if (props.frame.panels.maximizedPanelId.value) return;
  const leaf = leaves.value.find(({node}) => node.id === id);
  if (!root.value || !leaf || leaf.node.kind !== 'surface') return;
  const surface = leaf.node.surface;
  if (!props.frame.placement.can(resizing ? 'resize' : 'move', surface.id))
    return;
  const floating = props.frame.placement.floating.value.find(
    (entry) => key(entry.surface) === key(surface)
  );
  if (!floating) return;
  const original = {...floating.bounds, x: leaf.rect.x, y: leaf.rect.y};
  const origin = localPoint(event.clientX, event.clientY);
  const revision = props.frame.placement.revision;
  gesture?.cancel();
  gesture = new PointerDrag(event, {
    scope: root.value,
    preview: resizing ? undefined : sourceFeedback(surfaceFeedback(leaf.node)),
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
              Math.min(width.value - leaf.rect.width, original.x + dx)
            ),
            y: Math.max(
              0,
              Math.min(height.value - leaf.rect.height, original.y + dy)
            ),
          };
      floatingPreview.value = {id, rect};
    },
    drop() {
      if (!floatingPreview.value) return;
      if (!resizing && !props.frame.placement.canInteract('drag', 'move', id))
        return;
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
  if (props.frame.panels.maximizedPanelId.value) return;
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
  const bounds = {...floating.bounds, x: leaf.rect.x, y: leaf.rect.y};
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
    bounds.x = Math.max(
      0,
      Math.min(width.value - leaf.rect.width, bounds.x + dx)
    );
    bounds.y = Math.max(
      0,
      Math.min(height.value - leaf.rect.height, bounds.y + dy)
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
/** Tracks exact instance-local targets with shared threshold and cancellation. */
function startMove(event: PointerEvent, sourceId: string): void {
  if (event.button !== 0) return;
  if (!props.frame.placement.canInteract('drag', 'move', sourceId)) return;
  const source = leaves.value.find(({node}) => node.id === sourceId)?.node;
  dockDropBehavior.value =
    source?.kind === 'surface' && source.surface.kind === 'dock'
      ? (props.frame.placement.attachments.value.find(
          (entry) => entry.surface.id === source.surface.id
        )?.placement ?? 'split')
      : 'split';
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
    preview: source ? sourceFeedback(surfaceFeedback(source)) : undefined,
    move(point) {
      preview.value = undefined;
      const {x, y} = localPoint(point.x, point.y);
      const shellTarget = attachmentTargets.value.find(
        ({target, rect}) =>
          (target.kind === 'titleBar' || target.kind === 'statusBar') &&
          x >= rect.x &&
          x <= rect.x + rect.width &&
          y >= rect.y &&
          y <= rect.y + rect.height
      );
      if (surface && shellTarget) {
        const title = shellTarget.target.kind === 'titleBar';
        const operation: PlacementOperation = {
          kind: 'place',
          surface,
          revision,
          placement: {
            mode: 'attached',
            target: shellTarget.target,
            edge: title ? 'bottom' : 'top',
            placement: 'outside',
            order:
              Math.max(
                -1,
                ...props.frame.placement.attachments.value.map(
                  (entry) => entry.order
                )
              ) + 1,
          },
        };
        const validation = props.frame.placement.preview(operation, {
          source: 'user',
        });
        if (validation.ok && validation.candidate) {
          const lane = projectShellLanes(
            validation.candidate.attachments
          ).leaves.find(
            ({node}) =>
              node.kind === 'surface' && key(node.surface) === key(surface)
          );
          if (lane) preview.value = {operation, rect: lane.rect};
        }
        return;
      }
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
      const solved = reservedGeometry(
        validated.candidate.root,
        projectShellLanes(validated.candidate.attachments).insets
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
      if (!props.frame.placement.canInteract('drag', 'move', sourceId)) return;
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
/** Direct item drags use only this Frame's visible panel targets. */
function startItemDrag(id: string, event: PointerEvent): void {
  if (event.button !== 0) return;
  if (
    !root.value ||
    !(
      props.frame.placement.canInteract('drag', 'moveItems') ||
      props.frame.placement.canInteract('drag', 'reorder')
    )
  )
    return;
  const source = props.frame.panels.getItem(id);
  if (!source) return;
  gesture?.cancel();
  gesture = new PointerDrag(event, {
    scope: root.value,
    preview: sourceFeedback({
      kind: 'panelItem',
      id,
      label: source.label,
      icon: source.icon,
      panelId: props.frame.panels.getItemPanel(id)?.id,
    }),
    move(point) {
      itemPreview.value = undefined;
      const hit = dragElementFromPoint(document, point.x, point.y);
      if (
        !(hit instanceof Element) ||
        hit.closest('.frame-content') !== root.value
      )
        return;
      const panelElement = hit.closest<HTMLElement>('[data-unified-panel-id]');
      const panelId = panelElement?.dataset.unifiedPanelId;
      if (!panelId) return;
      const panel = props.frame.panels.get(panelId);
      if (!panel?.available.value || !panel.visible.value) return;
      const item = hit.closest<HTMLElement>('[data-unified-item-id]');
      const targetId = item?.dataset.unifiedItemId;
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
      const index = panel.items.value.findIndex((view) => view.id === targetId);
      const before = targetId
        ? after
          ? panel.items.value[index + 1]?.id
          : targetId
        : undefined;
      const destination: PanelItemDestination = {panelId, before};
      if (!props.frame.panels.canRequestItemMove(id, destination)) return;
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
      if (!(
        props.frame.placement.canInteract('drag', 'moveItems') ||
        props.frame.placement.canInteract('drag', 'reorder')
      ))
        return;
      if (!candidate || props.frame.panels.getItem(id) !== source) return;
      const moved = props.frame.panels.requestItemMove(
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
  if (event.button !== 0) return;
  if (!root.value || !props.frame.placement.canInteract('drag', 'reorder'))
    return;
  const bar = props.frame.surfaces.navigationBars.get(barId);
  const source = bar?.find(id);
  if (!bar || !source || source.draggable === false) return;
  gesture?.cancel();
  gesture = new PointerDrag(event, {
    scope: root.value,
    preview: sourceFeedback({
      kind: 'navigationItem',
      id,
      barId,
      label: ('label' in source ? source.label : undefined) ?? id,
      icon: 'icon' in source ? source.icon : undefined,
    }),
    move(point) {
      navPreview.value = undefined;
      const hit = dragElementFromPoint(document, point.x, point.y);
      if (
        !(hit instanceof Element) ||
        hit.closest('.frame-content') !== root.value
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
      if (!props.frame.placement.canInteract('drag', 'reorder')) return;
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
    pairPixels: sash.pixels + sash.adjacentPixels,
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
          pairPixels: sash.pixels + sash.adjacentPixels,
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
  dockHosts.forEach((element) => observer!.observe(element));
  navigationHosts.forEach((element) => observer!.observe(element));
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
watch(
  () => [
    props.frame.panels.items.value,
    props.frame.panels.allItems.value,
    props.frame.surfaces.docks.items.value,
    props.frame.surfaces.navigationBars.items.value,
  ],
  () => {
    const items = new Set(
      props.frame.panels.allItems.value.map((view) => view.id)
    );
    for (const id of viewHosts.keys()) if (!items.has(id)) viewHosts.delete(id);
    for (const key of fixedHosts.keys())
      if (!fixedContent.value.some((region) => region.key === key))
        fixedHosts.delete(key);
    const docks = new Set(
      props.frame.surfaces.docks.items.value.map((dock) => dock.id)
    );
    for (const [id, element] of dockHosts) {
      if (docks.has(id)) continue;
      observer?.unobserve(element);
      dockHosts.delete(id);
      dockSizes.delete(id);
    }
    const navigation = new Set(
      props.frame.surfaces.navigationBars.items.value.map((bar) => bar.id)
    );
    for (const [id, element] of navigationHosts) {
      if (navigation.has(id)) continue;
      observer?.unobserve(element);
      navigationHosts.delete(id);
      navigationSizes.delete(id);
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
      props.frame.panels.allItems.value.map((view) => [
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
      props.frame.placement.can('moveItems'),
      props.frame.placement.can('float'),
      props.frame.placement.canInteract('drag'),
      props.frame.placement.canInteract('drag', 'moveItems'),
      props.frame.placement.canInteract('drag', 'reorder'),
      props.frame.placement.canInteract('contextMenu'),
    ]),
  () => {
    gesture?.cancel();
    if (
      movementContext.value &&
      (!leaves.value.some(
        ({node}) => node.id === movementContext.value?.menu.sourceId
      ) ||
        !props.frame.placement.canInteract(
          'contextMenu',
          'move',
          movementContext.value.menu.sourceId
        ))
    )
      movementContext.value = undefined;
  }
);
onBeforeUnmount(() => {
  gesture?.cancel();
  observer?.disconnect();
});
watch(
  () => [
    props.frame.theme.current.value,
    props.frame.layout.density,
    ...props.frame.surfaces.navigationBars.items.value.map((bar) => [
      bar.items.value,
      bar.effectiveDisplay.value,
      bar.size.value,
      bar.orientation.value,
      ...bar.items.value.map((item) => [
        item.label,
        bar.getItemState(item.id)?.visible,
        bar.getItemState(item.id)?.badge,
      ]),
    ]),
  ],
  () => {
    void nextTick(measure);
  },
  {flush: 'post'}
);
</script>

<template>
  <div
    ref="root"
    class="frame-content"
    :data-density="frame.layout.density"
    :class="resizingAxis ? `unified-resizing-${resizingAxis}` : undefined"
  >
    <div
      ref="boundary"
      class="unified-content-boundary"
      aria-hidden="true"
      :style="{
        top: shellInsets.top + 'px',
        height:
          Math.max(0, height - shellInsets.top - shellInsets.bottom) + 'px',
      }"
    ></div>
    <div
      v-for="leaf in leaves"
      :key="nodeKey(leaf.node)"
      :ref="(element) => host(hosts, nodeKey(leaf.node), element)"
      class="unified-layout-leaf"
      :data-layout-node="leaf.node.id"
      :inert="
        frame.panels.maximizedPanelId.value &&
        !(
          leaf.node.kind === 'surface' &&
          leaf.node.surface.kind === 'panel' &&
          leaf.node.surface.id === frame.panels.maximizedPanelId.value
        )
          ? true
          : undefined
      "
      :role="leaf.node.kind === 'surface' ? 'group' : undefined"
      :aria-label="leaf.node.kind === 'surface' ? label(leaf.node) : undefined"
      :data-surface-kind="
        leaf.node.kind === 'surface' ? leaf.node.surface.kind : undefined
      "
      :tabindex="
        frame.placement.canInteract('contextMenu', 'move', leaf.node.id) &&
        leaf.node.kind === 'surface'
          ? 0
          : undefined
      "
      @contextmenu="openMovementMenu($event, leaf.node.id)"
      @keydown="movementKey($event, leaf.node.id)"
      @pointerdown="surfacePointer($event, leaf.node)"
      :class="{
        'unified-floating': leaf.node.id.startsWith('floating:'),
        'unified-attached': leaf.node.id.startsWith('attached:'),
        'unified-maximized':
          leaf.node.kind === 'surface' &&
          leaf.node.surface.kind === 'panel' &&
          leaf.node.surface.id === frame.panels.maximizedPanelId.value,
        'unified-can-drag':
          !frame.panels.maximizedPanelId.value &&
          frame.placement.canInteract('drag', 'move', leaf.node.id),
      }"
      :style="
        unifiedRectStyle(
          floatingPreview?.id === leaf.node.id
            ? collapsedFloat(leaf.node, floatingPreview.rect)
            : leaf.rect
        )
      "
    >
      <button
        v-if="
          !frame.panels.maximizedPanelId.value &&
          leaf.node.id.startsWith('floating:') &&
          !(
            leaf.node.kind === 'surface' &&
            leaf.node.surface.kind === 'navigationBar'
          ) &&
          frame.placement.can('resize')
        "
        type="button"
        class="unified-floating-resize"
        aria-label="Resize floating region"
        @pointerdown="startFloating($event, leaf.node.id, true)"
        @keydown="floatingKey($event, leaf.node.id, true)"
      ></button>
    </div>
    <div
      v-for="sash in geometry.sashes"
      :key="`${sash.nodeId}:${sash.index}`"
      v-show="
        !frame.panels.maximizedPanelId.value &&
        !presentation.lockedSashes.has(`${sash.nodeId}:${sash.index}`) &&
        frame.placement.can('resize', sash.nodeId)
      "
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
        :movement-menu="
          () =>
            movementMenu(
              leaves.find(
                ({node}) =>
                  node.kind === 'surface' &&
                  node.surface.kind === 'panel' &&
                  node.surface.id === panel.id
              )?.node.id ?? ''
            )
        "
        :content-insets="panel.maximized.value ? {} : contentInsets(panel.id)"
        :bar-insets="panel.maximized.value ? {} : barInsets(panel.id)"
        @item-drag="startItemDrag"
        @content-host="anchorHost(`content:${panel.id}`, $event)"
        @bar-host="
          (id, element) =>
            anchorHost(JSON.stringify(['localbar', panel.id, id]), element)
        "
        :external-bars="
          panel.maximized.value
            ? []
            : externalBars
                .filter((bar) => bar.panelId === panel.id)
                .map((bar) => bar.barId)
        "
      >
        <UnifiedPanelItem
          v-for="view in panel.items.value.filter(
            (item) => item.id === panel.selectedItemId.value
          )"
          :key="view.id"
          :item="view"
          root
          :panel="panel"
          :host="(id, element) => host(viewHosts, id, element)"
          :fixed-host="
            (id, edge, element) =>
              host(fixedHosts, JSON.stringify([id, edge]), element)
          "
        />
        <p v-if="!panel.selectedItemId.value" class="unified-empty"
          >No view selected</p
        >
      </UnifiedPanel>
    </Teleport>
    <Teleport
      v-for="view in frame.panels.allItems.value"
      v-if="parking"
      :key="view.id"
      :to="viewTarget(view.id)"
      ><component
        v-if="view.component"
        :is="view.component"
        v-bind="view.props"
    /></Teleport>
    <Teleport
      v-for="region in fixedContent"
      v-if="parking"
      :key="region.key"
      :to="fixedTarget(region.id, region.edge)"
      ><component :is="region.content.component" v-bind="region.content.props"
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
        :movement-menu="
          () =>
            movementMenu(
              leaves.find(
                ({node}) =>
                  node.kind === 'surface' &&
                  node.surface.kind === 'panel' &&
                  node.surface.id === entry.panelId
              )?.node.id ?? ''
            )
        "
        @item-drag="startItemDrag"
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
        :ref="(element) => navigationHost(bar.id, element)"
        class="unified-navigation"
        :class="`unified-navigation-${bar.orientation.value}`"
        :data-size="bar.size.value"
        :aria-label="bar.label"
        :data-unified-navigation="bar.id"
        :data-justification="bar.justification.value"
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
            frame.placement.canInteract(
              'drag',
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
    <UnifiedDragPreview
      v-if="dragFeedback"
      :key="dragFeedback.key"
      :source="dragFeedback.source"
      :preview="dragFeedback.preview"
      :point="dragFeedback.point"
      :bounds="{
        x: root?.scrollLeft ?? 0,
        y: root?.scrollTop ?? 0,
        width,
        height,
      }"
    />
    <FrameContextMenu
      v-if="movementContext"
      :anchor="movementContext.anchor"
      :point="movementContext.point"
      :items="movementContext.menu.items"
      label="Move surface"
      @close="closeMovementMenu"
      @select="chooseMovement"
    />
    <span class="unified-announcement" role="status">{{ message }}</span>
  </div>
</template>

<style lang="scss">
.frame-content {
  position: relative;
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: auto;
  color: var(--frame-text);
  background: var(--frame-bg);
  font-family: var(--frame-font-body);
  font-size: var(--frame-font-size-body);
}

.unified-layout-leaf {
  position: absolute;
  min-width: 0;
  min-height: 0;
  overflow: auto;
}

.frame-content {
  --unified-surface-radius: var(--frame-panel-radius);
}

.frame-content[data-density='compact'] {
  --unified-surface-radius: 0px;
}

.unified-workspace {
  display: flex;
  flex-direction: column;
}

.unified-empty {
  padding: var(--frame-content-padding);
  color: var(--frame-muted);
}

.unified-layout-sash {
  position: absolute;
  z-index: 3;
  touch-action: none;
}

.unified-sash-x {
  cursor: col-resize;
}

.unified-sash-y {
  cursor: row-resize;
}

.unified-move-handle {
  cursor: grab;
  touch-action: none;
}

.unified-drop-preview {
  position: absolute;
  z-index: 8;
  pointer-events: none;
  background: color-mix(in srgb, var(--frame-accent) 25%, transparent);
  border: 2px solid var(--frame-accent);
  box-sizing: border-box;
}

.unified-announcement {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}

.unified-parking {
  display: none;
}

.unified-content-boundary {
  position: absolute;
  left: 0;
  width: 100%;
  pointer-events: none;
}

.unified-floating {
  z-index: 5;
  border: 1px solid var(--frame-line);
  box-shadow: var(--frame-overlay-shadow);
  background: var(--frame-bg);
}

.unified-attached {
  z-index: 6;
}

.unified-floating-resize {
  position: absolute;
  bottom: 0;
  right: 0;
  z-index: 8;
  cursor: nwse-resize;
  touch-action: none;
}

.unified-dock-content {
  display: flow-root;
  min-width: 0;
}

.unified-item-preview {
  position: absolute;
  z-index: 9;
  pointer-events: none;
  background: var(--frame-accent);
}

.frame-content.unified-resizing-x,
.frame-content.unified-resizing-x * {
  cursor: col-resize !important;
}

.frame-content.unified-resizing-y,
.frame-content.unified-resizing-y * {
  cursor: row-resize !important;
}

.unified-layout-leaf:focus-visible {
  outline: 1px solid var(--frame-accent);
  outline-offset: -1px;
}

.unified-floating-resize {
  width: 16px;
  height: 16px;
  padding: 0;
  border: 0;
  background: transparent;
}

.unified-layout-leaf.unified-maximized {
  z-index: 20;
}
</style>
