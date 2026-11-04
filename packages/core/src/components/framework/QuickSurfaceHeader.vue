<script setup lang="ts">
import FrameIconButton from '../actions/FrameIconButton.vue';

defineProps<{
  /** Current page heading and floating surface name. */
  title: string;
  /** Offers navigation to the parent choice collection. */
  back?: boolean;
}>();
defineEmits<{
  /** Returns to the parent choice collection. */
  back: [];
  /** Dismisses the owning presentation. */
  close: [];
}>();
</script>
<template>
  <header class="quick-panel-header quick-surface-header">
    <FrameIconButton
      v-if="back"
      label="Back"
      icon="arrow-left"
      :tooltip="false"
      @click="$emit('back')"
    />
    <span>{{ title }}</span>
    <div class="quick-surface-actions"
      ><slot /><FrameIconButton
        label="Close panel"
        icon="close"
        :tooltip="false"
        @click="$emit('close')"
    /></div>
  </header>
</template>
<style scoped lang="scss">
.quick-surface-header {
  flex-shrink: 0;
  justify-content: center;
  position: relative;
}
.quick-surface-actions {
  display: flex;
  align-items: center;
  position: absolute;
  right: 0;
}
.quick-surface-header > .icon-button {
  left: 0;
  right: auto;
}
.quick-surface-header > span {
  max-width: calc(100% - 5em);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
