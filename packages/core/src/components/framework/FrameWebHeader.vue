<script setup lang="ts">
import type {Component} from 'vue';
import FrameLogo from './FrameLogo.vue';

const props = defineProps<{
  /** Application branding shared with the desktop header. */
  appIcon?: Component;
  /** Accessible application name; defaults to Frame. */
  appName?: string;
  /** Measured navigation icon-column center in local CSS coordinates. */
  navigationIconCenter?: number;
  /** Retains leading contributions while header navigation occupies their space. */
  leadingHidden?: boolean;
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
    :style="
      props.navigationIconCenter === undefined
        ? undefined
        : {
            '--_frame-default-web-header-padding': `max(0px, calc(${props.navigationIconCenter}px - var(--_frame-web-brand-size) / 2))`,
          }
    "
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
          :hidden="leadingHidden"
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
  /* Shared horizontal header gutter fallback. @token --frame-spacing-small @context */
  --_frame-default-web-header-padding: calc(var(--frame-spacing-small) * 2);
  /* Symmetric header edges; defaults align branding with left navigation when present. @token --frame-web-header-padding-inline */
  padding-inline: var(
    --frame-web-header-padding-inline,
    var(--_frame-default-web-header-padding)
  );
  /* Branding box size, independent of the intrinsic logo shape. @token --frame-web-header-brand-size */
  --_frame-default-web-brand-size: 32px;
  --_frame-web-brand-size: var(
    --frame-web-header-brand-size,
    var(--_frame-default-web-brand-size)
  );
  /* Compact web header; explicit shell row-height overrides remain authoritative. @token --frame-titlebar-height */
  --_frame-default-web-header-height: calc(
    44px + (var(--_frame-web-density-factor, 1) - 1) * 16px
  );
  --_frame-web-header-item-height: calc(
    var(--frame-titlebar-height, var(--_frame-default-web-header-height)) - 2 *
      var(--frame-spacing-small)
  );
  /* Root menu glyphs are smaller in the header than on a side rail. @token --frame-web-header-icon-size */
  --_frame-default-web-header-icon-size: calc(
    20px * var(--_frame-web-density-factor, 1)
  );
  --_frame-web-header-icon: var(
    --frame-web-header-icon-size,
    var(--_frame-default-web-header-icon-size)
  );
  /* Header item typography, independent of popup and side menu rows. @token --frame-web-header-font-size */
  --_frame-default-web-header-font-size: 13px;
  --_frame-web-header-font: var(
    --frame-web-header-font-size,
    var(--_frame-default-web-header-font-size)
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
  inline-size: var(--_frame-web-brand-size);
  block-size: var(--_frame-web-brand-size);
}
.frame-web-app-mark :deep(svg),
.frame-web-app-mark :deep(.frame-icon) {
  max-inline-size: 100%;
  max-block-size: 100%;
  /* Branding glyph dimensions share header control sizing. @token --frame-titlebar-button-width */
  --_frame-default-web-brand-icon-size: 26px;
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
  overflow: hidden;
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
  overflow: hidden;
  /* Keep secondary content from consuming the navigation target. @token --frame-spacing-small @context */
  gap: var(--frame-spacing-small);
}
.frame-web-header-contribution {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
}
.frame-web-header-centered {
  display: grid;
  --_frame-web-header-zone-min: calc(
    var(--_frame-web-brand-size) + var(--frame-spacing-small) * 2 +
      max(
        var(--_frame-web-header-item-height) + 2 * var(--frame-spacing-small),
        var(--_frame-web-header-icon) + var(--frame-spacing-small) * 4 *
          var(--_frame-density-factor, 1)
      )
  );
  /* Separate leading navigation from the centered command control. @token --frame-spacing-small @context */
  column-gap: calc(var(--frame-spacing-small) * 2);
  grid-template-columns:
    minmax(var(--_frame-web-header-zone-min), 1fr) minmax(
      0,
      min(
        40%,
        max(
          0px,
          calc(
            100% - var(--_frame-web-header-zone-min) *
              2 - var(--frame-spacing-small) * 4
          )
        ),
        var(--frame-palette-width, var(--_frame-default-web-command-width))
      )
    )
    minmax(var(--_frame-web-header-zone-min), 1fr);
  /* Preferred Command Center width, shared with desktop presentation. @token --frame-palette-width */
  --_frame-default-web-command-width: 600px;
}
.frame-web-header :deep(.menu) {
  --bar-icon-size: var(--_frame-web-header-icon);
  padding-block: var(--frame-spacing-small);
}
.frame-web-header :deep(.menu .frame-bar-item) {
  font-size: var(--_frame-web-header-font);
  min-block-size: max(
    calc(var(--bar-icon-size) + 2 * var(--_menu-item-padding)),
    var(--_frame-web-header-item-height)
  );
}
.frame-web-header :deep(.menu[data-display='icons']) {
  --bar-icon-size: min(
    calc(var(--_frame-web-header-icon) + 2px),
    var(--_frame-web-header-item-height)
  );
}
.frame-web-header :deep(.menu[data-display='icons'] .frame-bar-item) {
  --_frame-header-icon-target: max(
    var(--_frame-web-header-item-height),
    calc(var(--bar-icon-size) + 2 * var(--_menu-item-padding))
  );
  inline-size: var(--_frame-header-icon-target);
  block-size: var(--_frame-header-icon-target);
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
.frame-web-header:not(.frame-web-header-centered) .frame-web-header-trailing {
  flex: 1;
  max-width: none;
  justify-content: flex-end;
}
</style>
