<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  watch,
} from 'vue';
import type {PanelBar} from '../../framework/views/panelBar';
import type {Frame} from '../../framework/frame';
import type {FrameMenuItem} from '../navigation/generalMenu';
import FrameIconButton from '../actions/FrameIconButton.vue';
import FrameDropdownMenu from '../navigation/FrameDropdownMenu.vue';
import FrameContextMenu from '../navigation/FrameContextMenu.vue';
import BarItemContent from './BarItemContent.vue';
import BarSeparators from './BarSeparators.vue';
import './styles/bar-items.scss';
import './styles/panel-bars.scss';
import {runLayoutMoveMenu, type LayoutMoveMenu} from './layoutMoveMenu';

const props = defineProps<{
  /** Panel-owned selector; every bar shares its panel's selection. */
  bar: PanelBar;
  /** Accessible owning panel name. */
  label: string;
  /** Owning Frame gates optional user movement. */
  frame: Frame;
  /** Destination membership independent of bar orientation. */
  panelId: string;
  /** Host surface menu joins selector customization without another popup. */
  movementMenu?: () => LayoutMoveMenu | undefined;
}>();
const emit = defineEmits<{
  /** The item itself is the movement target, retaining the existing bar UI. */
  itemDrag: [id: string, event: PointerEvent];
}>();
const root = ref<HTMLElement>();
const measureRoot = ref<HTMLElement>();
const overflowAnchor = shallowRef<HTMLElement>();
const contextAnchor = shallowRef<HTMLElement>();
const point = ref({x: 0, y: 0});
const contextId = ref('');
const capturedMovementMenu = shallowRef<LayoutMoveMenu>();
const shownIds = ref<string[]>([]);
const horizontal = computed(() =>
  ['top', 'bottom'].includes(props.bar.edge.value)
);
const contentVisible = computed(
  () => props.frame.panels.get(props.panelId)?.visible.value ?? false
);
const shown = computed(() =>
  props.bar.items.value.filter((item) => shownIds.value.includes(item.id))
);
const hidden = computed(() =>
  props.bar.items.value.filter((item) => !shownIds.value.includes(item.id))
);
let observer: ResizeObserver | undefined;
let measurementFrame: number | undefined;
let disposed = false;
/** Reserves an overflow target and keeps the selected contribution in item. */
function measure(): void {
  if (!root.value || !measureRoot.value) return;
  const axis = horizontal.value ? 'width' : 'height';
  const style = getComputedStyle(root.value);
  const padding = horizontal.value
    ? parseFloat(style.paddingLeft) + parseFloat(style.paddingRight)
    : parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
  const budget =
    (horizontal.value ? root.value.clientWidth : root.value.clientHeight) -
    padding;
  const gap = parseFloat(getComputedStyle(measureRoot.value).gap) || 4;
  const sizes = new Map(
    [
      ...measureRoot.value.querySelectorAll<HTMLElement>('[data-measure-id]'),
    ].map((element) => [
      element.dataset.measureId!,
      element.getBoundingClientRect()[axis] + gap,
    ])
  );
  for (const separator of measureRoot.value.querySelectorAll<HTMLElement>(
    '[data-bar-separator-before]'
  )) {
    const before = separator.dataset.barSeparatorBefore!;
    sizes.set(
      before,
      (sizes.get(before) ?? 0) + separator.getBoundingClientRect()[axis]
    );
  }
  const items = props.bar.items.value;
  let remaining = budget;
  let ids = items.map((item) => item.id);
  if (ids.reduce((sum, id) => sum + (sizes.get(id) ?? 0), 0) - gap > budget) {
    remaining -= 30;
    ids = [];
    const active = items.find(
      (item) => item.id === props.bar.selectedItemId.value
    );
    const ordered = active
      ? [active, ...items.filter((item) => item !== active)]
      : items;
    for (const item of ordered) {
      const size = sizes.get(item.id) ?? 0;
      if (size <= remaining) {
        ids.push(item.id);
        remaining -= size;
      }
    }
  }
  if (JSON.stringify(ids) !== JSON.stringify(shownIds.value))
    shownIds.value = ids;
}
/** Defers size-dependent writes beyond the ResizeObserver notification cycle. */
function schedule(): void {
  if (disposed || measurementFrame !== undefined) return;
  measurementFrame = requestAnimationFrame(() => {
    measurementFrame = undefined;
    measure();
  });
}
watch(
  () => [
    props.bar.items.value,
    props.bar.display.value,
    props.bar.size.value,
    props.bar.edge.value,
    props.bar.separators.value,
    props.bar.selectedItemId.value,
    props.frame.theme.current.value,
  ],
  schedule,
  {deep: true, flush: 'post'}
);
onMounted(() => {
  observer = new ResizeObserver(schedule);
  if (root.value) observer.observe(root.value);
  if (measureRoot.value) observer.observe(measureRoot.value);
  schedule();
  void document.fonts?.ready.then(schedule);
});
onBeforeUnmount(() => {
  disposed = true;
  observer?.disconnect();
  if (measurementFrame !== undefined) cancelAnimationFrame(measurementFrame);
});
/** Uses the shared badge preference without duplicating host contribution data. */
function badge(id: string) {
  const state = props.bar.getItemState(id);
  return state?.badgeVisible ? state.badge : undefined;
}
/** Opens the existing themed context menu for a item, separator or bar. */
function openContext(event: MouseEvent | KeyboardEvent, id = ''): void {
  event.preventDefault();
  event.stopPropagation();
  contextId.value = id;
  capturedMovementMenu.value = props.movementMenu?.();
  contextAnchor.value = event.currentTarget as HTMLElement;
  const rect = contextAnchor.value.getBoundingClientRect();
  point.value = {
    x: 'clientX' in event ? event.clientX : rect.left,
    y: 'clientY' in event ? event.clientY : rect.bottom,
  };
  overflowAnchor.value = undefined;
}
/** Supports the native context-menu key without stealing ordinary navigation. */
function contextKey(event: KeyboardEvent, id = ''): void {
  if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10'))
    openContext(event, id);
}
const contextItems = computed<FrameMenuItem[]>(() => {
  const items: FrameMenuItem[] = [...(capturedMovementMenu.value?.items ?? [])];
  const item = props.frame.panels
    .get(props.panelId)
    ?.items.value.find((item) => item.id === contextId.value);
  const separator = props.bar.separators.value.find(
    (item) => item.id === contextId.value
  );
  if (item) {
    items.push(
      {id: 'hide', label: 'Hide'},
      {
        id: 'badge',
        label: 'Show Badge',
        checked: props.bar.getItemState(item.id)?.badgeVisible,
      }
    );
    items.push({
      id: 'move',
      label: 'Move To',
      disabled: !props.frame.placement.canInteract('contextMenu', 'moveItems'),
      children: props.frame.panels.items.value
        .filter((panel) => panel.id !== props.panelId)
        .map((panel) => ({
          id: `move:${panel.id}`,
          label: panel.label,
          disabled: !props.frame.panels.canRequestItemMove(item.id, {
            panelId: panel.id,
          }),
        })),
    });
    const siblings = props.frame.panels.get(props.panelId)!.items.value;
    const at = siblings.findIndex((candidate) => candidate.id === item.id);
    items.push(
      {
        id: 'earlier',
        label: 'Move Earlier',
        disabled:
          at <= 0 ||
          !props.frame.placement.canInteract('contextMenu', 'reorder'),
      },
      {
        id: 'later',
        label: 'Move Later',
        disabled:
          at >= siblings.length - 1 ||
          !props.frame.placement.canInteract('contextMenu', 'reorder'),
      }
    );
  }
  if (props.bar.allowAddSeparator.value)
    items.push({id: 'separator:add', label: 'Add Separator'});
  if (separator)
    items.push({
      id: 'separator:remove',
      label: 'Remove Separator',
      disabled: !separator.allowRemove,
    });
  if (items.length) items.push({id: 'items-divider', type: 'separator'});
  for (const item of props.frame.panels.get(props.panelId)?.items.value ?? [])
    items.push({
      id: `item:${item.id}`,
      label: item.label,
      checked: props.bar.getItemState(item.id)?.visible,
    });
  items.push(
    {id: 'settings-divider', type: 'separator'},
    {
      id: 'edge',
      label: 'Panel Bar Position',
      children: (['left', 'top', 'right', 'bottom'] as const).map((edge) => ({
        id: `edge:${edge}`,
        label: edge[0]!.toUpperCase() + edge.slice(1),
        checked: props.bar.edge.value === edge,
      })),
    },
    {
      id: 'size',
      label: 'Panel Bar Size',
      disabled: !props.bar.allowSizeChange,
      children: [
        {
          id: 'size:default',
          label: 'Default',
          checked: props.bar.size.value === 'default',
        },
        {
          id: 'size:compact',
          label: 'Compact',
          checked: props.bar.size.value === 'compact',
        },
      ],
    },
    {
      id: 'display',
      label: 'Panel Bar Display',
      disabled: !props.bar.allowDisplayChange,
      children: [
        {
          id: 'display:icons',
          label: 'Icons Only',
          checked: props.bar.display.value === 'icons',
        },
        {
          id: 'display:text',
          label: 'Text Only',
          checked: props.bar.display.value === 'text',
        },
        {
          id: 'display:both',
          label: 'Icons and Text',
          checked: props.bar.display.value === 'both',
        },
      ],
    }
  );
  return items;
});
/** Routes membership actions through current permissions at activation time. */
function choose(item: FrameMenuItem): void {
  if (item.type === 'separator' || item.disabled) return;
  if (
    capturedMovementMenu.value?.operations.has(item.id) ||
    capturedMovementMenu.value?.presentations?.has(item.id)
  ) {
    runLayoutMoveMenu(
      props.frame.placement,
      capturedMovementMenu.value,
      item.id
    );
    return;
  }
  const id = contextId.value;
  const state = props.bar.getItemState(id);
  if (item.id === 'hide') props.bar.setItemVisible(id, false);
  else if (item.id === 'badge')
    props.bar.setBadgeVisible(id, !state?.badgeVisible);
  else if (
    item.id.startsWith('move:') &&
    props.frame.placement.canInteract('contextMenu', 'moveItems')
  )
    props.frame.panels.requestItemMove(id, {panelId: item.id.slice(5)});
  else if (item.id === 'earlier' || item.id === 'later') {
    if (!props.frame.placement.canInteract('contextMenu', 'reorder')) return;
    const items = props.frame.panels.get(props.panelId)?.items.value ?? [];
    const at = items.findIndex((item) => item.id === id);
    props.frame.panels.requestItemMove(id, {
      panelId: props.panelId,
      before: items[at + (item.id === 'earlier' ? -1 : 2)]?.id,
    });
  } else if (item.id === 'separator:add')
    props.bar.addSeparator(state ? id : undefined);
  else if (item.id === 'separator:remove') props.bar.removeSeparator(id);
  else if (item.id.startsWith('item:')) {
    const itemId = item.id.slice(5);
    props.bar.setItemVisible(itemId, !props.bar.getItemState(itemId)?.visible);
  } else if (item.id.startsWith('edge:'))
    props.bar.setEdge(item.id.slice(5) as 'left' | 'right' | 'top' | 'bottom');
  else if (item.id.startsWith('size:'))
    props.bar.requestSize(item.id.slice(5) as 'default' | 'compact');
  else if (item.id.startsWith('display:'))
    props.bar.requestDisplay(item.id.slice(8) as 'icons' | 'text' | 'both');
  void nextTick(focusSelected);
}
/** Restores focus after overflow selection or context customization. */
function focusSelected(): void {
  (
    root.value?.querySelector<HTMLButtonElement>('[aria-pressed="true"]') ??
    root.value?.querySelector<HTMLButtonElement>(
      '[aria-label="More panel items"]'
    )
  )?.focus();
}
/** Uses orientation-aware arrows and Home/End across registered items. */
async function navigate(event: KeyboardEvent): Promise<void> {
  if (event.defaultPrevented) return;
  const keys = horizontal.value
    ? ['ArrowLeft', 'ArrowRight']
    : ['ArrowUp', 'ArrowDown'];
  if (![...keys, 'Home', 'End'].includes(event.key)) return;
  const items = props.bar.items.value;
  if (!items.length) return;
  event.preventDefault();
  const at = items.findIndex(
    (item) => item.id === props.bar.selectedItemId.value
  );
  const next =
    event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? items.length - 1
        : (at + (event.key === keys[0] ? -1 : 1) + items.length) % items.length;
  props.bar.select(items[next]!.id);
  await nextTick();
  measure();
  await nextTick();
  focusSelected();
}
const overflowItems = computed<FrameMenuItem[]>(() =>
  hidden.value.map((item) => ({
    id: item.id,
    label: item.label,
    checked: props.bar.selectedItemId.value === item.id,
  }))
);
</script>

