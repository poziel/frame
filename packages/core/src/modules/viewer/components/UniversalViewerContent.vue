<script setup lang="ts">
import '../styles/index.scss';
import {
  computed,
  defineAsyncComponent,
  inject,
  onBeforeUnmount,
  ref,
  watch,
} from 'vue';
import FrameCodeBlock from '../../../components/data-display/FrameCodeBlock.vue';
import FrameIcon from '../../../components/data-display/FrameIcon.vue';
import ViewerGrid from './renderers/ViewerGrid.vue';
import {readCsv} from '../services/viewerTable';
import {viewerFileName} from '../services/viewer';
import type {ViewerFile} from '../types/viewerTypes';
import {ViewerController} from '../controllers/viewerController';
import ViewerCanvas from './ViewerCanvas.vue';
import {viewerChromeKey} from './viewerChrome';

const PdfViewer = defineAsyncComponent(
  () => import('./renderers/ViewerPdf.vue')
);
const OfficeViewer = defineAsyncComponent(
  () => import('./renderers/ViewerOffice.vue')
);
const MarkdownViewer = defineAsyncComponent(
  () => import('./renderers/ViewerMarkdown.vue')
);

const props = defineProps<{
  /** Portable source and optional display/type metadata. */
  file: ViewerFile;
  /** Applies to fetched and supplied files. Default: 100 MiB. */
  maxBytes?: number;
}>();
const emit = defineEmits<{
  /** Active load or renderer failure, preserving its original cause. */
  error: [error: unknown];
}>();
const video = ref<HTMLVideoElement>();
const chrome = inject(viewerChromeKey);
const mode = chrome?.mode;
const actions = chrome?.actions;
const code = ref<InstanceType<typeof FrameCodeBlock>>();
const copyStatus = ref('');
function sizeImage(event: Event) {
  const image = event.currentTarget as HTMLImageElement;
  // A viewBox-only SVG reports natural dimensions but has no intrinsic CSS width.
  image.width = image.naturalWidth;
}

function imageFailed() {
  fail(new Error('This image format is unsupported or the file is damaged.'));
}
const viewer = new ViewerController({
  onError: (error) => emit('error', error),
  video: () => video.value,
});
const {type, blob, url, documentUrl, text, busy, failure, sourceMode, fail} =
  viewer;
