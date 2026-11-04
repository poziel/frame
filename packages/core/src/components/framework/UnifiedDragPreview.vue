<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, ref} from 'vue';
import DragPreviewContent from './DragPreviewContent.vue';
import type {
  LayoutDragSource,
  LayoutDragPreview,
} from '../../framework/layout/dragPreview';

const props = defineProps<{
  /** Captured source metadata for default and custom feedback. */
  source: Readonly<LayoutDragSource>;
  /** Host override resolved once when the drag activates. */
  preview: LayoutDragPreview;
  /** Pointer position in the owning shell's logical coordinates. */
  point: {x: number; y: number};
  /** Shell bounds keep the card visible at every edge. */
  bounds: {x: number; y: number; width: number; height: number};
}>();
const root = ref<HTMLElement>();
const size = ref({width: 0, height: 0});
let observer: ResizeObserver | undefined;
const position = computed(() => {
  const coordinate = (point: number, extent: number, limit: number) =>
    Math.max(
      0,
      Math.min(
        limit - extent,
        point + extent + 16 > limit ? point - extent - 16 : point + 16
      )
    );
  return {
    left: `${props.bounds.x + coordinate(props.point.x - props.bounds.x, size.value.width, props.bounds.width)}px`,
    top: `${props.bounds.y + coordinate(props.point.y - props.bounds.y, size.value.height, props.bounds.height)}px`,
  };
});
onMounted(() => {
  observer = new ResizeObserver(() => {
    if (root.value)
      size.value = {
        width: root.value.offsetWidth,
        height: root.value.offsetHeight,
      };
  });
  if (root.value) observer.observe(root.value);
});
onBeforeUnmount(() => observer?.disconnect());
</script>

<template>
  <div
    ref="root"
    class="unified-drag-preview"
    :style="position"
    aria-hidden="true"
    inert
  >
    <DragPreviewContent :source="source" :preview="preview" />
  </div>
</template>

<style scoped lang="scss">
.unified-drag-preview {
  position: absolute;
  z-index: 30;
  max-width: min(280px, 100%);
  max-height: 100%;
  box-sizing: border-box;
  overflow: hidden;
  padding: var(--frame-spacing-small);
  color: var(--frame-text);
  /* Surface behind floating shell navigation and drag feedback. @token --frame-menu-background */
  --_frame-default-menu-background-unified: var(--frame-canvas);
  background: var(
    --frame-menu-background,
    var(--_frame-default-menu-background-unified)
  );
  border: 1px solid var(--frame-line);
  border-radius: var(--frame-radius-medium);
  box-shadow: var(--frame-overlay-shadow);
}
.unified-drag-preview,
.unified-drag-preview :deep(*) {
  pointer-events: none !important;
}
</style>