<template>
  <nav
    v-if="bar.visible.value && bar.available.value"
    ref="root"
    class="frame-panel-bar panel-bar frame-unselectable"
    :class="{
      'panel-bar-horizontal': horizontal,
      'panel-bar-compact': bar.size.value === 'compact',
      [`panel-bar-display-${bar.display.value}`]: true,
      [`unified-bar-${bar.edge.value}`]: true,
    }"
    :data-size="bar.size.value"
    :data-panel-bar-id="bar.id"
    :data-frame-panel-id="panelId"
    :data-bar-axis="horizontal ? 'x' : 'y'"
    role="toolbar"
    :aria-label="`${label} items`"
    :aria-orientation="horizontal ? 'horizontal' : 'vertical'"
    @contextmenu="openContext($event)"
    @keydown.self="contextKey($event)"
  >
    <div
      class="panel-bar-items bar-drop-list"
      :data-bar-axis="horizontal ? 'x' : 'y'"
      @keydown="navigate"
    >
      <template v-for="(item, index) in shown" :key="item.id">
        <BarSeparators
          :items="bar.separators.value"
          :before="item.id"
          :can-move="frame.placement.can('reorder')"
          :move="
            (id, before) =>
              frame.placement.can('reorder') && bar.moveSeparator(id, before)
          "
          @context="openContext"
        />
        <span
          class="bar-drop-gap"
          :class="{'bar-drop-edge': index === 0}"
          :data-bar-drop-before="item.id"
          aria-hidden="true"
        />
        <span
          class="panel-bar-item"
          :data-panel-item-id="item.id"
          :data-frame-panel-id="panelId"
        >
          <FrameIconButton
            class="rail-button"
            :class="{
              selected: contentVisible && bar.selectedItemId.value === item.id,
            }"
            :label="item.label"
            :style="{
              color: item.titleColor,
              '--unified-item-icon-color': item.iconColor,
            }"
            :aria-pressed="
              contentVisible && bar.selectedItemId.value === item.id
            "
            :aria-expanded="
              contentVisible && bar.selectedItemId.value === item.id
            "
            :tabindex="bar.selectedItemId.value === item.id ? 0 : -1"
            :draggable="false"
            @pointerdown="emit('itemDrag', item.id, $event)"
            @contextmenu="openContext($event, item.id)"
            @keydown="contextKey($event, item.id)"
            @click="bar.activate(item.id)"
          >
            <BarItemContent
              :label="item.label"
              :icon="item.icon"
              :badge="badge(item.id)"
              :display="bar.display.value"
            />
          </FrameIconButton>
        </span>
      </template>
      <BarSeparators
        :items="bar.separators.value"
        :can-move="frame.placement.can('reorder')"
        :move="
          (id, before) =>
            frame.placement.can('reorder') && bar.moveSeparator(id, before)
        "
        @context="openContext"
      />
      <span
        class="bar-drop-gap bar-drop-edge"
        data-bar-drop-before=""
        aria-hidden="true"
      />
    </div>
    <FrameIconButton
      v-if="hidden.length"
      label="More panel items"
      icon="ellipsis"
      aria-haspopup="menu"
      :aria-expanded="!!overflowAnchor"
      @click="
        contextAnchor = undefined;
        overflowAnchor = overflowAnchor
          ? undefined
          : ($event.currentTarget as HTMLElement);
      "
    />
    <div ref="measureRoot" class="panel-bar-measure" aria-hidden="true" inert>
      <template v-for="item in bar.items.value" :key="item.id">
        <BarSeparators
          :items="bar.separators.value"
          :before="item.id"
          :move="() => false"
          measure
        />
        <button
          class="frame-button rail-button"
          :data-measure-id="item.id"
          tabindex="-1"
          ><BarItemContent
            :label="item.label"
            :icon="item.icon"
            :badge="badge(item.id)"
            :display="bar.display.value"
        /></button>
      </template>
      <BarSeparators
        :items="bar.separators.value"
        :move="() => false"
        measure
      />
    </div>
    <FrameDropdownMenu
      v-if="overflowAnchor && hidden.length"
      :anchor="overflowAnchor"
      :items="overflowItems"
      label="More panel items"
      @close="overflowAnchor = undefined"
      @select="
        bar.activate($event.id);
        nextTick(focusSelected);
      "
    />
    <FrameContextMenu
      v-if="contextAnchor"
      :anchor="contextAnchor"
      :point="point"
      :items="contextItems"
      label="Panel Bar"
      @close="contextAnchor = undefined"
      @select="choose"
    />
  </nav>
