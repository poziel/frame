<script lang="ts">
import type {ControlTooltipProps} from '../overlays/FrameControlTooltip.vue';

/** Shared properties for a named icon, including when supplied to another control. */
export interface IconProps extends ControlTooltipProps {

  /** Bundled icon name or a qualified `pack/name` (also accepts `pack:name`). */
  name: string;

  /** Iconify collection for an unqualified name. Defaults to bundled Codicons. */
  pack?: string;

  /** Icon width and height in pixels. Defaults to 16 in a standalone icon. */
  size?: number;

  /** CSS color or custom property name. Defaults to the icon's original colors. */
  color?: string;

  /** Rotates continuously when the user allows motion. */
  spin?: boolean;

  /** Static rotation in degrees. */
  angle?: number;

  /** Mirrors the icon horizontally. */
  flipHorizontal?: boolean;

  /** Mirrors the icon vertically. */
  flipVertical?: boolean;
}

/** Converts Frame icon notation to Iconify's qualified name. */
export function resolveIconName({name, pack}: IconProps): string {
  if (name.includes('/')) return name.replace('/', ':');
  if (name.includes(':')) return name;
  return `${pack || 'codicon'}:${name}`;
}
</script>

<script setup lang="ts">
import {computed} from 'vue';
import {Icon as IconifyIcon, addCollection} from '@iconify/vue';
import {icons} from '@iconify-json/codicon';
import FrameControlTooltip, {useControlTooltip} from '../overlays/FrameControlTooltip.vue';

addCollection(icons);

defineOptions({inheritAttrs: false});
const props = withDefaults(defineProps<IconProps>(), {
  tooltip: undefined,
  size: 16,
});
const {tooltipText, controlAttrs} = useControlTooltip(props);
const icon = computed(() => resolveIconName(props));
const colorValue = computed(() =>
  props.color?.startsWith('--') ? `var(${props.color})` : props.color
);
// Iconify recomputes customized SVG data only when loading an icon name.
const colorMode = computed(() => (colorValue.value ? 'override' : 'original'));

/** Repaints the SVG while preserving its alpha, including multicolor artwork. */
function recolor(body: string): string {
  // Iconify makes IDs and their references unique for each rendered SVG.
  const id = 'frame-icon-color-override';
  // The unpainted rectangle gives stroke-only glyphs a nonzero filter box.
  return [
    `<defs><filter id="${id}" color-interpolation-filters="sRGB">`,
    '<feFlood flood-color="currentColor"/>',
    '<feComposite in2="SourceAlpha" operator="in"/></filter></defs>',
    `<g filter="url(#${id})"><rect width="100%" height="100%" fill="none"/>`,
    body,
    '</g>',
  ].join('');
}

defineSlots<{
  /** Custom tooltip content for the decorative icon. */
  tooltip?(): unknown;
}>();
</script>
<template>
  <FrameControlTooltip
    :tooltip="tooltipText"
    :tooltip-placement="tooltipPlacement"
    ><span
      v-bind="controlAttrs"
      class="frame-icon"
      :class="{'frame-icon-spin': spin}"
      :style="{
        width: `${size}px`,
        transform: `rotate(${angle ?? 0}deg) scale(${flipHorizontal ? -1 : 1}, ${flipVertical ? -1 : 1})`,
        height: `${size}px`,
        color: colorValue,
      }"
      aria-hidden="true"
      ><IconifyIcon
        :key="colorMode"
        :icon="icon"
        :customise="colorValue ? recolor : undefined"
        width="100%"
        height="100%" /></span
    ><template v-if="$slots.tooltip" #tooltip><slot name="tooltip" /></template
  ></FrameControlTooltip>
</template>

<style lang="scss">
.frame-icon {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  min-width: 0;
  min-height: 0;
  max-width: 100%;
  max-height: 100%;
  vertical-align: middle;
  /* Text line height for .frame-icon. @token --frame-icon-line-height */
  --_frame-default-icon-line-height-88a7de6930: 1;
  line-height: var(
    --frame-icon-line-height,
    var(--_frame-default-icon-line-height-88a7de6930)
  );
}
.frame-icon > svg {
  display: block;
  /* Width for .frame-icon > svg. @token --frame-icon-svg-width */
  --_frame-default-icon-svg-width-c14d71c586: 100%;
  width: var(
    --frame-icon-svg-width,
    var(--_frame-default-icon-svg-width-c14d71c586)
  ); /* Height for .frame-icon > svg. @token --frame-icon-svg-height */
  --_frame-default-icon-svg-height-82bef0fd8d: 100%;
  height: var(
    --frame-icon-svg-height,
    var(--_frame-default-icon-svg-height-82bef0fd8d)
  );
}

@media (prefers-reduced-motion: no-preference) {
  .frame-icon-spin {
    /* Shared timing base for control and shell motion. @token --frame-duration @context */
    animation: frame-icon-spin calc(var(--frame-duration) * 6) linear infinite;
  }
}

@keyframes frame-icon-spin {
  to {
    rotate: 1turn;
  }
}
</style>
