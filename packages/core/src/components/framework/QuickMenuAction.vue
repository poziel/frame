<script setup lang="ts">
import {ComponentSourceRenderer} from '../shared/componentSource';
import Icon from '../data-display/Icon.vue';
import type {QuickMenuAction} from './quickPick';

defineProps<{action: QuickMenuAction; disabled?: boolean}>();
</script>
<template>
  <button
    type="button"
    class="quick-menu-action"
    :class="{'quick-menu-action-active': action.visibility === 'active'}"
    :aria-label="action.label"
    :title="action.label"
    :aria-pressed="action.pressed"
    :disabled="disabled || action.disabled"
    @pointerdown.stop
    @mousedown.stop
    @keydown.enter.stop
    @keydown.space.stop
    @click.stop="!disabled && !action.disabled && action.run()">
    <ComponentSourceRenderer
      :component="Icon"
      shorthand="name"
      v-if="action.icon"
      :source="action.icon"
      :defaults="{size: 14}" /><span v-else>{{ action.label }}</span>
  </button>
</template>
<style scoped lang="scss">
.quick-menu-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  flex-shrink: 0;
  /* Minimum pointer target for an inline menu action. @token --frame-spacing-unit @context */
  min-width: calc(var(--frame-spacing-unit) * 5);
  min-height: calc(var(--frame-spacing-unit) * 5);
  cursor: pointer;
}
.quick-menu-action:disabled {
  cursor: default;
}
.quick-menu-action-active {
  opacity: 0;
}
.quick-menu-action-active:focus-visible {
  opacity: 1;
}
</style>
