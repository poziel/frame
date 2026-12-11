<script setup lang="ts">
import {computed, ref, watch} from 'vue';
import {
  PopoverRoot,
  PopoverTrigger,
  PopoverPortal,
  PopoverContent,
  PopoverArrow,
  PopoverClose,
  useForwardPropsEmits,
  useEmitAsProps,
  type PopoverRootProps,
  type PopoverRootEmits,
  type PopoverContentProps,
  type PopoverContentEmits,
} from 'reka-ui';
import {containsOverlayFocus, provideOverlayActivity, provideOverlayOutlet, useOverlayBoundary} from './overlays';
import './styles/surfaces.scss';

defineOptions({inheritAttrs: false});

interface Props extends PopoverRootProps {

  /** Text for the built-in trigger when no trigger slot is supplied. */
  triggerLabel?: string;

  /** Dismisses when focus leaves the trigger, content, and any nested menus. */
  dismissOnFocusOutside?: boolean;

  /** Properties forwarded to the overlay content primitive, separate from root state. */

  contentProps?: PopoverContentProps;
}

const props = withDefaults(defineProps<Props>(), {open: undefined});
const emit = defineEmits<PopoverRootEmits & PopoverContentEmits>();
const contentEvents = useEmitAsProps(emit);
const rootProps = computed(() => {
  const {triggerLabel, contentProps, dismissOnFocusOutside, ...root} = props;
  return root;
});
const forwarded = useForwardPropsEmits(rootProps, emit);
const rootBindings = computed(() =>
  Object.fromEntries(
    Object.entries(forwarded.value).filter(([key]) => !key.startsWith('on'))
  )
);
const anchor = ref<HTMLElement>();
const content = ref<InstanceType<typeof PopoverContent>>();
const {
  active,
  target,
  floatingTarget,
  layoutBounds: bounds,
} = useOverlayBoundary(() => anchor.value);
provideOverlayOutlet();
const localOpen = ref(props.defaultOpen ?? false);
const open = computed(() => props.open ?? localOpen.value);
provideOverlayActivity(computed(() => active.value && open.value));
let focusLeft = false;
function updateOpen(value: boolean) {
  localOpen.value = value;
  emit('update:open', value);
}
watch(active, (value) => {
  if (!value && open.value) updateOpen(false);
});
function onCloseAutoFocus(event: Event) {
  if (focusLeft || !active.value) event.preventDefault();
  focusLeft = false;
  emit('closeAutoFocus', event);
}
watch(
  () => open.value && props.dismissOnFocusOutside,
  (enabled, _, onCleanup) => {
    if (!enabled || typeof document === 'undefined') return;
    function onFocus(event: FocusEvent) {
      const destination = event.target;
      const surface = content.value?.$el;
      if (
        !(destination instanceof HTMLElement) ||
        !(surface instanceof HTMLElement) ||
        containsOverlayFocus(surface, destination) ||
        anchor.value?.contains(destination)
      )
        return;
      focusLeft = true;
      updateOpen(false);
    }
    document.addEventListener('focusin', onFocus, true);
    onCleanup(() => document.removeEventListener('focusin', onFocus, true));
  }
);
const collisionBoundary = computed(() =>
  typeof target.value === 'string' ? undefined : target.value
);
defineSlots<{
  /** Element that opens this popup; defaults to the built-in trigger button. */ trigger?(): unknown;
  /** Content inside the popup surface. */ default?(): unknown;
  /** Replaces the label inside the popup's close button. */ close?(): unknown;
}>();
</script>
<template>
  <PopoverRoot
    v-bind="rootBindings"
    :open="active && open"
    @update:open="updateOpen"
    ><span ref="anchor" class="frame-general-anchor"
      ><PopoverTrigger as-child
        ><slot name="trigger"
          ><button class="frame-general-button" type="button">{{
            triggerLabel ?? 'More information'
          }}</button></slot
        ></PopoverTrigger
      ></span
    ><PopoverPortal :to="floatingTarget"
      ><PopoverContent
        ref="content"
        v-bind="{
          ...contentEvents,
          ...contentProps,
          ...$attrs,
          onCloseAutoFocus,
        }"
        class="frame-general-popup frame-advanced-popup frame-general-surface frame-overlay-surface"
        data-frame-overlay-owner
        :collision-boundary="collisionBoundary"
        :collision-padding="8"
        :side-offset="6"
        :style="{
          maxWidth: Math.max(0, bounds.width - 16) + 'px',
          maxHeight: Math.max(0, bounds.height - 16) + 'px',
        }"
        ><div ref="outlet" class="frame-overlay-outlet" /><div
          class="frame-general-popup-content"
          ><slot /><PopoverClose class="frame-general-button"
            ><slot name="close">Close</slot></PopoverClose
          ></div
        ><PopoverArrow
          class="frame-general-arrow" /></PopoverContent></PopoverPortal
  ></PopoverRoot>
</template>

<style lang="scss">
.frame-general-popup[data-frame-overlay-owner] {
  overflow: visible;
}

.frame-general-popup-content {
  display: flex;
  flex-direction: column;
  gap: inherit;
  min-height: 0;
  overflow: auto;
}
</style>
