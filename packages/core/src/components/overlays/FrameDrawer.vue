<script setup lang="ts">
import {computed, ref} from 'vue';
import {
  DrawerRoot,
  DrawerTrigger,
  DrawerPortal,
  DrawerOverlay,
  DrawerContent,
  DrawerTitle,
  DrawerDescription,
  DrawerClose,
  useForwardPropsEmits,
  useEmitAsProps,
  type DrawerRootProps,
  type DrawerRootEmits,
  type DrawerContentProps,
  type DrawerContentEmits,
} from 'reka-ui';
import {useOverlayBoundary, provideOverlayOutlet} from './overlays';
import DrawerResizeHandle from './DrawerResizeHandle.vue';
import {drawerSide, drawerSwipe, useDrawerSize, type DrawerSide} from './drawer';
import DialogLayer from './DialogLayer.vue';
import './styles/surfaces.scss';

defineOptions({inheritAttrs: false});

interface Props extends DrawerRootProps {

  /** Initial open state when open is uncontrolled. @defaultValue false */
  defaultOpen?: DrawerRootProps['defaultOpen'];

  /** Initial uncontrolled snap point; omission lets the drawer choose its normal starting position. */
  defaultSnapPoint?: DrawerRootProps['defaultSnapPoint'];

  /** Visible heading and accessible title of the overlay. */
  title: string;

  /** Edge occupied by the drawer. If omitted, uses the edge of swipeDirection. */
  side?: DrawerSide;

  /** Preferred opening-axis size in CSS pixels, constrained to available space. */
  size?: number;

  /** Shows a pointer- and keyboard-operable resize handle. @defaultValue false */
  resizable?: boolean;

  /** Supporting text associated with the overlay title. */

  description?: string;

  /** Text for the built-in trigger when no trigger slot is supplied. */

  triggerLabel?: string;

  /** Aligns footer actions to the left or right. @defaultValue 'right' */
  footerAlign?: 'left' | 'right';

  /** Properties forwarded to the overlay content primitive, separate from root state. */

  contentProps?: DrawerContentProps;

  /** Reserved confirmation label; the current close-only footer does not render it. */

  confirmLabel?: string;
}

const props = defineProps<Props>();
const emit = defineEmits<
  Omit<
    DrawerRootEmits,
    'update:open' | 'update:openComplete' | 'update:snapPoint'
  > &
    Omit<DrawerContentEmits, 'openAutoFocus' | 'closeAutoFocus'> & {
      /** Requests an open-state change with cancellable cause details. */
      'update:open': DrawerRootEmits['update:open'];
      /** Reports completion of the opening or closing transition. */
      'update:openComplete': DrawerRootEmits['update:openComplete'];
      /** Requests a new active snap point after drawer movement. */
      'update:snapPoint': DrawerRootEmits['update:snapPoint'];
      /** Before the drawer receives initial focus; preventDefault overrides automatic focusing. */
      openAutoFocus: DrawerContentEmits['openAutoFocus'];
      /** Before focus returns after closing; preventDefault overrides automatic restoration. */
      closeAutoFocus: DrawerContentEmits['closeAutoFocus'];
      /** Reserved confirmation event; the built-in close-only footer does not emit it. */
      confirm: [];
    }
>();
const contentEvents = useEmitAsProps(emit);
const side = computed(
  () => props.side ?? drawerSide[props.swipeDirection ?? 'down']
);
const rootProps = computed(() => {
  const {
    title,
    description,
    triggerLabel,
    contentProps,
    footerAlign,
    side: placement,
    size,
    resizable,
    swipeDirection,
    confirmLabel,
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
const {active, target, bounds, layoutBounds} = useOverlayBoundary(
  () => anchor.value
);
provideOverlayOutlet();
const {size, available, minimum} = useDrawerSize(
  () => side.value,
  () => layoutBounds.value,
  () => props.size
);
defineSlots<{
  /** Element that opens this overlay; defaults to the built-in trigger button. */ trigger?(): unknown;
  /** Body content below the title and optional description. */ default?(): unknown;
  /** Additional controls at the trailing end of the dialog header. */
  'header-actions'?(): unknown;
  /** Replaces the built-in footer actions. */ actions?(): unknown;
}>();
</script>
<template>
  <DrawerRoot
    v-slot="{open}"
    v-bind="rootBindings"
    :swipe-direction="swipeDirection ?? drawerSwipe[side]">
    <span ref="anchor" class="frame-general-anchor"
      ><DrawerTrigger as-child
        ><slot name="trigger"
          ><button type="button" class="frame-general-button">{{
            triggerLabel ?? title
          }}</button></slot
        ></DrawerTrigger
      ></span
    >
    <DrawerPortal v-if="active" :to="target">
      <DialogLayer :open="open" :bounds="bounds" :opener="anchor" :side="side">
        <DrawerOverlay class="frame-general-backdrop" />
        <DrawerContent
          v-bind="{...contentEvents, ...contentProps, ...$attrs}"
          class="frame-general-dialog frame-general-drawer frame-general-surface frame-overlay-surface"
          data-frame-overlay-owner
          :style="{'--_frame-drawer-size': size + 'px'}">
          <div
            ref="outlet"
            class="frame-overlay-outlet"
            data-reka-swipe-ignore />
          <header class="frame-dialog-header">
            <DrawerTitle as="h2" class="frame-dialog-heading">{{
              title
            }}</DrawerTitle>
            <slot name="header-actions" />
          </header>
          <div class="frame-dialog-body">
            <DrawerDescription
              v-if="description"
              class="frame-general-description"
              >{{ description }}</DrawerDescription
            >
            <slot />
          </div>
          <footer class="frame-dialog-footer" :data-align="footerAlign"
            ><slot name="actions"
              ><DrawerClose class="frame-general-button"
                >Close</DrawerClose
              ></slot
            ></footer
          >
          <DrawerResizeHandle
            v-if="resizable"
            v-model="size"
            :side="side"
            :minimum="minimum"
            :maximum="available" />
        </DrawerContent>
      </DialogLayer>
    </DrawerPortal>
  </DrawerRoot>
</template>
