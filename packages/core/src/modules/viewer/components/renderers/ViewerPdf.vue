<script setup lang="ts">
import {onBeforeUnmount, watch} from 'vue';
import {ViewerPdfController} from '../../controllers/viewerPdfController';
import ViewerPages from './ViewerPages.vue';
import ViewerPdfPage from './ViewerPdfPage.vue';

const props = defineProps<{blob: Blob}>();
const emit = defineEmits<{error: [error: unknown]}>();
const viewer = new ViewerPdfController();
const {layout} = viewer;
watch(
  () => props.blob,
  (blob) => viewer.load(blob, (error) => emit('error', error)),
  {immediate: true}
);
onBeforeUnmount(() => viewer.dispose());
</script>

<template>
  <p v-if="!layout" role="status">Loading PDF pages…</p>
  <ViewerPages
    v-else
    class="frame-viewer-pdf"
    :sizes="layout.sizes"
    v-slot="{index, scale}"
  >
    <ViewerPdfPage
      :document="layout.document"
      :index="index"
      :scale="scale"
      @error="emit('error', $event)"
    />
  </ViewerPages>
</template>
