<script setup lang="ts">
import {ComponentSourceRenderer, isComponentContent, type ComponentSource} from '../shared/componentSource';
import {computed, ref} from 'vue';
import Icon, {resolveIconName, type IconProps} from '../data-display/Icon.vue';
import FrameControlTooltip, {useControlTooltip, type ControlTooltipProps} from '../overlays/FrameControlTooltip.vue';
import FrameComponent, {frameComponentDefaults, type FrameComponentProps} from '../shared/FrameComponent.vue';

/** Semantic color applied independently of the button surface. */
type ButtonTone =
  | 'primary'
  | 'secondary'
  | 'success'
  | 'info'
  | 'warning'
  | 'danger'
  | 'help'
  | 'contrast';

interface ButtonProps extends FrameComponentProps, ControlTooltipProps {

  /** Button surface. Ghost, primary and secondary also support existing callers. */
  variant?:
    | 'filled'
    | 'outlined'
    | 'text'
    | 'plain'
    | 'ghost'
    | 'primary'
    | 'secondary';

  /** Semantic color for the surface, border or foreground. */
  tone?: ButtonTone;

  /** Text used as fallback content when the default slot is omitted. */
  label?: string;

  /** Icon name, Icon props, or Vue content. */
  icon?: ComponentSource<IconProps>;

  /** Placement of the icon relative to the content. */
  iconPosition?: 'top' | 'bottom' | 'left' | 'right';

  /** Uses a square hit area for a custom icon supplied in the default slot. */
  iconOnly?: boolean;

  /** Shows progress and disables native activation while work is pending. */
  loading?: boolean;

  /** Text displayed while loading on buttons with a visible label. */
  loadingLabel?: string;

  /** Rounds the button into a pill or a circle. */
  rounded?: boolean;

  /** Adjusts padding and the minimum hit area. Typography is inherited. */
  size?: 'small' | 'normal' | 'large';

  /** Disables native button activation. */
  disabled?: boolean;

  /** Native button behavior within a form. */
  type?: 'button' | 'submit' | 'reset';
}

defineOptions({inheritAttrs: false});

const props = withDefaults(defineProps<ButtonProps>(), {
  ...frameComponentDefaults,
  tooltip: undefined,
  iconPosition: 'left',
  variant: 'ghost',
  loadingLabel: 'Loading…',
  size: 'normal',
  type: 'button',
});

const emit = defineEmits<{
  /** Native click event from the button. */
  click: [event: MouseEvent];
}>();

const slots = defineSlots<{
  /** Button content; replaces the label fallback and can include an icon or badge. */
  default?(): unknown;

  /** Replaces the entire busy presentation, including the built-in spinner. */
  loading?(): unknown;

  /** Custom tooltip content; replaces the tooltip text. */
  tooltip?(): unknown;
}>();

const element = ref<HTMLButtonElement>();
const {tooltipText, controlAttrs, describedBy} = useControlTooltip(props);

/** Legacy fill variants supply a tone when the caller omits one. */
const tone = computed(() => {
  if (props.tone) return props.tone;
  if (props.variant === 'primary' || props.variant === 'secondary')
    return props.variant;
  return props.variant === 'filled' ? 'primary' : undefined;
});

const fill = computed(() =>
  ['filled', 'primary', 'secondary'].includes(props.variant)
);

/** Maps the chosen surface and tone to the matching CSS variant. */
const variantClass = computed(() => {
  if (fill.value)
    return tone.value === 'primary' || tone.value === 'secondary'
      ? tone.value
      : 'frame-button-filled';
  if (!tone.value && (props.variant === 'ghost' || props.variant === 'text'))
    return 'ghost';
  return props.variant === 'ghost'
    ? 'frame-button-text'
    : `frame-button-${props.variant}`;
});

/** Resolves named icons and icon props for optical alignment. */
const iconProps = computed(() => {
  const icon = props.icon;
  if (!icon || isComponentContent(icon)) return undefined;
  return typeof icon === 'string' ? {name: icon} : icon;
});

