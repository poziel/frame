<script setup lang="ts">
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
      ><slot name="navigation" /><slot name="leading"
    /></div>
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
  /* Web header shares the shell row-height token. @token --frame-titlebar-height */
  --_frame-default-web-header-height: calc(
    34px + (var(--_frame-density-factor, 1) - 1) * 16px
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
.frame-web-header-leading,
.frame-web-header-center,
.frame-web-header-trailing {
  display: flex;
  align-items: center;
  min-width: 0;
  overflow: auto;
  /* Header composition spacing. @token --frame-gap @context */
  gap: var(--frame-gap);
}
.frame-web-header-leading {
  flex: 1;
}
.frame-web-header-centered {
  display: grid;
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
