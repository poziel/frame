<script setup lang="ts">
import type {Component} from 'vue';
import FrameLogo from './FrameLogo.vue';

defineProps<{
  /** Application branding shared with the desktop header. */
  appIcon?: Component;
  /** Accessible application name; defaults to Frame. */
  appName?: string;
}>();

defineSlots<{
  /** Protected navigation destination, supplied by FrameRoot. */
  navigation?(): unknown;
  /** Host content sharing the leading header region. */
  leading?(): unknown;
  /** Optional centered application content. */
  center?(): unknown;
  /** User controls and quick actions at the trailing edge. */
  trailing?(): unknown;
}>();
</script>

<template>
  <header
    class="frame-header frame-web-header"
    :class="{'frame-web-header-centered': !!$slots.center}"
  >
    <div class="frame-web-header-leading"
      ><span
        class="frame-web-app-mark"
        role="img"
        :aria-label="appName ?? 'Frame'"
        ><component :is="appIcon ?? FrameLogo" /></span
      ><div class="frame-web-header-content"
        ><slot name="navigation" /><div
          v-if="$slots.leading"
          class="frame-web-header-contribution"
          ><slot name="leading" /></div></div
    ></div>
    <div v-if="$slots.center" class="frame-web-header-center"
      ><slot name="center"
    /></div>
    <div v-if="$slots.trailing" class="frame-web-header-trailing"
      ><slot name="trailing"
    /></div>
  </header>
</template>

<style scoped lang="scss">
.frame-web-header {
  display: flex;
  align-items: center;
  min-width: 0;
  box-sizing: border-box;
  /* Shared horizontal header gutters. @token --frame-spacing-small @context */
  padding-inline: calc(var(--frame-spacing-small) * 2);
  /* Roomier web header; explicit shell row-height overrides remain authoritative. @token --frame-titlebar-height */
  --_frame-default-web-header-height: calc(
    56px + (var(--_frame-density-factor, 1) - 1) * 16px
  );
  min-height: var(
    --frame-titlebar-height,
    var(--_frame-default-web-header-height)
  );
  /* Shell background. @token --frame-bg @context */
  background: var(--frame-bg);
  /* Shell foreground. @token --frame-text @context */
  color: var(--frame-text);
}
.frame-web-app-mark {
  display: grid;
  place-items: center;
  flex: none;
  inline-size: 32px;
  block-size: 32px;
}
.frame-web-app-mark :deep(svg),
.frame-web-app-mark :deep(.frame-icon) {
  max-inline-size: 100%;
  max-block-size: 100%;
  /* Branding glyph dimensions share header control sizing. @token --frame-titlebar-button-width */
  --_frame-default-web-brand-icon-size: 28px;
  inline-size: var(
    --frame-titlebar-button-width,
    var(--_frame-default-web-brand-icon-size)
  );
  block-size: var(
    --frame-titlebar-button-width,
    var(--_frame-default-web-brand-icon-size)
  );
}
.frame-web-header-leading,
.frame-web-header-center,
.frame-web-header-trailing {
  display: flex;
  align-items: center;
  min-width: 0;
  overflow: auto;
  /* Shared horizontal header zone spacing. @token --frame-spacing-small @context */
  gap: calc(var(--frame-spacing-small) * 2);
}
.frame-web-header-leading {
  flex: 1;
}
.frame-web-header-content {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
  /* Keep secondary content from consuming the navigation target. @token --frame-spacing-small @context */
  gap: var(--frame-spacing-small);
}
.frame-web-header-contribution {
  display: flex;
  align-items: center;
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
}
.frame-web-header-centered {
  display: grid;
  /* Separate leading navigation from the centered command control. @token --frame-spacing-small @context */
  column-gap: calc(var(--frame-spacing-small) * 2);
  grid-template-columns:
    minmax(0, 1fr) minmax(
      0,
      min(
        40%,
        var(--frame-palette-width, var(--_frame-default-web-command-width))
      )
    )
    minmax(0, 1fr);
  /* Preferred Command Center width, shared with desktop presentation. @token --frame-palette-width */
  --_frame-default-web-command-width: 600px;
}
.frame-web-header-centered .frame-web-header-center {
  justify-content: center;
  max-width: none;
  width: 100%;
}
.frame-web-header-centered .frame-web-header-trailing {
  max-width: none;
  justify-content: flex-end;
}
.frame-web-header-center,
.frame-web-header-trailing {
  flex: 0 1 auto;
  max-width: 40%;
}
</style>