/** Identifies Codicons whose artwork sits above the center of the viewBox. */
const needsOpticalAdjustment = computed(
  () =>
    iconProps.value &&
    /^codicon:(?:check|search|trash|warning)$/.test(
      resolveIconName(iconProps.value)
    )
);

/**
 * Resolves the layout during render so the decision uses the current slot.
 *
 * @returns Whether to reserve a square hit area for icon-only content.
 */
function isIconOnly(): boolean {
  return props.iconOnly || (!!props.icon && !props.label && !slots.default);
}

/**
 * Focuses the native button when mounted.
 */
function focus(): void {
  element.value?.focus();
}

defineExpose({
  /** Native button element, undefined before mounting; refs unwrap on the public instance. */
  element,

  focus,
});
</script>

<template>
  <FrameControlTooltip
    :tooltip="tooltipText"
    :tooltip-placement="tooltipPlacement"
    :disabled="!visible">
    <template #default="{describedby}">
      <FrameComponent :id="id" :visible="visible">
        <button
          ref="element"
          v-bind="controlAttrs"
          :aria-describedby="describedBy(describedby)"
          :aria-busy="loading || undefined"
          class="frame-button"
          :class="[
            variantClass,
            `frame-button-${size}`,
            isIconOnly()
              ? 'frame-button-icon-only'
              : `frame-button-icon-${iconPosition}`,
            {'frame-button-rounded': rounded},
          ]"
          :data-tone="tone"
          :type="type"
          :disabled="disabled || loading"
          @click="emit('click', $event)">
          <slot v-if="loading && slots.loading" name="loading" />
          <template v-else>
            <span
              v-if="loading"
              class="frame-button-adornment frame-button-spinner"
              aria-hidden="true" />
            <ComponentSourceRenderer
              :component="Icon"
              shorthand="name"
              v-else-if="icon && iconProps"
              class="frame-button-adornment"
              :class="{
                'frame-button-adornment-optical': needsOpticalAdjustment,
              }"
              :source="icon" />
            <span
              v-else-if="icon"
              class="frame-button-adornment frame-button-component-icon"
              aria-hidden="true">
              <ComponentSourceRenderer
                :component="Icon"
                shorthand="name"
                :source="icon" />
            </span>
            <template v-if="loading">
              <span v-if="!isIconOnly()">{{ loadingLabel }}</span>
            </template>
            <slot v-else>{{ label }}</slot>
          </template>
        </button>
      </FrameComponent>
    </template>
    <template v-if="$slots.tooltip" #tooltip>
      <slot name="tooltip" />
    </template>
  </FrameControlTooltip>
</template>

