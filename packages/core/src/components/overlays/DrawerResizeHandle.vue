<script setup lang="ts">
import {computed, inject, onBeforeUnmount} from 'vue';
import {PointerDrag} from '../../framework/layout/pointerDrag';
import {horizontalDrawer, type DrawerSide} from './drawer';
import {uiScaleKey} from './uiScale';

const props = defineProps<{
  side: DrawerSide;
  minimum: number;
  maximum: number;
}>();
const size = defineModel<number>({required: true});
const horizontal = computed(() => horizontalDrawer(props.side));
const sign = computed(() =>
  props.side === 'left' || props.side === 'top' ? 1 : -1
);
const scale = inject(uiScaleKey, undefined);
let cancel: (() => void) | undefined;

function resize(value: number) {
  size.value = Math.min(props.maximum, Math.max(props.minimum, value));
}

function onKey(event: KeyboardEvent) {
  const forward = horizontal.value ? 'ArrowRight' : 'ArrowDown';
  const backward = horizontal.value ? 'ArrowLeft' : 'ArrowUp';
  if (event.key === forward) resize(size.value + sign.value * 10);
  else if (event.key === backward) resize(size.value - sign.value * 10);
  else if (event.key === 'Home') resize(props.minimum);
  else if (event.key === 'End') resize(props.maximum);
  else return;
  event.preventDefault();
  event.stopPropagation();
}

function onPointerDown(event: PointerEvent) {
  if (event.button !== 0) return;
  event.preventDefault();
  const handle = event.currentTarget as HTMLElement;
  handle.focus();
  cancel?.();
  const initialSize = size.value;
  const coordinate = horizontal.value ? 'x' : 'y';
  const start = horizontal.value ? event.clientX : event.clientY;
  let committed = false;
  cancel = new PointerDrag(event, {
    scope: handle.parentElement ?? undefined,
    move(point) {
      resize(
        initialSize +
          ((point[coordinate] - start) / (scale?.value ?? 1)) * sign.value
      );
    },
    drop() {
      committed = true;
    },
    end() {
      if (!committed) resize(initialSize);
      cancel = undefined;
    },
  }).cancel;
}

onBeforeUnmount(() => cancel?.());
</script>

<template>
  <div
    class="frame-drawer-resize"
    role="separator"
    tabindex="0"
    aria-label="Resize drawer"
    :aria-orientation="horizontal ? 'vertical' : 'horizontal'"
    :aria-valuemin="Math.round(minimum)"
    :aria-valuemax="Math.round(maximum)"
    :aria-valuenow="Math.round(size)"
    :data-side="side"
    data-reka-swipe-ignore
    @pointerdown.stop="onPointerDown"
    @keydown="onKey"></div>
</template>

<style scoped lang="scss">
.frame-drawer-resize {
  position: absolute;
  z-index: 1;
  display: grid;
  place-items: center;
  touch-action: none;
}

.frame-drawer-resize::after {
  content: '';
  border-radius: 2px;
  /* Secondary foreground for the grip on a resizable edge. @token --frame-muted @context */
  background: var(--frame-muted);
  opacity: 0.55;
}

.frame-drawer-resize:focus-visible {
  /* Shared keyboard focus color. @token --frame-accent @context */
  outline: 1px solid var(--frame-accent);
  outline-offset: -1px;
}

.frame-drawer-resize:is([data-side='left'], [data-side='right']) {
  top: 0;
  bottom: 0;
  width: 8px;
  cursor: ew-resize;
}

.frame-drawer-resize:is([data-side='top'], [data-side='bottom']) {
  left: 0;
  right: 0;
  height: 8px;
  cursor: ns-resize;
}

.frame-drawer-resize[aria-orientation='vertical']::after {
  width: 2px;
  height: 24px;
}

.frame-drawer-resize[aria-orientation='horizontal']::after {
  width: 24px;
  height: 2px;
}

.frame-drawer-resize[data-side='left'] {
  right: 0;
}

.frame-drawer-resize[data-side='right'] {
  left: 0;
}

.frame-drawer-resize[data-side='top'] {
  bottom: 0;
}

.frame-drawer-resize[data-side='bottom'] {
  top: 0;
}
</style>