</template>

<style lang="scss">
.frame-panel-bar.panel-bar {
  width: auto;
  height: 100%;
  max-width: 100%;
  /* Inset around panel selector controls. @token --frame-view-rail-padding */
  --_frame-default-view-rail-padding-unified: calc(
    var(--frame-spacing-small) * var(--_frame-density-factor, 1)
  );
  padding: var(
    --frame-view-rail-padding,
    var(--_frame-default-view-rail-padding-unified)
  );
  /* Spacing between panel selector controls. @token --frame-view-rail-gap */
  --_frame-default-view-rail-gap-unified: calc(
    var(--frame-spacing-small) * var(--_frame-density-factor, 1)
  );
  gap: var(--frame-view-rail-gap, var(--_frame-default-view-rail-gap-unified));
  overflow: hidden;
}

.frame-panel-bar.panel-bar-horizontal {
  width: 100%;
  height: auto;
}

.frame-panel-bar.unified-bar-left {
  border-right: 1px solid var(--frame-line);
}

.frame-panel-bar.unified-bar-right {
  border-left: 1px solid var(--frame-line);
}

.frame-panel-bar.unified-bar-top {
  border-bottom: 1px solid var(--frame-line);
}

.frame-panel-bar.unified-bar-bottom {
  border-top: 1px solid var(--frame-line);
}

.frame-panel-bar .panel-bar-items {
  overflow: hidden;
}

.frame-panel-bar .panel-bar-measure {
  width: max-content;
  height: max-content;
}

.frame-panel-bar .panel-bar-item {
  display: inline-flex;
}

.frame-panel-bar .rail-button {
  touch-action: none;
}

.frame-panel-bar {
  /* Text size for panel selectors at default density. @token --frame-view-font-size */
  --_frame-default-view-font-size-unified: 14px;
  font-size: var(
    --frame-view-font-size,
    var(--_frame-default-view-font-size-unified)
  );
}

.frame-panel-bar[data-size='compact'] {
  /* Text size for compact shell selectors. @token --frame-view-compact-font-size */
  --_frame-default-view-compact-font-size-unified: 11px;
  font-size: var(
    --frame-view-compact-font-size,
    var(--_frame-default-view-compact-font-size-unified)
  );
}

.frame-panel-bar .bar-icon-slot {
  color: var(--unified-item-icon-color, inherit);
}
</style>
