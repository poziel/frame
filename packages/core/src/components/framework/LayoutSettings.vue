<script setup lang="ts">
import {computed} from 'vue';
import type {Frame} from '../../framework/frame';
import type {QuickPickItem} from './quickPick';
import FrameQuickPick from './FrameQuickPick.vue';
import {layoutChoices} from './layoutChoices';

const props = defineProps<{frame: Frame}>();
defineEmits<{close: []}>();
const items = computed(() => layoutChoices(props.frame));
/** Executes the current live leaf, keeping the current choice page open. */
function accept(id: string): void {
  const find = (rows: readonly QuickPickItem[]): QuickPickItem | undefined => {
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
  <FrameQuickPick
    title="Customize layout"
    :items="items"
    :searchable="false"
    navigate
    :position="frame.layout.quickInputPosition"
    @accept="accept"
    @close="$emit('close')"
  />
</template>
