<script setup lang="ts">
import {computed, ref, type VNode} from 'vue';
import {DropdownMenuContent, DropdownMenuSubContent} from 'reka-ui';
import {useOverlayBoundary} from '../overlays/overlays';
import OverlayScrollbars from '../layout/OverlayScrollbars.vue';

const props = defineProps<{
  /** Whole shell collision region, independent of movable body content. */
  boundary?: HTMLElement;
  /** Root menu placement; ordinary menus retain their below-trigger default. */
  side?: 'left' | 'right' | 'bottom';
  /** Protected rail whose edge must remain unobscured by a side popup. */
  rail?: HTMLElement;
  /** Trigger row supplies vertical alignment and scroll-parent observation. */
  trigger?: HTMLElement;
  /** Nested groups participate in the parent menu's keyboard focus model. */
  sub?: boolean;
  /** Pointer-opened menus preserve the user's current keyboard focus. */
  pointerOpened?: boolean;
}>();
defineEmits<{
  pointerenter: [event: PointerEvent];
  pointerleave: [event: PointerEvent];
}>();
defineSlots<{
  /** Shared menu entries with existing keyboard semantics. */ default?(): unknown;
}>();
const {target, layoutBounds} = useOverlayBoundary();
const maxWidth = computed(
  () =>
    `min(${Math.max(0, layoutBounds.value.width - 16)}px, calc(var(--reka-dropdown-menu-content-available-width) / var(--_frame-ui-zoom, 1)))`
);
const collisionBoundary = computed(
  () =>
    props.boundary ??
    (typeof target.value === 'string' ? undefined : target.value)
);
const sideNavigation = computed(
  () => props.side === 'left' || props.side === 'right'
);
const reference = computed(() => {
  const {rail, trigger} = props;
  if (props.sub || !trigger) return undefined;
  if (!sideNavigation.value || !rail) return trigger;
  return {
    contextElement: trigger,
    getBoundingClientRect() {
      const edge = rail.getBoundingClientRect();
      const row = trigger.getBoundingClientRect();
      return new DOMRect(edge.x, row.y, edge.width, row.height);
    },
  };
});
const surface = ref<HTMLElement>();
/** Reka's as-child slot replaces template refs, so capture the native vnode instead. */
function mountSurface(node: VNode): void {
  surface.value = node.el instanceof HTMLElement ? node.el : undefined;
}
/** Releases observers when Presence removes this exact popup node. */
function unmountSurface(node: VNode): void {
  if (surface.value === node.el) surface.value = undefined;
}
</script>

<template>
  <component
    :is="sub ? DropdownMenuSubContent : DropdownMenuContent"
    as-child
    class="menu-dropdown frame-menu-popup frame-overlay-surface frame-box-scope frame-scroll-scope frame-scrollbar-host"
    v-bind="sub ? {} : {side: side ?? 'bottom', align: 'start'}"
    :side-flip="!sideNavigation"
    :reference="reference"
    :side-offset="4"
    :collision-boundary="collisionBoundary"
    :collision-padding="8"
    @open-auto-focus="
      (event: Event) => {
        if (pointerOpened) event.preventDefault();
      }
    "
    @close-auto-focus="
      (event: Event) => {
        if (pointerOpened) event.preventDefault();
      }
    "
    :style="{
      minWidth: `min(240px, ${maxWidth})`,
      width: 'max-content',
      maxWidth,
      maxHeight: `min(${Math.max(0, layoutBounds.height - 16)}px, calc(var(--reka-dropdown-menu-content-available-height) / var(--_frame-ui-zoom, 1)))`,
      overflow: 'auto',
    }"
    ><div
      @pointerenter="$emit('pointerenter', $event)"
      @pointerleave="$emit('pointerleave', $event)"
      @vue:mounted="mountSurface"
      @vue:unmounted="unmountSurface"
      ><slot /></div
  ></component>
  <OverlayScrollbars v-if="surface" :root="surface" />
</template>

<style scoped lang="scss">
.menu-dropdown :deep(:is(button, a, .frame-menu-category)) {
  max-inline-size: 100%;
  white-space: normal;
  overflow-wrap: anywhere;
}
</style>
