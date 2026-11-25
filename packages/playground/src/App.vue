<script setup lang="ts">
import {computed, nextTick, onBeforeUnmount, ref, shallowRef} from 'vue';
import {createFrame, FrameRoot, type FrameMenuItem} from '@frame/core';
import {UniversalViewer, type ViewerFile} from '@frame/core/modules/viewer';
import ChatPage from './ChatPage.vue';
import ViewerPage from './ViewerPage.vue';

const frame = createFrame({
  settings: {
    storage: {
      async read() {
        return localStorage.getItem('frame-playground-settings') ?? undefined;
      },
      async write(json) {
        localStorage.setItem('frame-playground-settings', json);
      },
    },
  },
  workspace: {allowPaneCreation: false},
});

const pages = [
  {id: 'ai-chat', label: 'AI Chat'},
  {id: 'universal-viewer', label: 'Universal File Viewer'},
] as const;
const activePage = ref<(typeof pages)[number]['id']>();
const chatVisited = ref(false);
const viewerVisited = ref(false);
const openFile = shallowRef<ViewerFile>();
const unregister = pages.map(({id, label}) =>
  frame.registerCommand({
    id: `playground.${id}`,
    label: `Playground: ${label}`,
    run: () => {
      activePage.value = id;
      if (id === 'ai-chat') chatVisited.value = true;
      if (id === 'universal-viewer') viewerVisited.value = true;
    },
  })
);
const menuItems = computed<FrameMenuItem[]>(() => [
  {
    id: 'view',
    label: 'View',
    children: [{id: 'commands', label: 'Commands…', command: 'frame.commands'}],
  },
  {
    id: 'layout',
    label: 'Layout',
    children: [
      {
        id: 'customize',
        label: 'Customize layout…',
        command: 'frame.layout.customize',
      },
      {id: 'reset', label: 'Reset layout', command: 'frame.layout.reset'},
      {id: 'fullscreen', label: 'Full screen', command: 'frame.fullscreen'},
    ],
  },
  {
    id: 'playground',
    label: 'Playground',
    children: pages.map(({id, label}) => ({
      id,
      label,
      command: `playground.${id}`,
      checked: activePage.value === id,
    })),
  },
]);

let previewTrigger: HTMLButtonElement | undefined;
let previewImages: Map<File, string> | undefined;

function releasePreviewImages(images: Map<File, string> | undefined) {
  for (const url of images?.values() ?? []) URL.revokeObjectURL(url);
}

function openPreview(
  file: File,
  button: HTMLButtonElement,
  resolveImage?: (path: string) => File | undefined
) {
  releasePreviewImages(previewImages);
  const images = new Map<File, string>();
  previewImages = images;
  previewTrigger = button;
  openFile.value = {
    source: file,
    markdown: resolveImage && {
      resolveRelativeImage(path) {
        const image = resolveImage(path);
        if (!image) return;
        const url = images.get(image) ?? URL.createObjectURL(image);
        images.set(image, url);
        return url;
      },
    },
  };
}

async function updatePreview(open: boolean) {
  if (open) return;
  const images = previewImages;
  previewImages = undefined;
  openFile.value = undefined;
  const trigger = previewTrigger;
  previewTrigger = undefined;
  await nextTick();
  releasePreviewImages(images);
  trigger?.focus();
}

onBeforeUnmount(() => {
  releasePreviewImages(previewImages);
  unregister.forEach((dispose) => dispose());
  frame.dispose();
});
</script>

<template>
  <FrameRoot
    :frame="frame"
    :menu-items="menuItems"
    title-text="Frame Playground"
  >
    <ChatPage v-if="chatVisited" v-show="activePage === 'ai-chat'" />
    <ViewerPage
      v-if="viewerVisited"
      v-show="activePage === 'universal-viewer'"
      @open-file="openPreview"
    />
    <template #overlays="{target}">
      <UniversalViewer
        v-if="openFile"
        :open="true"
        :file="openFile"
        :target="target"
        @update:open="updatePreview"
      />
    </template>
  </FrameRoot>
</template>

<style lang="scss">
html,
body,
#app {
  height: 100%;
  margin: 0;
}
</style>
