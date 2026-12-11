<script setup lang="ts">
import {computed, ref} from 'vue';
import {
  DialogRoot,
  DialogTrigger,
  DialogPortal,
  DialogOverlay,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
  useForwardPropsEmits,
  useEmitAsProps,
  type DialogRootProps,
  type DialogRootEmits,
  type DialogContentProps,
  type DialogContentEmits,
} from 'reka-ui';
import {useOverlayBoundary, provideOverlayOutlet} from './overlays';
import DialogLayer from './DialogLayer.vue';
import DrawerResizeHandle from './DrawerResizeHandle.vue';
import {useDrawerSize, type DrawerSide} from './drawer';
import './styles/surfaces.scss';

defineOptions({inheritAttrs: false});

interface Props extends DialogRootProps {

  /** Visible heading and accessible title of the overlay. */
  title: string;

  /** Displays the dialog at the center or attaches it to an edge. @defaultValue 'modal' */
  presentation?: 'modal' | 'drawer';

  /** Physical edge for drawer presentation. @defaultValue 'right' */
  drawerSide?: DrawerSide;

  /** Preferred opening-axis size for a drawer in CSS pixels. */
  drawerSize?: number;

  /** Shows the drawer's resize handle. @defaultValue false */
  resizable?: boolean;

  /** Visually hides the title while retaining its accessible dialog name. */

  hideTitle?: boolean;

  /** Controls the default footer; false removes the footer and its actions slot. */

  footer?: boolean;

  /** Supporting text associated with the overlay title. */

  description?: string;

  /** Text for the built-in trigger when no trigger slot is supplied. */

  triggerLabel?: string;

  /** Aligns footer actions to the left or right. @defaultValue 'right' */
  footerAlign?: 'left' | 'right';

  /** Properties forwarded to the overlay content primitive, separate from root state. */

  contentProps?: DialogContentProps;

  /** Reserved confirmation label; the current close-only footer does not render it. */

  confirmLabel?: string;
}

const props = withDefaults(defineProps<Props>(), {footer: true});
const emit = defineEmits<
  DialogRootEmits &
    DialogContentEmits & {
      /** Reserved confirmation event; the built-in close-only footer does not emit it. */
      confirm: [];
    }
>();
const contentEvents = useEmitAsProps(emit);
const rootProps = computed(() => {
  const {
    title,
    hideTitle,
    footer,
    description,
    triggerLabel,
    contentProps,
    footerAlign,
    presentation,
    drawerSide,
    drawerSize,
    resizable,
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
const side = computed(() => props.drawerSide ?? 'right');
const drawer = computed(() => props.presentation === 'drawer');
const {size, available, minimum} = useDrawerSize(
  () => side.value,
  () => layoutBounds.value,
  () => props.drawerSize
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
  <DialogRoot v-slot="{open}" v-bind="rootBindings">
    <span ref="anchor" class="frame-general-anchor"
      ><DialogTrigger as-child
        ><slot name="trigger"
          ><button type="button" class="frame-general-button">{{
            triggerLabel ?? title
          }}</button></slot
        ></DialogTrigger
      ></span
    >
    <DialogPortal v-if="active" :to="target">
      <DialogLayer
        :open="open"
        :bounds="bounds"
        :opener="anchor"
        :side="drawer ? side : undefined">
        <DialogOverlay class="frame-general-backdrop" />
        <DialogContent
          v-bind="{...contentEvents, ...contentProps, ...$attrs}"
          class="frame-general-dialog frame-general-surface frame-overlay-surface"
          :class="{'frame-general-drawer': drawer}"
          :style="drawer ? {'--_frame-drawer-size': size + 'px'} : undefined"
          data-frame-overlay-owner>
          <div ref="outlet" class="frame-overlay-outlet" />
          <header
            v-if="!hideTitle || $slots['header-actions']"
            class="frame-dialog-header">
            <DialogTitle
              as="h2"
              class="frame-dialog-heading"
              :class="{'frame-dialog-hidden-title': hideTitle}"
              >{{ title }}</DialogTitle
            >
            <slot name="header-actions" />
          </header>
          <DialogTitle v-else as="h2" class="frame-dialog-hidden-title">{{
            title
          }}</DialogTitle>
          <div class="frame-dialog-body">
            <DialogDescription
              v-if="description"
              class="frame-general-description"
              >{{ description }}</DialogDescription
            >
            <slot />
          </div>
          <footer
            v-if="footer !== false"
            class="frame-dialog-footer"
            :data-align="footerAlign"
            ><slot name="actions"
              ><DialogClose class="frame-general-button"
                >Close</DialogClose
              ></slot
            ></footer
          >
          <DrawerResizeHandle
            v-if="drawer && resizable"
            v-model="size"
            :side="side"
            :minimum="minimum"
            :maximum="available" />
        </DialogContent>
      </DialogLayer>
    </DialogPortal>
  </DialogRoot>
</template>
<style lang="scss" scoped>
.frame-dialog-hidden-title {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}
</style>
