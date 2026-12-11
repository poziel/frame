<script setup lang="ts">
import {computed, ref, useId, useSlots, watch, watchEffect} from 'vue';
import {
  TooltipProvider,
  TooltipRoot,
  TooltipPortal,
  TooltipContent,
  useForwardPropsEmits,
  type TooltipRootProps,
  type TooltipRootEmits,
} from 'reka-ui';
import TooltipAnchor from './TooltipAnchor.vue';
import {useOverlayBoundary} from './overlays';
import {resolveTooltipContent} from './tooltipContent';
import type {TooltipProps} from './tooltipProps';

defineOptions({inheritAttrs: false});
const props = withDefaults(defineProps<TooltipProps>(), {
  text: '',
  format: 'auto',
  asChild: false,
  placement: 'top',
  open: undefined,
  delayDuration: 400,
  ignoreNonKeyboardFocus: true,
});
const emit = defineEmits<TooltipRootEmits>();
const slots = useSlots();
const child = ref<{$el: HTMLElement | Text | Comment}>();
const id = useId(),
  visible = ref(props.open ?? props.defaultOpen ?? false),
  anchor = ref<HTMLElement>();
const content = computed(() => resolveTooltipContent(props.text, props.format));
const hasContent = computed(() => !!(content.value.text || slots.content));
const describedby = computed(() => (rootProps.value.open ? id : undefined));
const {
  active,
  target,
  floatingTarget,
  layoutBounds: bounds,
} = useOverlayBoundary(() => {
  if (props.reference) return props.reference;
  const node = props.asChild ? child.value?.$el : anchor.value;
  return node instanceof HTMLElement
    ? node
    : (node?.nextElementSibling as HTMLElement | undefined);
});
const rootProps = computed(() => {
  const {text, format, shortcut, placement, asChild, reference, ...root} =
    props;
  const disabled = !active.value || props.disabled || !hasContent.value;
  return {
    ...root,
    open: disabled ? false : (root.open ?? visible.value),
    disabled,
  } satisfies TooltipRootProps;
});
const forwarded = useForwardPropsEmits(rootProps, emit);
watchEffect((onCleanup) => {
  const reference = props.reference;
  if (!reference || !rootProps.value.open) return;
  const ids = () =>
    reference.getAttribute('aria-describedby')?.match(/\S+/g) ?? [];
  reference.setAttribute('aria-describedby', [...ids(), id].join(' '));
  onCleanup(() => {
    const remaining = ids().filter((value) => value !== id);
    if (remaining.length)
      reference.setAttribute('aria-describedby', remaining.join(' '));
    else reference.removeAttribute('aria-describedby');
  });
});
watch(active, (value) => {
  if (!value) visible.value = false;
});
const collisionBoundary = computed(() =>
  typeof target.value === 'string' ? undefined : target.value
);
const limits = computed(() => ({
  position: 'relative' as const,
  maxWidth: `min(${Math.max(0, bounds.value.width - 16)}px, calc(var(--reka-tooltip-content-available-width) / var(--_frame-ui-zoom, 1)))`,
  maxHeight: `min(${Math.max(0, bounds.value.height - 16)}px, calc(var(--reka-tooltip-content-available-height) / var(--_frame-ui-zoom, 1)))`,
  overflow: 'hidden',
}));
watch(
  () => props.open,
  (value) => {
    if (value !== undefined) visible.value = value;
  }
);
watch(
  () => [props.disabled, hasContent.value],
  () => {
    if (props.disabled || !hasContent.value) visible.value = false;
  }
);
defineSlots<{
  /** Trigger content; bind describedby to connect it to visible tooltip content. */ default?(
    props: {
    describedby: string | undefined;
  }
  ): unknown;
  /** Replaces the text portion of the tooltip. */ content?(): unknown;
}>();
</script>
<template>
  <TooltipProvider>
    <TooltipRoot
      v-bind="forwarded"
      :open="rootProps.open"
      :disabled="rootProps.disabled"
      @update:open="visible = $event">
      <TooltipAnchor v-if="reference" :reference="reference" :content-id="id"
        ><span hidden
      /></TooltipAnchor>
      <TooltipAnchor
        v-else-if="asChild"
        ref="child"
        v-bind="$attrs"
        :content-id="id"
        ><slot :describedby="describedby"
      /></TooltipAnchor>
      <span v-else ref="anchor" v-bind="$attrs" class="tooltip-trigger">
        <TooltipAnchor :content-id="id"
          ><slot :describedby="describedby"
        /></TooltipAnchor>
      </span>
      <TooltipPortal :to="floatingTarget"
        ><TooltipContent
          class="frame-tooltip frame-overlay-surface frame-box-scope frame-shell-text"
          :data-noninteractive="disableHoverableContent || undefined"
          :aria-label="[content.text, shortcut].filter(Boolean).join(' ')"
          :side="placement"
          :side-offset="6"
          :collision-boundary="collisionBoundary"
          :collision-padding="8"
          :style="limits"
          ><slot name="content"
            ><div
              v-if="content.html"
              class="tooltip-rich-content"
              v-html="content.html"></div>
            <span v-else>{{ content.text }}</span></slot
          ><kbd v-if="shortcut">{{ shortcut }}</kbd></TooltipContent
        ></TooltipPortal
      >
    </TooltipRoot>
  </TooltipProvider>
</template>

<style scoped lang="scss">
.tooltip-rich-content :deep(p) {
  margin: 0;
}
</style>