<style lang="scss">
button.frame-button {
  /* Space between the button icon and label. @token --frame-button-frame-button-gap */
  --frame-internal-default-button-gap: 7px;

  /* Minimum height of an ordinary button. @token --frame-button-frame-button-min-height */
  --frame-internal-default-button-min-height: calc(
    28px * var(--_frame-density-factor, 1)
  );

  /* Minimum height before content and padding are taken into account. */
  --frame-internal-button-min-height: var(
    --frame-button-frame-button-min-height,
    var(--frame-internal-default-button-min-height)
  );

  /* Multiplier for control padding at the current theme density. */
  --frame-internal-button-padding-factor: var(--_frame-density-factor, 1);

  /* Size used for icon slots and the loading spinner. */
  --frame-internal-button-icon-size: 16px;

  /* Vertical inset inside ordinary controls and text-entry surfaces. @token --frame-control-padding-y @context */
  --frame-internal-button-padding-block: calc(
    var(--frame-control-padding-y) * var(--frame-internal-button-padding-factor)
  );

  /* Horizontal inset inside ordinary controls and text-entry surfaces. @token --frame-control-padding-x @context */
  --frame-internal-button-padding-inline: calc(
    var(--frame-control-padding-x) * var(--frame-internal-button-padding-factor)
  );

  /* Resting button border, including its width and style. @token --frame-button-frame-button-border */
  --frame-internal-default-button-border: 1px solid transparent;

  /* Foreground of a button without an explicit variant override. @token --frame-button-frame-button-color */
  --frame-internal-default-button-color: #d4d4d4;

  /* Resting surface of a button without a variant fill. @token --frame-button-frame-button-background */
  --frame-internal-default-button-background: transparent;

  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(
    --frame-button-frame-button-gap,
    var(--frame-internal-default-button-gap)
  );
  min-height: max(
    var(--frame-internal-button-min-height),
    calc(
      var(--frame-internal-button-icon-size) + 2 *
        var(--frame-internal-button-padding-block) + 2px
    )
  );
  padding: var(--frame-internal-button-padding-block)
    var(--frame-internal-button-padding-inline);
  border: var(
    --frame-button-frame-button-border,
    var(--frame-internal-default-button-border)
  );

  /* Shared corner radius of buttons and ordinary controls; text-entry surfaces may use the input radius instead. @token --frame-control-radius @context */
  border-radius: var(--frame-control-radius);
  color: var(
    --frame-button-frame-button-color,
    var(--frame-internal-default-button-color)
  );
  font: inherit;
  cursor: pointer;
  background: var(
    --frame-button-frame-button-background,
    var(--frame-internal-default-button-background)
  );

  &.ghost:hover:not(:disabled) {
    /* Hover surface of an enabled ghost button. @token --frame-button-frame-button-ghost-hover-not-disabled-background */
    --frame-internal-default-button-ghost-hover-not-disabled-background: #ffffff0d;

    background: var(
      --frame-button-frame-button-ghost-hover-not-disabled-background,
      var(--frame-internal-default-button-ghost-hover-not-disabled-background)
    );
  }

  &.secondary {
    /* Resting fill of the secondary button variant. @token --frame-button-frame-button-secondary-background */
    --frame-internal-default-button-secondary-background: #25292c;

    /* Border color of the secondary button variant. @token --frame-button-frame-button-secondary-border-color */
    --frame-internal-default-button-secondary-border-color: #3c4246;

    background: var(
      --frame-button-frame-button-secondary-background,
      var(--frame-internal-default-button-secondary-background)
    );
    border-color: var(
      --frame-button-frame-button-secondary-border-color,
      var(--frame-internal-default-button-secondary-border-color)
    );
  }

  &.secondary:hover:not(:disabled) {
    /* Hover fill of an enabled secondary button. @token --frame-button-frame-button-secondary-hover-not-disabled-background */
    --frame-internal-default-button-secondary-hover-not-disabled-background: #30363a;

    background: var(
      --frame-button-frame-button-secondary-hover-not-disabled-background,
      var(
        --frame-internal-default-button-secondary-hover-not-disabled-background
      )
    );
  }

  &.primary {
    /* Fill of the primary button variant, following the active accent by default. @token --frame-button-primary-background */
    --frame-internal-default-button-primary-background: var(--frame-accent);

    /* Border color of the primary button variant. @token --frame-button-primary-border */
    --frame-internal-default-button-primary-border: transparent;

    /* Text and icon foreground on a primary button. @token --frame-button-frame-button-primary-color */
    --frame-internal-default-button-primary-color: #fff;

    /* Shared interaction color for keyboard focus, active actions, and accent-filled controls. @token --frame-accent @context */
    background: var(
      --frame-button-primary-background,
      var(--frame-internal-default-button-primary-background)
    );
    border-color: var(
      --frame-button-primary-border,
      var(--frame-internal-default-button-primary-border)
    );
    color: var(
      --frame-button-frame-button-primary-color,
      var(--frame-internal-default-button-primary-color)
    );
  }

  &.primary:hover:not(:disabled) {
    /* Filter applied while an enabled primary button is hovered. @token --frame-button-primary-hover-filter */
    --frame-internal-default-button-primary-hover-filter: brightness(1.12);

    filter: var(
      --frame-button-primary-hover-filter,
      var(--frame-internal-default-button-primary-hover-filter)
    );
  }

  &:disabled {
    /* Opacity applied to a disabled button. @token --frame-button-frame-button-disabled-opacity */
    --frame-internal-default-button-disabled-opacity: 0.45;

    opacity: var(
      --frame-button-frame-button-disabled-opacity,
      var(--frame-internal-default-button-disabled-opacity)
    );
    cursor: default;
  }

  &.frame-icon-button {
    /* Internal padding of the icon button specialization. @token --frame-button-frame-button-frame-icon-button-padding */
    --frame-internal-default-button-icon-control-padding: 0;

    /* Minimum height before the icon button geometry applies. @token --frame-button-frame-button-frame-icon-button-min-height */
    --frame-internal-default-button-icon-control-min-height: 0;

    /* Border of the icon button specialization. @token --frame-button-frame-button-frame-icon-button-border */
    --frame-internal-default-button-icon-control-border: 0;

    /* Gap between content in the icon button specialization. @token --frame-button-frame-button-frame-icon-button-gap */
    --frame-internal-default-button-icon-control-gap: 0;

    padding: var(
      --frame-button-frame-button-frame-icon-button-padding,
      var(--frame-internal-default-button-icon-control-padding)
    );
    min-height: var(
      --frame-button-frame-button-frame-icon-button-min-height,
      var(--frame-internal-default-button-icon-control-min-height)
    );
    border: var(
      --frame-button-frame-button-frame-icon-button-border,
      var(--frame-internal-default-button-icon-control-border)
    );
    gap: var(
      --frame-button-frame-button-frame-icon-button-gap,
      var(--frame-internal-default-button-icon-control-gap)
    );
  }

  &.frame-icon-button.no-hover-highlight:hover {
    /* Hover surface when the icon button suppresses highlighting. @token --frame-button-frame-button-frame-icon-button-no-hover-highlight-hover-background */
    --frame-internal-default-button-icon-control-no-hover-highlight-hover-background: transparent;

    background: var(
      --frame-button-frame-button-frame-icon-button-no-hover-highlight-hover-background,
      var(
        --frame-internal-default-button-icon-control-no-hover-highlight-hover-background
      )
    );
    color: inherit;
  }

  &[data-tone='primary'] {
    --frame-internal-button-tone: var(--frame-accent);
  }

  &[data-tone='secondary'] {
    --frame-internal-button-tone: var(--frame-muted);
  }

  &[data-tone='success'] {
    --frame-internal-button-tone: var(--frame-success);
    --frame-internal-button-on-tone: var(--frame-success-foreground);
  }

  &[data-tone='info'] {
    --frame-internal-button-tone: var(--frame-info);
    --frame-internal-button-on-tone: var(--frame-info-foreground);
  }

  &[data-tone='warning'] {
    --frame-internal-button-tone: var(--frame-warning);
    --frame-internal-button-on-tone: var(--frame-warning-foreground);
  }

  &[data-tone='danger'] {
    --frame-internal-button-tone: var(--frame-danger);
    --frame-internal-button-on-tone: var(--frame-danger-foreground);
  }

  &[data-tone='help'] {
    --frame-internal-button-tone: var(--frame-help);
    --frame-internal-button-on-tone: var(--frame-help-foreground);
  }

  &[data-tone='contrast'] {
    --frame-internal-button-tone: var(--frame-text);
    --frame-internal-button-on-tone: var(--frame-canvas);
  }

  &.frame-button-filled {
    color: var(--frame-internal-button-on-tone);
    background: var(--frame-internal-button-tone);
  }

  &.frame-button-filled:hover:not(:disabled) {
    background: color-mix(
      in srgb,
      var(--frame-internal-button-tone) 88%,
      var(--frame-internal-button-on-tone)
    );
  }

  &:is(.frame-button-outlined, .frame-button-text, .frame-button-plain) {
    --frame-internal-button-foreground: var(--frame-text);
    --frame-internal-button-semantic-text: color-mix(
      in srgb,
      var(--frame-internal-button-tone, var(--frame-internal-button-foreground))
        38%,
      var(--frame-internal-button-foreground)
    );

    color: var(--frame-internal-button-semantic-text);
    background: transparent;
  }

  &.frame-button-outlined {
    border-color: var(--frame-internal-button-tone, var(--frame-muted));
  }

  &:is(.frame-button-outlined, .frame-button-text):hover:not(:disabled) {
    background: color-mix(
      in srgb,
      var(--frame-internal-button-semantic-text) 12%,
      transparent
    );
  }

  &.frame-button-plain:hover:not(:disabled) {
    color: color-mix(
      in srgb,
      var(--frame-internal-button-semantic-text) 25%,
      var(--frame-internal-button-foreground)
    );
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }

  &.frame-button-plain:is(:not([data-tone]), [data-tone='contrast']):hover:not(
      :disabled
    ) {
    color: color-mix(
      in srgb,
      var(--frame-internal-button-foreground) 83%,
      var(--frame-canvas)
    );
  }

  &.frame-button-small {
    --frame-internal-button-min-height: calc(
      24px * var(--_frame-density-factor, 1)
    );
    --frame-internal-button-padding-factor: calc(
      0.75 * var(--_frame-density-factor, 1)
    );
  }

  &.frame-button-large {
    --frame-internal-button-min-height: calc(
      36px * var(--_frame-density-factor, 1)
    );
    --frame-internal-button-padding-factor: calc(
      1.25 * var(--_frame-density-factor, 1)
    );
  }

  &.frame-button-rounded {
    border-radius: 9999px;
  }

  &.frame-button-icon-only {
    box-sizing: border-box;

    /* Allow a square target to account for the inherited line box and both default borders. */
    inline-size: max(
      var(--frame-internal-button-min-height),
      calc(
        max(1lh, var(--frame-internal-button-icon-size)) + 2 *
          var(--frame-internal-button-padding-block) + 2px
      )
    );
    aspect-ratio: 1;
    padding-inline: 0;
  }

  &.frame-button-plain.frame-button-icon-only {
    position: relative;
  }

  &.frame-button-plain.frame-button-icon-only:hover:not(:disabled)::after {
    content: '';
    position: absolute;
    inset-inline: 0;
    inset-block-end: max(
      1px,
      calc((100% - var(--frame-internal-button-icon-size)) / 2 - 3px)
    );
    inline-size: var(--frame-internal-button-icon-size);
    block-size: 1px;
    margin-inline: auto;
    background: currentColor;
    pointer-events: none;
  }

  &:is(.frame-button-icon-top, .frame-button-icon-bottom) {
    flex-direction: column;
  }

  &:is(.frame-button-icon-right, .frame-button-icon-bottom)
    > .frame-button-adornment {
    order: 1;
  }

  &:focus-visible {
    outline: 2px solid var(--frame-accent);
    outline-offset: 2px;
  }
}

.frame-button-adornment {
  flex: none;
}

/* These Codicons place their artwork half a unit above their 16-unit viewBox center. */
.frame-button-adornment-optical > svg {
  translate: 0 0.5px;
}

.frame-button-component-icon {
  display: inline-grid;
  place-items: center;
  inline-size: var(--frame-internal-button-icon-size);
  block-size: var(--frame-internal-button-icon-size);

  > svg {
    display: block;
    width: 100%;
    height: 100%;
  }
}

.frame-button-spinner {
  box-sizing: border-box;
  inline-size: var(--frame-internal-button-icon-size);
  aspect-ratio: 1;
  border: 2px solid currentColor;
  border-inline-end-color: transparent;
  border-radius: 50%;
  animation: frame-button-spin 0.8s linear infinite;
}

@keyframes frame-button-spin {
  to {
    transform: rotate(1turn);
  }
}

@media (prefers-reduced-motion: reduce) {
  .frame-button-spinner {
    animation: none;
  }
}
</style>
