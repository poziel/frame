<script setup lang="ts">
import {FrameButton, FrameIcon, FrameTooltip, type Frame} from '@frame/core';

defineProps<{frame: Frame}>();
</script>

<template>
  <div class="docs-command-center"
    ><FrameTooltip
      text="Command Center"
      shortcut="Ctrl+P"
      v-slot="{describedby}"
      ><FrameButton
        class="docs-command-button"
        variant="ghost"
        aria-label="Open command center"
        :aria-describedby="describedby"
        @click="frame.openQuickInput()"
      >
        <FrameIcon name="search" /><span class="docs-command-label"
          >Search or run a command…</span
        ><FrameIcon
          class="docs-command-chevron"
          name="chevron-down"
          :size="12"
        /> </FrameButton></FrameTooltip
  ></div>
</template>

<style scoped>
.docs-command-center {
  display: flex;
  width: 100%;
  min-width: 0;
  --frame-button-frame-button-ghost-hover-not-disabled-background: var(
    --frame-surface
  );
}
.docs-command-center :deep(.tooltip-trigger) {
  width: 100%;
  min-width: 0;
}
.docs-command-center :deep(.docs-command-button) {
  min-height: 28px;
  width: 100%;
  min-width: 0;
  justify-content: flex-start;
  border: 1px solid var(--frame-line);
  border-radius: var(
    --frame-workspace-command-border-radius,
    var(--frame-radius-large)
  );
  color: var(--frame-workspace-command-color, var(--frame-muted));
  background: var(--frame-surface);
}
.docs-command-center :deep(.docs-command-button:hover) {
  border-color: var(
    --frame-workspace-command-hover-border-color,
    var(--frame-muted)
  );
  color: var(--frame-workspace-command-color, var(--frame-muted));
  background: var(--frame-surface);
}
.docs-command-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.docs-command-center :deep(.docs-command-chevron) {
  margin-left: auto;
  flex: none;
}
</style>
