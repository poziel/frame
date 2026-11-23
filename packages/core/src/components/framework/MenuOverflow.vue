<script setup lang="ts">
import {
  computed,
  defineComponent,
  markRaw,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowReactive,
  useId,
  useSlots,
  watchEffect,
  watch,
} from 'vue';
import {
  DropdownMenuRoot,
  DropdownMenuTrigger,
  DropdownMenuPortal,
} from 'reka-ui';
import type {MenuItem, MenuCustomItem} from '../../framework/views/menuItems';
import type {BarDisplay} from '../../framework/layout/barTypes';
import {useOverlayBoundary} from '../overlays/overlays';
import {MenuCustomPool} from './menuCustomPool';
import MenuItemsContent from './MenuItemsContent.vue';
import MenuDropdownContent from './MenuDropdownContent.vue';
import FrameIcon from '../data-display/FrameIcon.vue';
import FrameControlTooltip from '../overlays/FrameControlTooltip.vue';

const props = defineProps<{
  /** Original controller tree; overflow never changes registration ownership. */
  items: readonly MenuItem[];
  /** Host presentation and permission gates. */
  visible: (id: string) => boolean;
  /** Effective activation gate. */
  enabled: (id: string) => boolean;
  /** Original controller activation path. */
  activate: (id: string) => unknown;
  /** Root label presentation. */
  display: BarDisplay;
  /** Side menus retain their ordinary scrolling presentation. */
  overflowEnabled?: boolean;
  /** Accessible name for the overflow control. */
  label: string;
  /** Original activity projection. */
  activeState?: (id: string) => boolean;
  /** Original badge projection. */
  badge?: (id: string) => string | number | undefined;
  /** Owned collision boundary. */
  boundary?: HTMLElement;
  /** Side navigation popup direction. */
  dropdownSide?: 'left' | 'right' | 'bottom';
  /** Side navigation rail reference. */
  dropdownRail?: HTMLElement;
  /** Shows side navigation descendants in flow instead of in a popup. */
  inlineSubmenus?: boolean;
  /** Allows the mouse to open a side navigation category. */
  hoverSubmenus?: boolean;
  /** Legacy slot is visible only in its original presentation. */
  legacyVisible?: boolean;
}>();
defineSlots<{default?(): unknown}>();
const slots = useSlots();
const legacyId = `frame-menu-slot-${useId()}`;
const legacy: MenuCustomItem = {
  id: legacyId,
  type: 'custom',
  label: 'Additional header content',
  component: markRaw(defineComponent({setup: () => () => slots.default?.()})),
};
const allItems = computed(() => [...props.items, legacy]);
const root = ref<HTMLElement>();
const measurement = ref<HTMLElement>();
const parking = ref<HTMLElement>();
const moreTarget = ref<HTMLElement>();
const moreMeasurement = ref<HTMLElement>();
const open = ref(false);
const overflowIds = ref(new Set<string>());
const widths = shallowReactive(new Map<string, number>());
const pool = new MenuCustomPool();
const {target} = useOverlayBoundary();
let observer: ResizeObserver | undefined;
let animation = 0;
let disposed = false;
const customRefs = new Map<string, (element: unknown) => void>();
const customNodes = new Map<string, HTMLElement>();
/** Stable refs observe the real custom instance, never a measurement clone. */
function customRef(id: string): (element: unknown) => void {
  let capture = customRefs.get(id);
  if (!capture) {
    capture = (element) => {
      const previous = customNodes.get(id);
      if (previous) observer?.unobserve(previous);
      if (element instanceof HTMLElement) {
        customNodes.set(id, element);
        observer?.observe(element);
      } else customNodes.delete(id);
      schedule();
    };
    customRefs.set(id, capture);
  }
  return capture;
}
/** Reuses the owner's visibility for descendants and the compatibility slot. */
function visible(id: string): boolean {
  return id === legacyId
    ? props.legacyVisible !== false && !!slots.default
    : props.visible(id);
}
/** Compatibility slots are host content rather than controller registrations. */
function enabled(id: string): boolean {
  return id === legacyId ? props.legacyVisible !== false : props.enabled(id);
}
const customItems = computed(() =>
  allItems.value.filter(
    (item): item is MenuCustomItem => item.type === 'custom'
  )
);
watch(
  customItems,
  (items) => {
    const ids = new Set(items.map((item) => item.id));
    for (const id of pool.initialized)
      if (!ids.has(id)) {
        pool.initialized.delete(id);
        pool.targets.delete(id);
        widths.delete(id);
        customRefs.delete(id);
        const node = customNodes.get(id);
        if (node) observer?.unobserve(node);
        customNodes.delete(id);
      }
  },
  {flush: 'sync'}
);
const overflowItems = computed(() => {
  const items = allItems.value.filter(
    (item) => overflowIds.value.has(item.id) && visible(item.id)
  );
  while (items[0]?.type === 'separator') items.shift();
  while (
    items.length &&
    ['separator', 'title'].includes(items[items.length - 1].type)
  )
    items.pop();
  return items;
});
/** Defers geometry writes outside ResizeObserver delivery. */
function schedule(): void {
  if (!animation && !disposed) animation = requestAnimationFrame(measure);
}
/** Keeps a complete ordered prefix and reserves one square More control. */
function measure(): void {
  animation = 0;
  if (!root.value || !measurement.value) return;
  for (const [id, element] of customNodes) {
    const width = element.getBoundingClientRect().width;
    const scale =
      root.value.getBoundingClientRect().width / root.value.offsetWidth || 1;
    if (width > 0 && Math.abs((widths.get(id) ?? -1) - width / scale) > 0.25)
      widths.set(id, width / scale);
  }
  const next = new Set<string>();
  if (props.overflowEnabled && root.value.clientWidth) {
    const style = getComputedStyle(root.value);
    const available =
      root.value.clientWidth -
      parseFloat(style.paddingLeft) -
      parseFloat(style.paddingRight);
    const gap = parseFloat(style.columnGap) || 0;
    const entries = allItems.value.filter((item) => visible(item.id));
    const nodes = [...measurement.value.children] as HTMLElement[];
    const sizes = entries.map(
      (item) =>
        nodes
          .find((node) => node.dataset.menuMeasure === item.id)
          ?.getBoundingClientRect().width ?? 0
    );
    const scale =
      root.value.getBoundingClientRect().width / root.value.offsetWidth || 1;
    const natural = sizes.map((size) => size / scale);
    const total =
      natural.reduce((sum, size) => sum + size, 0) +
      gap * Math.max(0, entries.length - 1);
    if (total > available + 0.5) {
      const more = moreMeasurement.value?.offsetWidth || 36;
      let used = 0;
      let count = 0;
      for (const size of natural) {
        if (used + size + gap * (count + 1) + more > available + 0.5) break;
        used += size;
        count++;
      }
      while (
        count > 0 &&
        ['separator', 'title'].includes(entries[count - 1].type)
      )
        count--;
      for (const item of entries.slice(count)) next.add(item.id);
    }
  }
  if ([...next].join('\0') !== [...overflowIds.value].join('\0')) {
    const focused = document.activeElement;
    const focusedItem =
      focused instanceof HTMLElement && root.value.contains(focused)
        ? focused.closest<HTMLElement>('[data-menu-item]')?.dataset.menuItem
        : undefined;
    const restore =
      open.value ||
      focused === moreTarget.value ||
      (focusedItem && next.has(focusedItem));
    open.value = false;
    overflowIds.value = next;
    if (restore)
      void nextTick(() => {
        if (overflowItems.value.length) moreTarget.value?.focus();
        else
          root.value
            ?.querySelector<HTMLElement>(
              'button:not(:disabled), a[href], input:not(:disabled)'
            )
            ?.focus();
      });
  }
}
watchEffect(() => {
  // Track callback-backed reactive visibility, display, labels and badges too.
  props.display;
  props.overflowEnabled;
  for (const item of allItems.value) {
    visible(item.id);
    item.label;
    props.badge?.(item.id);
  }
  void nextTick(schedule);
});
onMounted(() => {
  observer = new ResizeObserver(schedule);
  if (root.value) observer.observe(root.value);
  if (measurement.value) observer.observe(measurement.value);
  for (const element of customNodes.values()) observer.observe(element);
  void document.fonts.ready.then(schedule);
  schedule();
});
onBeforeUnmount(() => {
  disposed = true;
  observer?.disconnect();
  cancelAnimationFrame(animation);
});
</script>

