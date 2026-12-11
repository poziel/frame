<script setup lang="ts">
import {ComponentSourceRenderer, type ComponentSource} from '../shared/componentSource';
import Icon, {type IconProps} from '../data-display/Icon.vue';
import {computed, ref, useAttrs} from 'vue';
import FrameButton from './Button.vue';
import Tooltip from '../overlays/Tooltip.vue';

interface FrameIconButtonProps {

  /** Accessible button name and fallback tooltip text. */
  label: string;

  /** Rotation of the icon in degrees. */
  angle?: number;

  /** Mirrors the icon horizontally. */
  flipHorizontal?: boolean;

  /** Mirrors the icon vertically. */
  flipVertical?: boolean;

  /** Selects the icon-button visual treatment. */
  variant?: 'ghost' | 'icon';

  /** Displays the label beside the icon. */
  showLabel?: boolean;

  /** Keyboard shortcut displayed in the tooltip. */
  shortcut?: string;

  /** Icon name, Icon props, or Vue content. Omission uses the default slot. */
  icon?: ComponentSource<IconProps>;

  /** Button width and height in pixels. */
  size?: number;

  /** Fraction of the button size used for the icon when iconSize is omitted. */
  iconRatio?: number;

  /** Explicit icon size in pixels; overrides size multiplied by iconRatio. */
  iconSize?: number;

  /** Displays the button highlight on hover. */
  hoverHighlight?: boolean;

  /** Tooltip text, true to use title or label, or false to disable it. */
  tooltip?: string | boolean;

  /** Preferred side for the tooltip. */
  tooltipPlacement?: 'top' | 'bottom' | 'left' | 'right';

  /** Prevents user interaction with the control. */
  disabled?: boolean;
}

defineOptions({inheritAttrs: false});

const props = withDefaults(defineProps<FrameIconButtonProps>(), {
  size: 26,
  iconRatio: 0.62,
  hoverHighlight: true,
  tooltip: true,
  tooltipPlacement: 'bottom',
});

const emit = defineEmits<{
  /** Native click event from the button. */
  click: [event: MouseEvent];
}>();

defineSlots<{
  /** Icon content used when the icon prop is omitted. */
  default?(): unknown;

  /** Custom tooltip content; replaces the text and shortcut presentation. */
  tooltip?(): unknown;
}>();

const attrs = useAttrs();
const button = ref<{element?: HTMLButtonElement; focus: () => void}>();
const element = computed(() => button.value?.element);

/** Lets the custom tooltip use the title without triggering a native tooltip. */
const buttonAttrs = computed(() =>
  Object.fromEntries(Object.entries(attrs).filter(([key]) => key !== 'title'))
);

/** Resolves the icon size for both the rendered icon and its square slot. */
const pixels = computed(
  () => props.iconSize ?? Math.round(props.size * props.iconRatio)
);

/**
 * Keeps the caller's descriptions when attaching the custom tooltip.
 *
 * @param tooltipId - Tooltip description ID, when supplied by the tooltip.
 * @returns The combined description IDs, or undefined when neither is present.
 */
function describedBy(tooltipId?: string): string | undefined {
  return (
    [attrs['aria-describedby'], tooltipId].filter(Boolean).join(' ') ||
    undefined
  );
}

/**
 * Focuses the underlying button when mounted.
 */
function focus(): void | undefined {
  return button.value?.focus();
}

defineExpose({
  /** Underlying native button element; undefined before mount and unwrapped on component refs. */
  element,

  focus,
});
</script>

<template>
  <Tooltip
    :text="
      typeof tooltip === 'string'
        ? tooltip
        : typeof attrs.title === 'string'
          ? attrs.title
          : label
    "
    :shortcut="shortcut"
    :disabled="tooltip === false"
    :placement="tooltipPlacement">
    <template #default="{describedby}">
      <FrameButton
        ref="button"
        variant="ghost"
        type="button"
        v-bind="buttonAttrs"
        class="icon-button frame-icon-button"
        :class="{
          'no-hover-highlight': !hoverHighlight,
          'frame-icon-button-icon-only': variant === 'icon',
          'frame-icon-button-labeled': showLabel,
        }"
        :style="{
          '--frame-icon-button-size': `${size}px`,
          '--frame-icon-button-icon-size': `${pixels}px`,
        }"
        :aria-label="label"
        :aria-describedby="describedBy(describedby)"
        :disabled="disabled"
        @click="emit('click', $event)">
        <span
          v-if="icon"
          class="frame-icon-button-icon"
          :style="{
            transform: `rotate(${angle ?? 0}deg) scale(${flipHorizontal ? -1 : 1}, ${flipVertical ? -1 : 1})`,
          }">
          <ComponentSourceRenderer
            :component="Icon"
            shorthand="name"
            :source="icon"
            :defaults="{size: pixels}" />
        </span>
        <slot v-else />
        <span v-if="showLabel" class="frame-icon-button-label">
          {{ label }}
        </span>
      </FrameButton>
    </template>
    <template v-if="$slots.tooltip" #content>
      <slot name="tooltip" />
    </template>
  </Tooltip>
</template>

