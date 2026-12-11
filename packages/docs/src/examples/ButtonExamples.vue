<script setup lang="ts">
import {h, onBeforeUnmount, ref} from 'vue';
import {Button, ButtonGroup, FrameBadge, FrameDropdownMenu, Icon} from '@frame/core';

defineProps<{example?: string}>();
const emit = defineEmits<{feedback: [message: string]}>();
const loading = ref(false);
const showSearch = ref(true);
const selected = ref('');
let timer: ReturnType<typeof setTimeout> | undefined;
const tones = [
  {tone: 'primary', label: 'Primary', icon: 'check'},
  {tone: 'secondary', label: 'Secondary', icon: 'bookmark'},
  {tone: 'success', label: 'Success', icon: 'pass'},
  {tone: 'info', label: 'Info', icon: 'info'},
  {tone: 'warning', label: 'Warning', icon: 'warning'},
  {tone: 'danger', label: 'Danger', icon: 'trash'},
  {tone: 'help', label: 'Help', icon: 'question'},
  {tone: 'contrast', label: 'Contrast', icon: 'star-empty'},
] as const;
const surfaces = [
  {variant: 'filled', label: 'Filled'},
  {variant: 'filled', label: 'Rounded', rounded: true},
  {variant: 'outlined', label: 'Outlined'},
  {variant: 'text', label: 'Text'},
  {variant: 'plain', label: 'Plain'},
] as const;
const formats = [
  {id: 'png', label: 'PNG image'},
  {id: 'svg', label: 'SVG vector'},
];
const sizes = [
  {size: 'small', label: 'Small'},
  {size: 'normal', label: 'Normal'},
  {size: 'large', label: 'Large'},
] as const;
const OpenIcon = () =>
  h('svg', {viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor'}, [
    h('path', {d: 'M9.5 2.5h4v4m0-4-6 6m-2-4h-3v9h9v-3'}),
  ]);

/** Simulates an asynchronous save and resets the demo after completion. */
function save() {
  loading.value = true;
  timer = setTimeout(() => {
    loading.value = false;
    emit('feedback', 'Saved');
  }, 1600);
}

onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
  <div v-if="example === 'icon-only'" class="button-example-rows">
    <div
      v-for="surface in surfaces"
      :key="surface.label"
      class="button-example-row">
      <span>{{ surface.label }}</span>
      <div class="showcase-row" role="group" :aria-label="surface.label">
        <Button
          v-for="item in tones"
          :key="item.tone"
          :variant="surface.variant"
          :rounded="'rounded' in surface"
          :tone="item.tone"
          :icon="item.icon"
          :aria-label="item.label"
          :tooltip="item.label" />
      </div>
    </div>
  </div>
  <div v-else class="showcase-row">
    <template v-if="example === 'icons'">
      <Button variant="outlined"><Icon name="folder-opened" /> Browse</Button>
      <Button variant="outlined" @click="showSearch = !showSearch">
        {{ showSearch ? 'Hide search' : 'Show search' }}
      </Button>
      <Button
        id="button-example-search"
        variant="outlined"
        :visible="showSearch"
        :icon="{name: 'search', size: 16}"
        :tooltip="{text: 'Search this workspace', placement: 'top'}">
        Search
      </Button>
      <Button variant="outlined" icon="arrow-right" icon-position="right"
        >Right</Button
      >
      <Button variant="outlined" icon="arrow-up" icon-position="top"
        >Top</Button
      >
      <Button variant="outlined" icon="arrow-down" icon-position="bottom"
        >Bottom</Button
      >
      <Button variant="outlined" icon-only aria-label="Open folder"
        ><Icon name="folder-opened"
      /></Button>
      <Button
        variant="outlined"
        :icon="OpenIcon"
        aria-label="Open in new tab"
        tooltip="Open in new tab" />
    </template>
    <template v-else-if="example === 'loading'">
      <Button
        variant="filled"
        icon="save"
        :loading="loading"
        loading-label="Saving…"
        @click="save"
        >Save</Button
      >
      <Button
        variant="outlined"
        icon="refresh"
        aria-label="Sync"
        :loading="loading"
        @click="save" />
      <Button variant="outlined" :loading="loading" @click="save">
        <Icon name="cloud-upload" /> Upload
        <template #loading><Icon name="clock" /> Uploading…</template>
      </Button>
    </template>
    <template v-else-if="example === 'tones' || example === 'rounded'">
      <Button
        v-for="item in tones"
        :key="item.tone"
        variant="filled"
        :tone="item.tone"
        :rounded="example === 'rounded'">
        {{ item.label }}
      </Button>
    </template>
    <template v-else-if="example === 'variants'">
      <Button variant="filled">Filled</Button>
      <Button variant="outlined" tone="primary">Outlined</Button>
      <Button variant="text" tone="primary">Text</Button>
      <Button variant="plain" tone="primary">Plain</Button>
    </template>
    <template v-else-if="example === 'badges'">
      <Button variant="outlined" icon="mail" aria-label="Inbox, 3 unread"
        >Inbox <FrameBadge :value="3"
      /></Button>
      <span class="button-example-badge">
        <Button
          variant="outlined"
          icon="bell"
          aria-label="Notifications, unread items" />
        <FrameBadge overlay />
      </span>
      <span class="button-example-badge">
        <Button
          variant="outlined"
          icon="bell"
          rounded
          aria-label="Alerts, unread items" />
        <FrameBadge overlay="circle" />
      </span>
    </template>
    <ButtonGroup v-else-if="example === 'group'" aria-label="Document actions">
      <Button variant="outlined" icon="copy" @click="emit('feedback', 'Copied')"
        >Copy</Button
      >
      <Button
        variant="outlined"
        icon="edit"
        @click="emit('feedback', 'Renamed')"
        >Rename</Button
      >
      <Button
        variant="outlined"
        icon="trash"
        tone="danger"
        @click="emit('feedback', 'Deleted')"
        >Delete</Button
      >
    </ButtonGroup>
    <template v-else-if="example === 'sizes'">
      <div
        v-for="{size, label} in sizes"
        :key="size"
        class="showcase-row"
        role="group"
        :aria-label="label">
        <Button variant="outlined" :size="size">{{ label }}</Button>
        <Button
          variant="outlined"
          :size="size"
          icon="check"
          :aria-label="`Confirm (${label.toLowerCase()})`" />
      </div>
    </template>
    <template v-else-if="example === 'dropdown'">
      <FrameDropdownMenu
        :items="formats"
        label="Export formats"
        @select="(item) => (selected = item.label)">
        <template #trigger>
          <Button variant="outlined" icon="chevron-down" icon-position="right"
            >Export</Button
          >
        </template>
      </FrameDropdownMenu>
      <output v-if="selected">{{ selected }} selected</output>
    </template>
    <template v-else-if="example === 'split-button'">
      <ButtonGroup aria-label="Export actions">
        <Button variant="filled" @click="selected = formats[0].label"
          >Export PNG</Button
        >
        <FrameDropdownMenu
          :items="formats"
          label="Export formats"
          :content-props="{align: 'end'}"
          @select="(item) => (selected = item.label)">
          <template #trigger>
            <Button
              variant="filled"
              icon="chevron-down"
              aria-label="More export options" />
          </template>
        </FrameDropdownMenu>
      </ButtonGroup>
      <output v-if="selected">{{ selected }} exported</output>
    </template>
    <template v-else>
      <Button variant="filled" @click="emit('feedback', 'Saved')"
        >Save changes</Button
      >
      <Button variant="outlined" tone="secondary">Cancel</Button>
      <Button variant="filled" disabled>Unavailable</Button>
    </template>
  </div>
</template>

<style lang="scss" scoped>
.button-example-rows {
  display: grid;
  gap: var(--frame-spacing-normal);
}

.button-example-row {
  display: grid;
  grid-template-columns: 4.5em minmax(0, 1fr);
  align-items: center;
  gap: var(--frame-spacing-normal);
}

.button-example-badge {
  position: relative;
  display: inline-flex;
}
</style>
