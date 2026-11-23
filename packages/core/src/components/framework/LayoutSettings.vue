<script setup lang="ts">
import {computed} from 'vue';
import type {Frame} from '../../framework/frame';
import type {QuickMenuItem} from './quickPick';
import FrameQuickMenu from './FrameQuickMenu.vue';
import {layoutChoices} from './layoutChoices';

const props = defineProps<{
  frame: Frame;
  showSearch: boolean;
  /** Shared horizontal anchor for the shell's quick overlays. */
  horizontalCenter?: number;
}>();
defineEmits<{close: []}>();
const items = computed(() => layoutChoices(props.frame, props.showSearch));
/** Executes the current live leaf, keeping the current choice page open. */
function accept(id: string): void {
  const find = (rows: readonly QuickMenuItem[]): QuickMenuItem | undefined => {
    for (const item of rows) {
      if (item.id === id) return item;
      const child = item.items && find(item.items);
      if (child) return child;
    }
  };
  const item = find(items.value);
  if (item && !item.disabled) void item.run?.();
}
</script>
<template>
  <FrameQuickMenu
    title="Customize Layout"
    :items="items"
    :searchable="false"
    navigate
    :header-actions="[
      {
        id: 'reset',
        label: 'Reset layout',
        icon: 'refresh',
        run: () => {
          frame.resetLayout();
          frame.openLayoutCustomizer();
        },
      },
    ]"
    :position="frame.layout.quickInputPosition"
    :horizontal-center="horizontalCenter"
    @accept="accept"
    @close="$emit('close')"
  />
</template>
