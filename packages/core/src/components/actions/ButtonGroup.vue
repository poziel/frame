<script setup lang="ts">
defineSlots<{
  /** Adjacent buttons and dropdown menu triggers in their normal tab order. */
  default?(): unknown;
}>();
</script>

<template>
  <div class="frame-button-group" role="group">
    <slot />
  </div>
</template>

<style lang="scss">
.frame-button-group {
  display: inline-flex;
  vertical-align: middle;

  > button.frame-button:not(:first-child),
  > .frame-dropdown-menu-trigger:not(:first-child) > button.frame-button {
    margin-inline-start: -1px;
    border-start-start-radius: 0;
    border-end-start-radius: 0;
  }

  > button.frame-button:not(:last-child),
  > .frame-dropdown-menu-trigger:not(:last-child) > button.frame-button {
    border-start-end-radius: 0;
    border-end-end-radius: 0;
  }

  > .frame-dropdown-menu-trigger:not(:first-child) > button.frame-button {
    border-inline-start-color: color-mix(
      in srgb,
      currentColor 32%,
      transparent
    );
  }

  > button.frame-button:focus-visible,
  > .frame-dropdown-menu-trigger > button.frame-button:focus-visible {
    z-index: 1;
  }
}
</style>
