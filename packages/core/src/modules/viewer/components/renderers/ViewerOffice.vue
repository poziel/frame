<script setup lang="ts">
import {shallowRef, watch} from 'vue';
import {
  readOffice,
  type OfficeKind,
  type OfficePreview,
} from '../../services/viewerOffice';
import ViewerGrid from './ViewerGrid.vue';
import ViewerPages from './ViewerPages.vue';
import ViewerSlidePicture from './ViewerSlidePicture.vue';
import type {SlideItem} from '../../services/viewerOffice';

const props = defineProps<{blob: Blob; kind: OfficeKind}>();
const emit = defineEmits<{error: [error: unknown]}>();
const result = shallowRef<OfficePreview>();
function placement(item: SlideItem) {
  return {
    left: item.x + 'px',
    top: item.y + 'px',
    width: item.width + 'px',
    height: item.height + 'px',
    fontSize: item.fontSize && item.fontSize + 'px',
  };
}
watch(
  () => [props.blob, props.kind] as const,
  async ([blob, kind], _, cleanup) => {
    const request = new AbortController();
    cleanup(() => request.abort());
    result.value = undefined;
    try {
      const preview = await readOffice(blob, kind, request.signal);
      if (!request.signal.aborted) result.value = preview;
    } catch (error) {
      if (!request.signal.aborted) emit('error', error);
    }
  },
  {immediate: true}
);
</script>

<template>
  <p v-if="!result" role="status">Loading Office preview…</p>
  <ViewerGrid v-else-if="'sheets' in result" :sheets="result.sheets" workbook />
  <ViewerPages
    v-else-if="result.pages.length"
    :sizes="result.pages"
    v-slot="{index, scale}"
  >
    <article
      class="frame-viewer-office-page"
      :class="{'frame-viewer-slide': kind === 'pptx'}"
      :aria-label="(kind === 'pptx' ? 'Slide ' : 'Page ') + (index + 1)"
      :style="{
        width: result.pages[index]!.width + 'px',
        height: result.pages[index]!.height + 'px',
        transform: `scale(${scale})`,
      }"
    >
      <p v-for="(line, number) in result.pages[index]!.lines" :key="number">{{
        line || '\u00a0'
      }}</p>
      <div
        v-for="(item, number) in result.pages[index]!.slideItems"
        :key="'item-' + number"
        class="frame-viewer-slide-item"
        :style="placement(item)"
      >
        <ViewerSlidePicture v-if="item.picture" :picture="item.picture" />
        <p v-for="(line, index) in item.lines" :key="index">{{ line }}</p>
      </div>
    </article>
  </ViewerPages>
  <p v-else role="status">This document has no readable pages.</p>
</template>

<style scoped lang="scss">
.frame-viewer-office-page {
  position: relative;
  box-sizing: border-box;
  padding: 56px;
  transform-origin: top left;
  font:
    16px / 22px 'Segoe UI',
    sans-serif;
}
.frame-viewer-office-page p {
  margin: 0;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
.frame-viewer-slide {
  display: grid;
  align-content: center;
  gap: 18px;
  font-size: 24px;
  line-height: 1.25;
}
.frame-viewer-slide > p:first-child {
  font-size: 1.5em;
  font-weight: 600;
}
.frame-viewer-slide-item {
  position: absolute;
  overflow: hidden;
}
</style>