<style lang="scss">
.frame-icon-button {
  /* Internal spacing for .frame-icon-button. @token --frame-icon-button-padding */
  --frame-internal-default-icon-button-padding: 0;

  /* Space between children for .frame-icon-button. @token --frame-icon-button-gap */
  --frame-internal-default-icon-button-gap: 0;

  /* Text line height for .frame-icon-button. @token --frame-icon-button-line-height */
  --frame-internal-default-icon-button-line-height: 0;

  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: var(
    --frame-icon-button-padding,
    var(--frame-internal-default-icon-button-padding)
  );
  gap: var(
    --frame-icon-button-gap,
    var(--frame-internal-default-icon-button-gap)
  );
  flex-shrink: 0;
  line-height: var(
    --frame-icon-button-line-height,
    var(--frame-internal-default-icon-button-line-height)
  );
  vertical-align: middle;

  &.no-hover-highlight:hover {
    /* Background for .frame-icon-button.no-hover-highlight:hover. @token --frame-icon-button-no-hover-highlight-hover-background */
    --frame-internal-default-icon-button-no-hover-highlight-hover-background: transparent;

    background: var(
      --frame-icon-button-no-hover-highlight-hover-background,
      var(
        --frame-internal-default-icon-button-no-hover-highlight-hover-background
      )
    );
    color: inherit;
  }

  & > .frame-icon {
    /* Outer spacing for .frame-icon-button > .frame-icon. @token --frame-icon-button-frame-icon-margin */
    --frame-internal-default-icon-button-frame-icon-margin: 0;

    margin: var(
      --frame-icon-button-frame-icon-margin,
      var(--frame-internal-default-icon-button-frame-icon-margin)
    );
  }

  // Qualify the same button element to override the base Button geometry.
  @at-root button.frame-button#{&} {
    /* Value of inline-size for button.frame-button.frame-icon-button. @token --frame-icon-button-size */
    --frame-internal-default-icon-button-size: 26px;

    inline-size: var(
      --frame-icon-button-size,
      var(--frame-internal-default-icon-button-size)
    );
    block-size: var(
      --frame-icon-button-size,
      var(--frame-internal-default-icon-button-size)
    );
    aspect-ratio: 1;
  }

  &-icon {
    /* Value of inline-size for .frame-icon-button-icon. @token --frame-icon-button-icon-size */
    --frame-internal-default-icon-button-icon-size: 16px;

    /* Center oversized children symmetrically when their padding cannot fit the slot. */
    display: flex;
    align-items: center;
    justify-content: center;
    flex: 0 0 auto;
    inline-size: var(
      --frame-icon-button-icon-size,
      var(--frame-internal-default-icon-button-icon-size)
    );
    aspect-ratio: 1;

    > :is(svg, .frame-icon) {
      display: block;
      width: 100%;
      height: 100%;
    }
  }

  @at-root button.frame-button#{&}.frame-icon-button-labeled {
    /* Space between children for button.frame-button.frame-icon-button.frame-icon-button-labeled. @token --frame-spacing-small */
    --frame-internal-default-icon-button-spacing-small: 4px;

    /* Space between children for button.frame-button.frame-icon-button.frame-icon-button-labeled. @token --frame-icon-button-label-gap */
    --frame-internal-default-icon-button-label-gap: var(
      --frame-spacing-small,
      var(--frame-internal-default-icon-button-spacing-small)
    );

    /* Value of padding-inline for button.frame-button.frame-icon-button.frame-icon-button-labeled. @token --frame-icon-button-label-padding */
    --frame-internal-default-icon-button-label-padding: var(
      --frame-spacing-small,
      var(--frame-internal-default-icon-button-spacing-small)
    );

    inline-size: auto;
    aspect-ratio: auto;
    gap: var(
      --frame-icon-button-label-gap,
      var(--frame-internal-default-icon-button-label-gap)
    );
    padding-inline: var(
      --frame-icon-button-label-padding,
      var(--frame-internal-default-icon-button-label-padding)
    );
  }

  &-label {
    /* Value of padding-inline-end for .frame-icon-button-label. @token --frame-icon-button-label-end-padding */
    --frame-internal-default-icon-button-label-end-padding: 2px;

    /* Label size inherits from the actual font-size property. CSS-wide keywords stay at the property use site. @token --frame-icon-button-label-font-size */
    font-size: var(--frame-icon-button-label-font-size, inherit);
    line-height: 1;
    padding-inline-end: var(
      --frame-icon-button-label-end-padding,
      var(--frame-internal-default-icon-button-label-end-padding)
    );
  }

  // Icon-only emphasis preserves the hit target without painting a hover surface.
  @at-root button.frame-button#{&}.frame-icon-button-icon-only,
    button.frame-button#{&}.frame-icon-button-icon-only:hover,
    button.frame-button#{&}.frame-icon-button-icon-only:active {
    background: transparent;
  }

  @at-root button.frame-button#{&}.frame-icon-button-icon-only {
    /* Secondary foreground for descriptions, hints, and visually subordinate content. @token --frame-muted @context */
    color: var(--frame-muted);
  }

  @at-root button.frame-button#{&}.frame-icon-button-icon-only:hover:not(
        :disabled
      )
      > .frame-icon-button-icon {
    /* Foreground for button.frame-button.frame-icon-button.frame-icon-button-icon-only:hover:not( :disabled ) > .frame-icon-button-icon. @token --frame-icon-button-icon-hover-color */
    --frame-internal-default-icon-button-icon-hover-color: color-mix(
      in srgb,
      var(--frame-text) 65%,
      white
    );

    /* Primary foreground for readable text and icons across shell and application content. @token --frame-text @context */
    color: var(
      --frame-icon-button-icon-hover-color,
      var(--frame-internal-default-icon-button-icon-hover-color)
    );
  }
}
</style>
