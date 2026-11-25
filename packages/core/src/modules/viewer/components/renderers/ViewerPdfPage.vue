<script setup lang="ts">
import {ref, watch} from 'vue';
import type {PDFDocumentProxy, RenderTask} from 'pdfjs-dist';

const props = defineProps<{
  document: PDFDocumentProxy;
  index: number;
  scale: number;
}>();
const emit = defineEmits<{error: [error: unknown]}>();
const canvas = ref<HTMLCanvasElement>();
let drawing: Promise<void> | undefined;

watch(
  () => [canvas.value, props.document, props.index, props.scale] as const,
  async ([surface, document, index, scale], _, onCleanup) => {
    if (!surface) return;
    let cancelled = false;
    let render: RenderTask | undefined;
    onCleanup(() => {
      cancelled = true;
      render?.cancel();
    });
    try {
      const page = await document.getPage(index + 1);
      await drawing?.catch(() => {});
      if (cancelled) return;
      const viewport = page.getViewport({scale});
      const ratio = Math.min(
        window.devicePixelRatio || 1,
        2,
        Math.sqrt(8_000_000 / (viewport.width * viewport.height))
      );
      surface.width = Math.max(1, Math.ceil(viewport.width * ratio));
      surface.height = Math.max(1, Math.ceil(viewport.height * ratio));
      render = page.render({
        canvas: surface,
        viewport,
        transform: [ratio, 0, 0, ratio, 0, 0],
      });
      drawing = render.promise;
      await drawing;
    } catch (error) {
      if (!cancelled) emit('error', error);
    }
  },
  {flush: 'post'}
);
</script>

<template>
  <canvas
    ref="canvas"
    role="img"
    :aria-label="`PDF page ${index + 1}; visual preview`"
  />
</template>

<style scoped lang="scss">
canvas {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
