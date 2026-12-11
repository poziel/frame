<script setup lang="ts">
import FrameIconButton from '../actions/FrameIconButton.vue';
import QuickOverlay from './QuickOverlay.vue';
import '../overlays/styles/surfaces.scss';

defineProps<{
  /** Visible heading and accessible name for this presentation. */
  title: string;
  /** Preferred quick-input placement at the top or center of the owning shell. */
  position?: 'top' | 'center';
  /** Aligns footer actions. Defaults to right. */
  footerAlign?: 'left' | 'right';
}>();
const emit = defineEmits<{
  /** Requests dismissal of this presentation without disposing its owning controller. */
  close: [];
}>();
defineSlots<{
  /** Scrollable panel body. */ default?(): unknown;
  /** Additional header controls before the close button. */ 'header-actions'?(): unknown;
  /** Optional action buttons in the panel footer. */ footer?(): unknown;
}>();
</script>
<template>
  <QuickOverlay
    :title="title"
    :position="position"
    panel
    scroll
    @close="emit('close')">
    <template #header
      ><header class="frame-dialog-header"
        ><h2 class="frame-dialog-heading">{{ title }}</h2
        ><slot name="header-actions" /><FrameIconButton
          label="Close panel"
          icon="close"
          :tooltip="false"
          @click="emit('close')" /></header
    ></template>
    <slot />
    <template v-if="$slots.footer" #footer
      ><footer class="frame-dialog-footer" :data-align="footerAlign"
        ><slot name="footer" /></footer
    ></template>
  </QuickOverlay>
</template>
