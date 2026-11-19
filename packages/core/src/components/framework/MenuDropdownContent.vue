<script setup lang="ts">
import {computed, ref} from 'vue';
import {DropdownMenuContent} from 'reka-ui';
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
}>();
defineSlots<{
  /** Shared menu entries with existing keyboard semantics. */ default?(): unknown;
}>();
const {target, layoutBounds} = useOverlayBoundary();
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
  if (!sideNavigation.value || !rail || !trigger) return undefined;
  return {
    contextElement: trigger,
    getBoundingClientRect() {
      const edge = rail.getBoundingClientRect();
      const row = trigger.getBoundingClientRect();
      return new DOMRect(edge.x, row.y, edge.width, row.height);
    },
  };
});
const content = ref<{$el: HTMLElement}>();
const surface = computed(() => {
  const element = content.value?.$el;
  return element instanceof HTMLElement
    ? (element.querySelector<HTMLElement>('[data-reka-menu-content]') ??
        element)
    : undefined;
});
</script>

<template>
  <DropdownMenuContent
    ref="content"
    class="menu-dropdown frame-overlay-surface frame-scroll-scope frame-scrollbar-host"
    :side="side ?? 'bottom'"
    align="start"
    :side-flip="!sideNavigation"
    :reference="reference"
    :side-offset="4"
    :collision-boundary="collisionBoundary"
    :collision-padding="8"
    :style="{
      minWidth: '0',
      width: 'max-content',
      maxWidth: `min(${Math.max(0, layoutBounds.width - 16)}px, calc(var(--reka-dropdown-menu-content-available-width) / var(--_frame-ui-zoom, 1)))`,
      maxHeight: `min(${Math.max(0, layoutBounds.height - 16)}px, calc(var(--reka-dropdown-menu-content-available-height) / var(--_frame-ui-zoom, 1)))`,
      overflow: 'auto',
    }"
    ><slot
  /></DropdownMenuContent>
  <OverlayScrollbars v-if="surface" :root="surface" />
</template>

<style scoped lang="scss">
.menu-dropdown :deep(:is(button, a)) {
  max-inline-size: 100%;
  white-space: normal;
  overflow-wrap: anywhere;
}
</style>
