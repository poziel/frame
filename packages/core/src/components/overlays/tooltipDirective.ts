import type {ObjectDirective, Plugin} from 'vue';
import {TooltipBinding} from './tooltipBinding';
import type {TooltipProps} from './tooltipProps';

/** Interaction that opens a directive tooltip. */
export type TooltipTrigger = 'hover' | 'focus' | 'both';

/** Options accepted by `v-tooltip` in addition to the Tooltip component props. */
export interface TooltipDirectiveOptions extends TooltipProps {

  /** Interaction when no trigger modifier is supplied. @defaultValue 'hover' */
  trigger?: TooltipTrigger;

  /** Opening delay in milliseconds. By default, focus opens immediately and hover uses delayDuration. */
  showDelay?: number;

  /** Delay after leaving the target or moving focus away. @defaultValue 0 */
  hideDelay?: number;

  /** Receives open changes when using a controlled `open` value. */
  'onUpdate:open'?: (open: boolean) => void;
}

/** A tooltip string or options. False, null, and undefined disable the binding. */
export type TooltipDirectiveValue =
  string | TooltipDirectiveOptions | false | null | undefined;

const placements = ['top', 'bottom', 'left', 'right'] as const;

type TooltipModifier = (typeof placements)[number] | TooltipTrigger | 'over';

function resolveOptions(
  value: TooltipDirectiveValue,
  modifiers: Partial<Record<TooltipModifier, boolean>>
): TooltipDirectiveOptions {
  const options =
    typeof value === 'string' ? {text: value} : value || {disabled: true};
  const placement = placements.find((side) => modifiers[side]);
  const trigger = modifiers.both
    ? 'both'
    : modifiers.focus
      ? 'focus'
      : modifiers.hover || modifiers.over
        ? 'hover'
        : options.trigger;
  return {
    ...options,
    placement: placement ?? options.placement ?? 'top',
    trigger,
  };
}

const bindings = new WeakMap<HTMLElement, TooltipBinding>();

/** Attaches a Tooltip to an existing HTML element or a Vue component's single HTML root. */
export const vTooltip: ObjectDirective<
  HTMLElement,
  TooltipDirectiveValue,
  TooltipModifier
> = {
  deep: true,
  mounted(element, binding, vnode) {
    if (!(element instanceof HTMLElement)) return;
    const context = binding.instance?.$?.appContext ?? vnode.appContext;
    const tooltip = new TooltipBinding(element, context);
    bindings.set(element, tooltip);
    tooltip.update(resolveOptions(binding.value, binding.modifiers), true);
  },
  updated(element, binding) {
    bindings
      .get(element)
      ?.update(resolveOptions(binding.value, binding.modifiers));
  },
  beforeUnmount(element) {
    bindings.get(element)?.dispose();
    bindings.delete(element);
  },
};

/** Registers `v-tooltip` for all templates in a Vue application. */
export const TooltipPlugin: Plugin = {
  install(app) {
    app.directive('tooltip', vTooltip);
  },
};

declare module 'vue' {
  interface GlobalDirectives {

    vTooltip: typeof vTooltip;
  }
}
