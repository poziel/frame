<script setup lang="ts">
import FrameMarkdown from '../../../../components/data-display/FrameMarkdown.vue';
import type {MarkdownRenderOptions} from '../../../../components/data-display/markdown';

defineProps<{
  /** Decoded Markdown document source. */
  text: string;
  /** Image resolution for this document. */
  options: MarkdownRenderOptions;
}>();
</script>

<template>
  <FrameMarkdown class="frame-viewer-markdown" :text="text" v-bind="options" />
</template>

<style scoped lang="scss">
.frame-viewer-markdown {
  box-sizing: border-box;
  inline-size: 100%;
  max-inline-size: 80ch;
  margin-inline: auto;
  padding: var(--frame-content-padding);
}
</style>
