<script setup lang="ts">
import {FrameButton, FrameIcon, type Frame} from '@frame/core';

defineProps<{frame: Frame}>();
</script>

<template>
  <FrameButton
    class="docs-command-center"
    variant="ghost"
    aria-label="Open command center"
    @click="frame.openQuickInput()"
  >
    <FrameIcon name="search" /><span>Search or run a command…</span
    ><kbd>Ctrl+P</kbd>
  </FrameButton>
</template>

<style scoped>
.docs-command-center {
  width: 100%;
  min-width: 0;
  justify-content: flex-start;
  border: 1px solid var(--frame-line);
  background: var(--frame-surface);
}
.docs-command-center > span {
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
