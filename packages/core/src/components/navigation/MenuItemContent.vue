<script setup lang="ts">
import type {FrameMenuItem} from './generalMenu';
import MenuPopupItemContent from './MenuPopupItemContent.vue';

defineProps<{
  /** Nonseparator menu entry whose label, icon, checkmark, and shortcut are rendered. */
  item: Exclude<FrameMenuItem, {type: 'separator'}>;
}>();
</script>
<template>
  <MenuPopupItemContent
    :label="item.label"
    :icon="item.icon"
    :checked="item.checked"
    :visibility="item.visibility"
    :shortcut="item.shortcut"
    :submenu="!!item.children?.length"
  />
</template>
