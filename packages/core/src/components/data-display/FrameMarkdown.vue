<script setup lang="ts">
import {computed, onMounted, ref} from 'vue';
import {renderMarkdown, type MarkdownRenderOptions} from './markdown';

const props = defineProps<{
  /** Markdown source to render, including sanitized inline and block HTML. */
  text: string;
  /** Allow HTTP and HTTPS images in addition to embedded raster images. */
  allowExternalImages?: boolean;
  /** Document URL used to resolve relative image references. */
  baseUrl?: MarkdownRenderOptions['baseUrl'];
  /** Resolves relative images from host-owned assets. */
  resolveRelativeImage?: MarkdownRenderOptions['resolveRelativeImage'];
}>();
const mounted = ref(false);
onMounted(() => {
  mounted.value = true;
});
const formatted = computed(() =>
  mounted.value ? renderMarkdown(props.text, props) : ''
);
</script>

<template>
  <article class="frame-markdown" v-html="formatted" />
</template>

<style lang="scss">
.frame-markdown {
  min-inline-size: 0;
  line-height: 1.6;
  overflow-wrap: anywhere;

  > :first-child {
    margin-block-start: 0;
  }

  > :last-child {
    margin-block-end: 0;
  }

  a {
    color: var(--frame-accent);
  }

  blockquote {
    margin-inline: 0;
    padding-inline-start: var(--frame-content-padding);
    border-inline-start: 2px solid var(--frame-line);
  }

  code {
    font-family: var(--frame-font-mono);
  }

  pre {
    padding: var(--frame-content-padding);
    background: var(--frame-canvas);
    overflow-x: auto;
  }

  img {
    max-inline-size: 100%;
    block-size: auto;
  }

  table {
    display: block;
    overflow-x: auto;
    border-collapse: collapse;
  }

  :is(th, td) {
    padding: var(--frame-spacing-small) var(--frame-gap);
    border: 1px solid var(--frame-line);
  }
}
</style>
