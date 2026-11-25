<script setup lang="ts">
import {computed, inject, ref} from 'vue';
import FrameIcon from '../../../components/data-display/FrameIcon.vue';
import {viewerChromeKey} from './viewerChrome';

defineProps<{label: string}>();

const zoom = ref(1);
const actions = inject(viewerChromeKey)?.actions;
const minZoom = 0.25;
const zoomStep = 0.25;
const maxZoom = 8;
const position = ref({x: 0, y: 0});
const stage = ref<HTMLElement>();
const drag = ref<{id: number; x: number; y: number}>();
const transform = computed(() => {
  const {x, y} = position.value;
  return `translate(${x}px, ${y}px) scale(${zoom.value})`;
});

function setZoom(value: number, x = 0, y = 0) {
  const next = Math.min(maxZoom, Math.max(minZoom, value));
  if (next === zoom.value) return;
  const ratio = next / zoom.value;
  position.value = {
    x: x + (position.value.x - x) * ratio,
    y: y + (position.value.y - y) * ratio,
  };
  zoom.value = next;
}

function reset() {
  position.value = {x: 0, y: 0};
  zoom.value = 1;
}

function zoomWithWheel(event: WheelEvent) {
  const element = stage.value;
  if (!element || event.ctrlKey || event.metaKey || !event.deltaY) return;
  event.preventDefault();
  const rect = element.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const unit =
    event.deltaMode === 1
      ? 16
      : event.deltaMode === 2
        ? element.clientHeight
        : 1;
  const factor = Math.exp(-event.deltaY * unit * 0.002);
  const x =
    ((event.clientX - rect.left) / rect.width - 0.5) * element.clientWidth;
  const y =
    ((event.clientY - rect.top) / rect.height - 0.5) * element.clientHeight;
  setZoom(zoom.value * factor, x, y);
}

function startPan(event: PointerEvent) {
  const element = stage.value;
  if (!element || drag.value || event.button !== 0) return;
  element.focus({preventScroll: true});
  element.setPointerCapture(event.pointerId);
  drag.value = {id: event.pointerId, x: event.clientX, y: event.clientY};
}

function movePan(event: PointerEvent) {
  const element = stage.value;
  const pointer = drag.value;
  if (!element || pointer?.id !== event.pointerId) return;
  const rect = element.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  position.value = {
    x:
      position.value.x +
      ((event.clientX - pointer.x) * element.clientWidth) / rect.width,
    y:
      position.value.y +
      ((event.clientY - pointer.y) * element.clientHeight) / rect.height,
  };
  drag.value = {id: pointer.id, x: event.clientX, y: event.clientY};
}

function endPan(event: PointerEvent) {
  if (event.pointerId === drag.value?.id) drag.value = undefined;
}

const arrowOffsets: Readonly<Partial<Record<string, {x: number; y: number}>>> =
  {
    ArrowLeft: {x: -32, y: 0},
    ArrowRight: {x: 32, y: 0},
    ArrowUp: {x: 0, y: -32},
    ArrowDown: {x: 0, y: 32},
  };

function handleKey(event: KeyboardEvent) {
  if (event.ctrlKey || event.altKey || event.metaKey) return;
  const step = arrowOffsets[event.key];
  if (step) {
    position.value = {
      x: position.value.x + step.x,
      y: position.value.y + step.y,
    };
  } else if (event.key === '+' || event.key === '=') {
    setZoom(zoom.value + zoomStep);
  } else if (event.key === '-') {
    setZoom(zoom.value - zoomStep);
  } else if (event.key === '0') {
    reset();
  } else {
    return;
  }
  event.preventDefault();
}
</script>

<template>
  <div class="frame-viewer-surface">
    <Teleport :to="actions ?? 'body'" :disabled="!actions">
      <div
        class="frame-viewer-toolbar frame-viewer-control-row"
        role="group"
        aria-label="Document controls"
      >
        <button
          type="button"
          class="frame-viewer-button frame-viewer-control-surface frame-viewer-icon-button"
          :class="{'frame-overlay-surface': actions}"
          aria-label="Zoom out"
          :disabled="zoom <= minZoom"
          @click="setZoom(zoom - zoomStep)"
          ><FrameIcon name="remove" :size="14"
        /></button>
        <button
          type="button"
          class="frame-viewer-button frame-viewer-control-surface frame-viewer-zoom"
          :class="{'frame-overlay-surface': actions}"
          aria-label="Actual size"
          :aria-description="`Current zoom ${Math.round(zoom * 100)}%`"
          title="Reset to actual size"
          @click="reset"
          >{{ Math.round(zoom * 100) }}%</button
        >
        <button
          type="button"
          class="frame-viewer-button frame-viewer-control-surface frame-viewer-icon-button"
          :class="{'frame-overlay-surface': actions}"
          aria-label="Zoom in"
          :disabled="zoom >= maxZoom"
          @click="setZoom(zoom + zoomStep)"
          ><FrameIcon name="add" :size="14"
        /></button>
      </div>
    </Teleport>
    <div
      ref="stage"
      class="frame-viewer-canvas"
      :class="{'frame-viewer-panning': drag}"
      tabindex="0"
      role="region"
      :aria-label="label"
      @wheel="zoomWithWheel"
      @keydown="handleKey"
      @pointerdown="startPan"
      @pointermove="movePan"
      @pointerup="endPan"
      @pointercancel="endPan"
      @lostpointercapture="endPan"
    >
      <div class="frame-viewer-artwork" :style="{transform}">
        <slot />
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.frame-viewer-surface {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.frame-viewer-canvas {
  position: relative;
  display: grid;
  flex: 1;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  place-items: center;
  min-height: 0;
  overflow: hidden;
  touch-action: none;
  user-select: none;
  cursor: grab;
}

.frame-viewer-canvas:focus-visible {
  outline-offset: -2px;
}

.frame-viewer-panning {
  cursor: grabbing;
}

.frame-viewer-artwork {
  width: max-content;
  grid-area: 1 / 1;
}

.frame-viewer-zoom {
  min-inline-size: 6ch;
  font-variant-numeric: tabular-nums;
}
</style>
