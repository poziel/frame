<script setup lang="ts">
import {computed, nextTick, onMounted, ref, shallowRef, useId} from 'vue';
import {detectViewerType, FileThumbnail} from '@frame/core/modules/viewer';
import {assetSamples, textSamples} from './viewerSamples';

const emit = defineEmits<{
  openFile: [
    file: File,
    trigger: HTMLButtonElement,
    resolveImage?: (path: string) => File | undefined,
  ];
}>();

const inputId = useId();
const folderInputId = useId();
const samples = shallowRef(textSamples);
const localFiles = shallowRef<File[]>([]);
const folderAssets = new WeakMap<File, Map<string, File>>();
const unavailable = ref<string[]>([]);
const sections = computed(() => [
  ...(localFiles.value.length
    ? [{label: 'Local files', files: localFiles.value, local: true}]
    : []),
  {label: 'Sample files', files: samples.value, local: false},
]);

onMounted(async () => {
  const results = await Promise.allSettled(
    assetSamples.map(async ({name, url, type}) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Could not load ${name}`);
      return new File([await response.blob()], name, {type});
    })
  );
  samples.value = [
    ...textSamples,
    ...results.flatMap((result) =>
      result.status === 'fulfilled' ? [result.value] : []
    ),
  ];
  unavailable.value = assetSamples
    .filter((_, index) => results[index]?.status === 'rejected')
    .map(({name}) => name);
});

function addFiles(event: Event) {
  const input = event.currentTarget as HTMLInputElement;
  localFiles.value = [...localFiles.value, ...Array.from(input.files ?? [])];
  input.value = '';
}

function addFolder(event: Event) {
  const input = event.currentTarget as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  const assets = new Map(files.map((file) => [folderFileUrl(file), file]));
  const documents = files.filter(
    (file) => detectViewerType(file.name, file.type).kind === 'markdown'
  );
  for (const file of documents) folderAssets.set(file, assets);
  localFiles.value = [...localFiles.value, ...documents];
  input.value = '';
}

function folderFileUrl(file: File) {
  const path = file.webkitRelativePath.split('/').map(encodeURIComponent);
  // Remove the directory picker root so root-relative links stay inside it.
  return `https://local.invalid/${path.slice(1).join('/')}`;
}

function fileFormat(name: string) {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toUpperCase() : 'File';
}

function openFile(file: File, event: MouseEvent) {
  const assets = folderAssets.get(file);
  const baseUrl = assets ? folderFileUrl(file) : undefined;
  emit(
    'openFile',
    file,
    event.currentTarget as HTMLButtonElement,
    baseUrl
      ? (path) => {
          const url = new URL(path, baseUrl);
          url.search = '';
          url.hash = '';
          return assets?.get(url.href);
        }
      : undefined
  );
}

const fileInput = ref<HTMLInputElement>();
async function clearFiles() {
  localFiles.value = [];
  await nextTick();
  fileInput.value?.focus();
}
</script>

<template>
  <main class="viewer-playground">
    <header class="viewer-playground-header">
      <div>
        <h1>Universal File Viewer</h1>
        <p>Open a thumbnail to try the fullscreen viewer.</p>
      </div>
      <div class="viewer-playground-picker">
        <label :for="inputId">Add local files</label>
        <input
          :id="inputId"
          ref="fileInput"
          type="file"
          multiple
          @change="addFiles"
        />
        <label :for="folderInputId">Add Markdown folder</label>
        <input
          :id="folderInputId"
          type="file"
          webkitdirectory
          @change="addFolder"
        />
      </div>
    </header>

    <section
      v-for="section in sections"
      :key="section.label"
      :aria-label="section.label"
    >
      <div class="viewer-playground-section-header">
        <h2>{{ section.label }}</h2>
        <button
          v-if="section.local"
          type="button"
          class="viewer-playground-clear"
          @click="clearFiles"
        >
          Clear local files
        </button>
      </div>
      <p v-if="!section.local && unavailable.length" role="status">
        Could not load {{ unavailable.join(', ') }}.
      </p>
      <ul class="viewer-playground-grid">
        <li v-for="(file, index) in section.files" :key="index">
          <button
            type="button"
            class="viewer-playground-tile"
            :title="file.name"
            @click="openFile(file, $event)"
          >
            <span class="viewer-playground-thumbnail" aria-hidden="true">
              <FileThumbnail :file="file">
                <span>{{ fileFormat(file.name) }}</span>
              </FileThumbnail>
            </span>
            <span class="viewer-playground-filename">{{ file.name }}</span>
          </button>
        </li>
      </ul>
    </section>
  </main>
</template>

<style scoped lang="scss">
.viewer-playground {
  display: grid;
  align-content: start;
  gap: calc(var(--frame-gap) * 5);
  box-sizing: border-box;
  height: 100%;
  min-width: 0;
  padding: clamp(1rem, 4vw, 3rem);
  overflow: auto;
}

.viewer-playground-header,
.viewer-playground-section-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: start;
  gap: calc(var(--frame-gap) * 2);
}

.viewer-playground h1,
.viewer-playground h2 {
  margin: 0;
}

.viewer-playground h1 {
  font-size: 1.75rem;
}

.viewer-playground h2 {
  font-size: 1rem;
}

.viewer-playground-header p {
  margin: var(--frame-gap) 0 0;
  color: var(--frame-muted);
}

.viewer-playground-picker {
  display: grid;
  gap: var(--frame-gap);
  min-width: 0;
}

.viewer-playground-picker input {
  max-width: 100%;
}

.viewer-playground-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 10rem), 1fr));
  gap: calc(var(--frame-gap) * 2);
  padding: 0;
  margin: calc(var(--frame-gap) * 2) 0 0;
  list-style: none;
}

.viewer-playground-tile {
  display: grid;
  width: 100%;
  padding: 0;
  overflow: hidden;
  text-align: start;
  font: inherit;
  color: inherit;
  background: var(--frame-surface);
  border: 1px solid var(--frame-line);
  border-radius: var(--frame-radius-large);
  cursor: pointer;
}

.viewer-playground-tile:hover,
.viewer-playground-tile:focus-visible {
  border-color: var(--frame-accent);
}

.viewer-playground-thumbnail {
  display: grid;
  place-items: center;
  aspect-ratio: 16 / 10;
  overflow: hidden;
  color: var(--frame-muted);
  font: 600 1rem var(--frame-font-mono);
  background: var(--frame-canvas);
}

.viewer-playground-filename {
  min-width: 0;
  padding: calc(var(--frame-gap) * 2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.viewer-playground-clear {
  padding: 0;
  color: inherit;
  font: inherit;
  text-decoration: underline;
  background: transparent;
  border: 0;
  cursor: pointer;
}
</style>
