<script setup lang="ts">
import type {
  Frame,
  ShellMode,
  ShellNavigationPlacement,
  BarDisplay,
} from '@frame/core';

const props = defineProps<{frame: Frame}>();
const shell = props.frame.shell;
/** Docs-owned center contribution, independent of Core shell availability. */
const commandCenter = defineModel<boolean>('commandCenter', {default: true});

/** Uses the public transition path and reflects rejected requests immediately. */
function changeMode(event: Event) {
  const input = event.target as HTMLSelectElement;
  shell.setMode(input.value as ShellMode);
  input.value = shell.mode.value;
}

/** Header placement explicitly reveals the header before moving navigation. */
function changePlacement(event: Event) {
  const input = event.target as HTMLSelectElement;
  if (input.value === 'header') shell.setHeaderVisible(true);
  shell.setNavigationPlacement(input.value as ShellNavigationPlacement);
  input.value = shell.navigationPlacement.value;
}

/** Reflects the host-owned header preference through the same public setter. */
function changeDisplay(event: Event) {
  const input = event.target as HTMLSelectElement;
  shell.setNavigationDisplay(input.value as BarDisplay);
  input.value = shell.navigationDisplay.value;
}
</script>

<template>
  <section
    class="docs-shell-controls frame-overlay-interactive"
    aria-label="Shell demonstration"
  >
    <label
      >Shell
      <select
        aria-label="Application shell"
        :value="shell.mode.value"
        @change="changeMode"
      >
        <option value="desktop">Desktop</option
        ><option value="web">Web</option>
      </select>
    </label>
    <details>
      <summary>Shell options</summary>
      <div class="docs-shell-options">
        <label v-if="shell.mode.value === 'web'"
          ><input type="checkbox" v-model="commandCenter" />Command
          Center</label
        >
        <label v-if="shell.mode.value === 'web'"
          >Navigation
          <select
            aria-label="Navigation placement"
            :value="shell.navigationPlacement.value"
            @change="changePlacement"
          >
            <option value="header">Header</option
            ><option value="left">Left</option
            ><option value="right">Right</option>
          </select>
        </label>
        <label
          v-if="
            shell.mode.value === 'web' &&
            shell.navigationPlacement.value === 'header'
          "
          >Display
          <select
            aria-label="Navigation display"
            :value="shell.navigationDisplay.value"
            @change="changeDisplay"
          >
            <option value="icons">Icons only</option
            ><option value="text">Text only</option
            ><option value="both">Icons and text</option>
          </select>
        </label>
        <label
          ><input
            type="checkbox"
            :checked="shell.headerVisible.value"
            :disabled="
              shell.mode.value === 'desktop' ||
              shell.navigationPlacement.value === 'header'
            "
            @change="
              shell.setHeaderVisible(
                ($event.target as HTMLInputElement).checked
              )
            "
          />Header</label
        >
        <label
          ><input
            type="checkbox"
            :checked="frame.layout.statusBarVisible"
            @change="
              frame.status.setBarVisible(
                ($event.target as HTMLInputElement).checked
              )
            "
          />Footer</label
        >
        <label
          v-if="
            shell.mode.value === 'web' &&
            shell.navigationPlacement.value !== 'header'
          "
          ><input
            type="checkbox"
            :checked="shell.navigationCollapsed.value"
            @change="
              shell.setNavigationCollapsed(
                ($event.target as HTMLInputElement).checked
              )
            "
          />Collapsed navigation</label
        >
      </div>
    </details>
  </section>
</template>

<style scoped>
.docs-shell-controls {
  position: absolute;
  right: 12px;
  bottom: 12px;
  z-index: 1;
  max-width: calc(100% - 24px);
  padding: 8px 12px;
  border: 1px solid var(--frame-border);
  border-radius: var(--frame-radius, 6px);
  background: var(--frame-bg);
  color: var(--frame-text);
  box-shadow: var(--frame-shadow);
  font: inherit;
}
.docs-shell-controls label {
  display: flex;
  align-items: center;
  gap: 8px;
}
.docs-shell-controls select {
  padding: 4px;
  color: inherit;
  background: var(--frame-bg);
  border: 1px solid var(--frame-border);
  border-radius: 4px;
  font: inherit;
}
.docs-shell-controls summary {
  margin-top: 6px;
  cursor: pointer;
}
.docs-shell-options {
  display: grid;
  gap: 10px;
  padding-top: 12px;
}
</style>
