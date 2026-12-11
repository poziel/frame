<script setup lang="ts">
import {computed, ref} from 'vue';
import {
  AlertDialogRoot,
  AlertDialogTrigger,
  AlertDialogPortal,
  AlertDialogOverlay,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogCancel,
  AlertDialogAction,
  useForwardPropsEmits,
  useEmitAsProps,
  type AlertDialogProps,
  type AlertDialogEmits,
  type AlertDialogContentProps,
  type AlertDialogContentEmits,
} from 'reka-ui';
import {useOverlayBoundary, provideOverlayOutlet} from './overlays';
import DialogLayer from './DialogLayer.vue';
import './styles/surfaces.scss';

defineOptions({inheritAttrs: false});

interface Props extends AlertDialogProps {

  /** Visible heading and accessible title of the overlay. */
  title: string;

  /** Supporting text associated with the overlay title. */

  description?: string;

  /** Text for the built-in trigger when no trigger slot is supplied. */

  triggerLabel?: string;

  /** Aligns footer actions to the left or right. @defaultValue 'right' */
  footerAlign?: 'left' | 'right';

  /** Properties forwarded to the overlay content primitive, separate from root state. */

  contentProps?: AlertDialogContentProps;

  /** Text for the default confirmation action, when that action is rendered. */

  confirmLabel?: string;

  /** Gives the confirmation action a danger fill. */
  destructive?: boolean;
}

const props = defineProps<Props>();
const emit = defineEmits<
  AlertDialogEmits &
    AlertDialogContentEmits & {
      /** Emitted when the built-in confirmation action is activated. */
      confirm: [];
    }
>();
const contentEvents = useEmitAsProps(emit);
const rootProps = computed(() => {
  const {
    title,
    description,
    triggerLabel,
    contentProps,
    footerAlign,
    confirmLabel,
    destructive,
    ...root
  } = props;
  return root;
});
const forwarded = useForwardPropsEmits(rootProps, emit);
const rootBindings = computed(() =>
  Object.fromEntries(
    Object.entries(forwarded.value).filter(
      ([key]) => !key.startsWith('on') || key.startsWith('onUpdate:')
    )
  )
);
const anchor = ref<HTMLElement>();
const {active, target, bounds} = useOverlayBoundary(() => anchor.value);
provideOverlayOutlet();
defineSlots<{
  /** Element that opens this overlay; defaults to the built-in trigger button. */ trigger?(): unknown;
  /** Body content below the title and optional description. */ default?(): unknown;
  /** Additional controls at the trailing end of the dialog header. */
  'header-actions'?(): unknown;
  /** Replaces the built-in footer actions. */ actions?(): unknown;
}>();
</script>
<template>
  <AlertDialogRoot v-slot="{open}" v-bind="rootBindings">
    <span ref="anchor" class="frame-general-anchor"
      ><AlertDialogTrigger as-child
        ><slot name="trigger"
          ><button type="button" class="frame-general-button">{{
            triggerLabel ?? title
          }}</button></slot
        ></AlertDialogTrigger
      ></span
    >
    <AlertDialogPortal v-if="active" :to="target">
      <DialogLayer :open="open" :bounds="bounds" :opener="anchor">
        <AlertDialogOverlay class="frame-general-backdrop" />
        <AlertDialogContent
          v-bind="{...contentEvents, ...contentProps, ...$attrs}"
          class="frame-general-dialog frame-general-surface frame-overlay-surface"
          data-frame-overlay-owner>
          <div ref="outlet" class="frame-overlay-outlet" />
          <header class="frame-dialog-header">
            <AlertDialogTitle as="h2" class="frame-dialog-heading">{{
              title
            }}</AlertDialogTitle>
            <slot name="header-actions" />
          </header>
          <div class="frame-dialog-body">
            <AlertDialogDescription
              v-if="description"
              class="frame-general-description"
              >{{ description }}</AlertDialogDescription
            >
            <slot />
          </div>
          <footer class="frame-dialog-footer" :data-align="footerAlign"
            ><slot name="actions"
              ><AlertDialogCancel class="frame-general-button"
                >Cancel</AlertDialogCancel
              ><AlertDialogAction
                class="frame-general-button"
                :class="{'frame-alert-confirm-danger': destructive}"
                @click="emit('confirm')"
                >{{ confirmLabel }}</AlertDialogAction
              ></slot
            ></footer
          >
        </AlertDialogContent>
      </DialogLayer>
    </AlertDialogPortal>
  </AlertDialogRoot>
</template>

<style lang="scss">
.frame-alert-confirm-danger.frame-general-button {
  /* Fill for a destructive confirmation. @token --frame-danger @context */
  background: color-mix(in srgb, var(--frame-danger) 40%, #721a13);
  color: white;
  border-color: transparent;
}

.frame-alert-confirm-danger.frame-general-button:hover {
  background: color-mix(in srgb, var(--frame-danger) 48%, #721a13);
}
</style>