<template>
  <div
    ref="root"
    class="frame-menu-overflow"
    :class="{'frame-menu-overflow-enabled': overflowEnabled}"
  >
    <MenuItemsContent
      :inline-submenus="inlineSubmenus"
      :hover-submenus="hoverSubmenus"
      :items="allItems"
      :visible="(id) => visible(id) && !overflowIds.has(id)"
      :enabled="enabled"
      :activate="activate"
      :display="display"
      :badge="badge"
      :active-state="activeState"
      :boundary="boundary"
      :dropdown-side="dropdownSide"
      :dropdown-rail="dropdownRail"
      :custom-pool="pool"
    />
    <DropdownMenuRoot v-model:open="open">
      <FrameControlTooltip
        :tooltip="overflowItems.length ? label : false"
        v-slot="{describedby}"
      >
        <DropdownMenuTrigger as-child
          ><button
            v-show="overflowItems.length"
            ref="moreTarget"
            type="button"
            class="frame-bar-item frame-menu-more"
            :aria-label="label"
            :aria-describedby="describedby"
            :class="{
              'menu-item-active': overflowItems.some((item) =>
                activeState?.(item.id)
              ),
            }"
          >
            <span class="bar-icon-slot"
              ><FrameIcon name="ellipsis"
            /></span> </button
        ></DropdownMenuTrigger>
      </FrameControlTooltip>
      <DropdownMenuPortal :to="target"
        ><MenuDropdownContent :boundary="boundary" :trigger="moreTarget">
          <MenuItemsContent
            :items="overflowItems"
            :visible="visible"
            :enabled="enabled"
            :activate="activate"
            display="both"
            :badge="badge"
            :active-state="activeState"
            :boundary="boundary"
            :custom-pool="pool"
            menu
          /> </MenuDropdownContent
      ></DropdownMenuPortal>
    </DropdownMenuRoot>
    <div class="frame-menu-measurement-clip"
      ><div
        ref="measurement"
        class="frame-menu-measurement menu"
        :data-display="display"
        aria-hidden="true"
        inert
      >
        <MenuItemsContent
          :items="allItems"
          :visible="visible"
          :enabled="() => false"
          :activate="() => {}"
          :display="display"
          :badge="badge"
          :measure-widths="widths"
        />
        <button
          ref="moreMeasurement"
          type="button"
          class="frame-bar-item frame-menu-more"
          tabindex="-1"
          ><span class="bar-icon-slot"><FrameIcon name="ellipsis" /></span
        ></button> </div
    ></div>
    <div ref="parking" hidden />
    <template v-for="item in customItems" :key="item.id">
      <Teleport
        v-if="parking && pool.initialized.has(item.id)"
        :to="pool.targets.get(item.id) ?? parking"
      >
        <div :ref="customRef(item.id)" class="frame-menu-custom-instance"
          ><slot v-if="item.id === legacyId" /><component
            v-else
            :is="item.component"
            v-bind="item.props"
        /></div>
      </Teleport>
    </template>
  </div>
</template>

<style scoped lang="scss">
.frame-menu-overflow {
  position: relative;
}
.frame-menu-overflow-enabled {
  overflow: hidden;
}
.frame-menu-measurement {
  position: absolute;
  inset: 0 auto auto 0;
  width: max-content;
  max-width: none;
  visibility: hidden;
  pointer-events: none;
  justify-content: flex-start;
}
.frame-menu-measurement :deep(> hr) {
  width: 1px;
}
.frame-menu-measurement-clip {
  position: absolute;
  width: 0;
  height: 0;
  overflow: clip;
}
.frame-menu-custom-instance {
  display: inline-flex;
  align-items: center;
  width: max-content;
}
.frame-menu-more {
  flex: none;
  aspect-ratio: 1;
  justify-content: center;
}
.frame-menu-more.menu-item-active {
  /* Overflow reflects its current destination. @token --frame-accent @context */
  background: var(--frame-accent);
  /* Accessible foreground on selection. @token --frame-accent-foreground @context */
  color: var(--frame-accent-foreground);
}
</style>