const name = computed(() => viewerFileName(props.file));
const markdownOptions = computed(() => ({
  ...props.file.markdown,
  baseUrl: props.file.markdown?.baseUrl ?? documentUrl.value,
  allowExternalImages: props.file.markdown?.allowExternalImages ?? true,
}));
const csv = computed(() =>
  type.value?.kind === 'csv' ? [readCsv(text.value.replace(/^\uFEFF/, ''))] : []
);
const showCode = computed(
  () => type.value?.kind === 'code' || sourceMode.value
);
const officeKind = computed(() => {
  const kind = type.value?.kind;
  return kind === 'docx' || kind === 'pptx' || kind === 'xlsx'
    ? kind
    : undefined;
});
const modeLabel = computed(() => {
  if (!sourceMode.value) return 'Show source';
  if (type.value?.kind === 'markdown') return 'Show formatted Markdown';
  return type.value?.kind === 'csv' ? 'Show spreadsheet' : 'Show image';
});
const modeIcon = computed(() => {
  if (!sourceMode.value) return 'code';
  if (type.value?.kind === 'markdown') return 'markdown';
  return type.value?.kind === 'csv' ? 'table' : 'file-media';
});
watch([text, showCode], () => {
  copyStatus.value = '';
});
async function copyCode() {
  const current = code.value;
  if (!current) return;
  const copied = await current.copy();
  if (code.value === current)
    copyStatus.value = copied ? 'Copied' : 'Select the code to copy it.';
}
watch(
  () => [
    props.file.source,
    props.file.name,
    props.file.mimeType,
    props.file.language,
    props.maxBytes,
  ],
  () => {
    void viewer.load(props.file, props.maxBytes);
  },
  {immediate: true}
);
onBeforeUnmount(viewer.dispose);
</script>
<template>
  <section class="frame-viewer-content" :aria-label="name" :aria-busy="busy">
    <p v-if="busy" role="status">Loading document…</p>
    <p v-else-if="failure" role="alert">{{ failure }}</p>
    <template v-else-if="type">
      <Teleport v-if="type.hasSource" :to="mode ?? 'body'" :disabled="!mode">
        <div class="frame-viewer-toolbar frame-viewer-control-row">
          <button
            type="button"
            class="frame-viewer-button frame-viewer-control-surface frame-viewer-icon-button"
            :class="{'frame-overlay-surface': mode}"
            :aria-label="modeLabel"
            :title="modeLabel"
            @click="sourceMode = !sourceMode"
            ><FrameIcon :name="modeIcon" :size="14"
          /></button>
        </div>
      </Teleport>
      <Teleport v-if="showCode" :to="actions ?? 'body'" :disabled="!actions">
        <div class="frame-viewer-toolbar frame-viewer-control-row">
          <span
            v-if="copyStatus"
            class="frame-viewer-control-surface"
            :class="{'frame-overlay-surface': actions}"
            role="status"
            >{{ copyStatus }}</span
          >
          <button
            type="button"
            class="frame-viewer-button frame-viewer-control-surface frame-viewer-icon-button"
            :class="{'frame-overlay-surface': actions}"
            aria-label="Copy code"
            title="Copy code"
            @click="copyCode"
            ><FrameIcon name="copy" :size="14"
          /></button>
        </div>
      </Teleport>
      <FrameCodeBlock
        v-if="showCode"
        ref="code"
        :copyable="false"
        :code="text"
        :language="type.language"
        :label="name"
        line-numbers
        class="frame-viewer-code"
      />
      <pre
        v-else-if="type.kind === 'text'"
        class="frame-viewer-text"
        tabindex="0"
        >{{ text }}</pre>
      <MarkdownViewer
        v-else-if="type.kind === 'markdown'"
        :text="text"
        :options="markdownOptions"
      />
      <ViewerCanvas
        v-else-if="type.kind === 'image'"
        :key="url"
        label="Image preview"
      >
        <img
          class="frame-viewer-image"
          :src="url"
          :alt="name"
          draggable="false"
          @load="sizeImage"
          @error="imageFailed"
        />
      </ViewerCanvas>
      <video
        v-else-if="type.kind === 'video'"
        ref="video"
        :key="url"
        class="frame-viewer-video"
        :src="url"
        controls
        preload="metadata"
        :aria-label="name"
        @error="
          fail(
            new Error(
              'This video format is unsupported or the file is damaged.'
            )
          )
        "
      />
      <PdfViewer
        v-else-if="type.kind === 'pdf' && blob"
        :blob="blob"
        @error="fail"
      />
      <ViewerGrid v-else-if="type.kind === 'csv'" :sheets="csv" />
      <OfficeViewer
        v-else-if="officeKind && blob"
        :kind="officeKind"
        :blob="blob"
        @error="fail"
      />
      <p v-else role="status">Preview is unavailable for this file type.</p>
    </template>
  </section>
</template>

<style lang="scss">
.frame-viewer-content {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: stretch;
  min-height: 0;
  min-width: 0;
  max-height: 100%;
  overflow: auto;
  /* Gap for .frame-viewer-content; gap. @token --frame-gap */
  --_frame-default-gap-3e2a1ab688: 6px;
  gap: var(--frame-gap, var(--_frame-default-gap-3e2a1ab688));
  /* Color for .frame-viewer-content; text. @token --frame-text @context */
  color: var(--frame-text);
}

.frame-viewer-image {
  display: block;
  max-width: none;
  height: auto;
}

.frame-viewer-video {
  display: block;
  margin: auto;
  max-width: 100%;
  max-height: 100%;
  min-height: 0;
  object-fit: scale-down;
}

.frame-viewer-text {
  margin: 0;
  /* Padding for .frame-viewer-text; content padding. @token --frame-content-padding */
  --_frame-default-content-padding-130: 12px;
  padding: var(
    --frame-content-padding,
    var(--_frame-default-content-padding-130)
  );
  overflow: auto;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  /* Font family for .frame-viewer-text; font mono. @token --frame-font-mono */
  --_frame-default-font-mono-3920a95058: monospace;
  font-family: var(
    --frame-font-mono,
    var(--_frame-default-font-mono-3920a95058)
  );
  /* Background for .frame-viewer-text; canvas. @token --frame-canvas */
  --_frame-default-canvas-246c7f2437: #101112;
  background: var(--frame-canvas, var(--_frame-default-canvas-246c7f2437));
  flex: 1;
}

.frame-viewer-code {
  flex: 1;
  min-height: 0;
}
</style>
