<script lang="ts">
import {toRef, useAttrs} from 'vue';
import type {ComponentSource} from '../shared/componentSource';
import type {TooltipProps} from './tooltipProps';

/** Tooltip content and options for a control-owned trigger. */
export type ControlTooltipSource =
  ComponentSource<Omit<TooltipProps, 'asChild' | 'reference'>> | false;

/** Shared tooltip options for independent controls. */
export interface ControlTooltipProps {

  /** Tooltip text, options, or Vue content. False disables it. Defaults to the native title. */
  tooltip?: ControlTooltipSource;

  /** Preferred side when the tooltip options do not specify a placement. */
  tooltipPlacement?: TooltipProps['placement'];
}

/** Resolves the control's tooltip and forwards its native attributes. */
export function useControlTooltip(props: ControlTooltipProps) {
  const attrs = useAttrs();
  return {
    tooltipText: toRef(
      () =>
        props.tooltip ??
        (typeof attrs.title === 'string' ? attrs.title : undefined)
    ),
    controlAttrs: toRef(() =>
      Object.fromEntries(
        Object.entries(attrs).filter(([key]) => key !== 'title')
      )
    ),
    describedBy: (id?: string) =>
      [attrs['aria-describedby'], id].filter(Boolean).join(' ') || undefined,
  };
}
</script>

<script setup lang="ts">
import {computed} from 'vue';
import {isComponentContent, renderComponentContent} from '../shared/componentSource';
import Tooltip from './Tooltip.vue';

const props = withDefaults(
  defineProps<
    ControlTooltipProps & {
      /** Closes the tooltip while retaining the trigger and its state. */
      disabled?: boolean;
    }
  >(),
  {tooltip: undefined}
);

const source = computed(() => {
  const tooltip = props.tooltip;
  if (!tooltip) return {};
  if (isComponentContent(tooltip)) return {component: tooltip};
  if (typeof tooltip === 'string') return {options: {text: tooltip}};
  return {options: tooltip};
});

/** Renders the supplied content inside the tooltip anchored to the control. */
function ProvidedTooltipContent() {
  const component = source.value.component;
  return component ? renderComponentContent(component) : null;
}

defineSlots<{
  /** Control content receiving the active tooltip's accessibility description ID. */ default?(
    props: {
    describedby: string | undefined;
  }
  ): unknown;
  /** Custom tooltip body used instead of the tooltip string. */ tooltip?(): unknown;
}>();
</script>
<template>
  <Tooltip
    v-if="tooltip !== false && (tooltip || $slots.tooltip)"
    v-bind="source.options"
    :placement="source.options?.placement ?? tooltipPlacement ?? 'bottom'"
    :disabled="disabled || source.options?.disabled"
    :reference="undefined"
    as-child
    disable-hoverable-content
    ><template #default="{describedby}">
      <slot :describedby="describedby" /> </template
    ><template v-if="$slots.tooltip || source.component" #content
      ><slot name="tooltip"><ProvidedTooltipContent /></slot
    ></template>
  </Tooltip>
  <slot v-else :describedby="undefined" />
</template>

<style lang="scss">
/* Descriptive control tooltips must never cover another control's hit area. */
[data-reka-popper-content-wrapper]:has(> .frame-tooltip[data-noninteractive]),
.frame-tooltip[data-noninteractive] {
  pointer-events: none;
}
</style>
