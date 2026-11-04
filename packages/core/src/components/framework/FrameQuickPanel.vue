<script setup lang="ts">
import QuickSurfaceHeader from './QuickSurfaceHeader.vue';
import QuickOverlay from './QuickOverlay.vue';

defineProps<{
  /** Visible heading and accessible name for this presentation. */
  title: string;
  /** Preferred quick-input placement at the top or center of the owning shell. */
  position?: 'top' | 'center';
}>();
const emit = defineEmits<{
  /** Requests dismissal of this presentation without disposing its owning controller. */
  close: [];
}>();
defineSlots<{
  /** Scrollable panel body. */ default?(): unknown;
  /** Additional header controls before the close button. */ 'header-actions'?(): unknown;
}>();
</script>
<template>
  <QuickOverlay
    :title="title"
    :position="position"
    panel
    scroll
    @close="emit('close')"
  >
    <template #header
      ><QuickSurfaceHeader :title="title" @close="emit('close')"
        ><slot name="header-actions" /></QuickSurfaceHeader
    ></template>
    <slot />
  </QuickOverlay>
</template>
