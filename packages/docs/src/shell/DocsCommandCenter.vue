<script setup lang="ts">
import {FrameButton, FrameIcon, type Frame} from '@frame/core';

defineProps<{frame: Frame}>();
</script>

<template>
  <div class="docs-command-center"
    ><FrameButton
      variant="ghost"
      aria-label="Open command center"
      @click="frame.openQuickInput()"
    >
      <FrameIcon name="search" /><span class="docs-command-label"
        >Search or run a command…</span
      ><kbd>Ctrl+P</kbd>
    </FrameButton></div
  >
</template>

<style scoped>
.docs-command-center {
  display: flex;
  width: 100%;
  min-width: 0;
}
.docs-command-center :deep(.frame-button) {
  width: 100%;
  min-width: 0;
  justify-content: flex-start;
  border: 1px solid var(--frame-line);
  background: var(--frame-surface);
}
.docs-command-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.docs-command-center kbd {
  margin-left: auto;
  color: var(--frame-muted);
  white-space: nowrap;
}
@media (max-width: 600px) {
  .docs-command-center kbd {
    display: none;
  }
}
</style>
