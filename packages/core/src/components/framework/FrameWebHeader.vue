<script setup lang="ts">
import FrameShellNavigation from './FrameShellNavigation.vue';
</script>

<template>
  <header class="frame-header frame-web-header"
    ><FrameShellNavigation
  /></header>
</template>

<style scoped lang="scss">
.frame-web-header {
  display: flex;
  align-items: center;
  min-width: 0;
  /* Initial web header shares the shell row-height token. @token --frame-titlebar-height */
  --_frame-default-web-header-height: calc(
    34px + (var(--_frame-density-factor, 1) - 1) * 16px
  );
  min-height: var(
    --frame-titlebar-height,
    var(--_frame-default-web-header-height)
  );
  /* Shell background and text follow the owning instance theme. @token --frame-bg @context */
  background: var(--frame-bg);
  /* Shell foreground. @token --frame-text @context */
  color: var(--frame-text);
}
</style>
