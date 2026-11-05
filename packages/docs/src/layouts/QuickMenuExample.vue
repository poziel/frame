<script setup lang="ts">
import {computed, ref} from 'vue';
import {FrameQuickMenu, FrameButton, type QuickMenuItem} from '@frame/core';

const props = defineProps<{
  searchable: boolean;
  icons: boolean;
  details: boolean;
  shortcuts: boolean;
  actions: boolean;
  sections: boolean;
  separators: boolean;
}>();
const open = ref(true);
const selected = ref(true);
const appearance = ref('normal');
const feedback = ref('Choose an item or try its independent eye action.');
const items = computed<QuickMenuItem[]>(() => [
  {
    id: 'canvas',
    label: 'Canvas',
    icon: props.icons ? 'layout' : undefined,
    selected: selected.value,
    detail: props.details ? 'Independent selection check' : undefined,
    description: props.details ? 'Supporting description' : undefined,
    shortcut: props.shortcuts ? 'Ctrl+1' : undefined,
    sectionLabel: props.sections ? 'Documents' : undefined,
    actions: props.actions
      ? [
          {
            id: 'visibility',
            label: 'Toggle Canvas visibility',
            icon: selected.value ? 'eye' : 'eye-closed',
            pressed: selected.value,
            visibility: 'active',
            run: () => {
              selected.value = !selected.value;
              feedback.value =
                'Eye action toggled the check without accepting the row.';
            },
          },
        ]
      : [],
  },
  {
    id: 'notes',
    label: 'Notes',
    icon: props.icons ? 'note' : undefined,
    detail: props.details ? 'A plain selectable row' : undefined,
  },
  {
    id: 'unavailable',
    label: 'Unavailable command',
    disabled: true,
    icon: props.icons ? 'lock' : undefined,
  },
  {
    id: 'appearance',
    label: 'Appearance',
    icon: props.icons ? 'layout' : undefined,
    separatorBefore: props.separators,
    sectionLabel: props.sections ? 'Preferences' : undefined,
    items: [
      {id: 'normal', label: 'Normal', selected: appearance.value === 'normal'},
      {
        id: 'compact',
        label: 'Compact',
        selected: appearance.value === 'compact',
      },
    ],
  },
]);
function accept(id: string): void {
  feedback.value = `Accepted: ${id}`;
  if (id === 'canvas') selected.value = !selected.value;
  if (id === 'normal' || id === 'compact') appearance.value = id;
}
</script>

<template>
  <article class="quick-menu-example">
    <h4>{{ searchable ? 'Searchable menu' : 'Title-only menu' }}</h4>
    <FrameButton @click="open = true"
      >Reopen {{ searchable ? 'searchable' : 'title-only' }} menu</FrameButton
    >
    <div class="quick-menu-example-host">
      <FrameQuickMenu
        v-if="open"
        inline
        :searchable="searchable"
        :items="items"
        :title="searchable ? 'Searchable example' : 'Title-only example'"
        placeholder="Search these example items…"
        navigate
        :header-actions="[
          {
            id: 'reset',
            label: 'Reset example',
            icon: 'refresh',
            run: () => {
              selected = true;
              appearance = 'normal';
              feedback = 'Example reset.';
            },
          },
        ]"
        @accept="accept"
        @close="open = false"
      />
    </div>
    <p role="status">{{ feedback }}</p>
  </article>
</template>

<style scoped lang="scss">
.quick-menu-example {
  min-width: 0;
}
.quick-menu-example-host {
  height: 340px;
  position: relative;
  margin-top: var(--frame-spacing-normal);
  border: 1px solid var(--frame-line);
}
</style>
