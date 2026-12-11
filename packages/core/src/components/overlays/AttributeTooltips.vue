<script setup lang="ts">
import {computed, shallowRef, watch} from 'vue';
import Tooltip from './Tooltip.vue';
import {provideOverlayActivity} from './overlays';
import type {TooltipTrigger} from './tooltipDirective';
import type {TooltipProps} from './tooltipProps';

const props = defineProps<{
  root: HTMLElement | undefined;
  overlayHost: HTMLElement | undefined;
}>();

const contentAttr = 'data-tooltip';
const placementAttr = 'data-tooltip-placement';
const triggerAttr = 'data-tooltip-trigger';
const tooltipAttributes = [contentAttr, placementAttr, triggerAttr];
const selector = `[${contentAttr}]`;

interface AttributeTooltip {

  anchor: HTMLElement;

  text: string;

  placement: TooltipProps['placement'];
}

const tooltip = shallowRef<AttributeTooltip>();
provideOverlayActivity(computed(() => !!tooltip.value));

/** Reads the text and preferred placement for a data tooltip. */
function read(anchor: HTMLElement): AttributeTooltip | undefined {
  const text = anchor.getAttribute(contentAttr)?.trim();
  if (!text) return;
  const side = anchor.getAttribute(placementAttr);
  const placement =
    side === 'left' || side === 'right' || side === 'bottom' ? side : 'top';
  return {anchor, text, placement};
}

/** Reads an explicit trigger. The implicit trigger uses hover and keyboard focus. */
function getTrigger(anchor: HTMLElement): TooltipTrigger | undefined {
  const trigger = anchor.getAttribute(triggerAttr);
  if (trigger === 'hover' || trigger === 'focus' || trigger === 'both')
    return trigger;
}

watch(
  () => [props.root, props.overlayHost] as const,
  ([root, overlayHost], _, onCleanup) => {
    if (!root) return;
    const document = root.ownerDocument;
    const view = document.defaultView ?? window;
    let hovered: HTMLElement | undefined;
    let focused: HTMLElement | undefined;
    let timer: number | undefined;
    const observer = new MutationObserver((changes) => {
      const anchor = tooltip.value?.anchor;
      if (!anchor) return;
      if (
        !isAvailable(anchor) ||
        changes.some((change) =>
          [...change.removedNodes].some((node) => node.contains(anchor))
        )
      ) {
        if (hovered === anchor) hovered = undefined;
        if (focused === anchor) focused = undefined;
        clear();
      } else if (
        changes.some(
          (change) =>
            change.target === anchor &&
            change.attributeName &&
            tooltipAttributes.includes(change.attributeName)
        )
      ) {
        const trigger = getTrigger(anchor);
        if (
          (trigger === 'focus' && focused !== anchor) ||
          (trigger === 'hover' && hovered !== anchor)
        )
          clear();
        else tooltip.value = read(anchor);
      }
    });

    function isAvailable(anchor: HTMLElement) {
      const scope = anchor.closest('.frame-root, .frame-overlays');
      return (
        anchor.isConnected &&
        (scope === root || scope === overlayHost) &&
        !anchor.closest(
          '[inert], [hidden], [data-frame-overlay-owner][data-state="closed"]'
        )
      );
    }

    function find(target: EventTarget | null) {
      const anchor =
        target instanceof Element
          ? target.closest<HTMLElement>(selector)
          : null;
      return anchor && isAvailable(anchor) ? anchor : undefined;
    }

    function clear() {
      view.clearTimeout(timer);
      observer.disconnect();
      tooltip.value = undefined;
    }

    function show(anchor: HTMLElement) {
      clear();
      if (!isAvailable(anchor)) return;
      tooltip.value = read(anchor);
      if (!tooltip.value) return;
      // An opener can be removed or made inert without receiving leave or blur.
      for (
        let parent: HTMLElement | null = anchor;
        parent;
        parent = parent.parentElement
      )
        observer.observe(parent, {
          attributes: true,
          attributeFilter:
            parent === anchor
              ? [...tooltipAttributes, 'inert', 'hidden']
              : ['inert', 'hidden', 'data-state'],
          childList: true,
        });
    }

    function pointerOver(event: PointerEvent) {
      if (event.pointerType === 'touch') return;
      const anchor = find(event.target);
      if (!anchor || hovered === anchor || getTrigger(anchor) === 'focus')
        return;
      hovered = anchor;
      if (tooltip.value?.anchor === anchor) return;
      clear();
      timer = view.setTimeout(() => {
        if (getTrigger(anchor) !== 'focus') show(anchor);
      }, 400);
    }

    function pointerOut(event: PointerEvent) {
      if (!hovered || find(event.relatedTarget) === hovered) return;
      const left = hovered;
      hovered = undefined;
      if (focused !== left && (!tooltip.value || tooltip.value.anchor === left))
        clear();
    }

    function focusIn(event: FocusEvent) {
      const anchor = find(event.target);
      if (!anchor) return;
      const trigger = getTrigger(anchor);
      if (
        trigger === 'hover' ||
        (!trigger && !(event.target as Element).matches(':focus-visible'))
      )
        return;
      focused = anchor;
      show(anchor);
    }

    function focusOut(event: FocusEvent) {
      if (!focused || find(event.relatedTarget) === focused) return;
      const left = focused;
      focused = undefined;
      if (hovered !== left && tooltip.value?.anchor === left) clear();
    }

    function scroll(event: Event) {
      const anchor = tooltip.value?.anchor;
      if (
        anchor &&
        event.target instanceof Node &&
        event.target.contains(anchor)
      )
        clear();
    }

    const listeners = new AbortController();
    const stop = watch(tooltip, (value) => {
      if (!value) observer.disconnect();
    });
    const options = {signal: listeners.signal, capture: true};
    document.addEventListener('pointerover', pointerOver, options);
    document.addEventListener('pointerout', pointerOut, options);
    document.addEventListener('focusin', focusIn, options);
    document.addEventListener('focusout', focusOut, options);
    document.addEventListener('scroll', scroll, options);
    onCleanup(() => {
      listeners.abort();
      stop();
      clear();
    });
  },
  {flush: 'post'}
);
</script>

<template>
  <Tooltip
    v-if="tooltip"
    :reference="tooltip.anchor"
    :placement="tooltip.placement"
    :text="tooltip.text"
    :open="true"
    disable-hoverable-content
    @update:open="!$event && (tooltip = undefined)" />
</template>
