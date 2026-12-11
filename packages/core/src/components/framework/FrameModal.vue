<script setup lang="ts">
import {ComponentSourceRenderer, type ComponentSource} from '../shared/componentSource';
import Icon from '../data-display/Icon.vue';
import type {IconProps} from '../data-display/Icon.vue';
import '../overlays/styles/surfaces.scss';
import OverlayScrollbars from '../layout/OverlayScrollbars.vue';
import FrameDragPreview from '../overlays/FrameDragPreview.vue';
import DrawerResizeHandle from '../overlays/DrawerResizeHandle.vue';
import {useDrawerSize, type DrawerSide} from '../overlays/drawer';
import {PointerDrag} from '../../framework/layout/pointerDrag';
import {computed, defineComponent, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch} from 'vue';
import {DialogRoot, DialogContent, DialogTitle, injectDialogRootContext} from 'reka-ui';
import type {PanelAction} from '../../framework/views/panelAction';
import {fitModal, initialModal, resizeModal, type ModalEdge, type ModalRect} from './modal';
import PanelActions from './PanelActions.vue';
import FrameIconButton from '../actions/FrameIconButton.vue';
import {
  insetOverlayBounds,
  containsOverlayFocus,
  provideOverlayActivity,
  provideOverlayOutlet,
  intersectOverlayBounds,
  overlayLayerStyle,
  useOverlayBoundary,
  viewportBounds,
} from '../overlays/overlays';

const props = withDefaults(
  defineProps<{
    /** Visible heading and accessible name for this presentation. */
    title: string;
    /** Vue icon component shown beside the presentation title. */
    icon?: ComponentSource<IconProps>;
    /** Header action definitions; available actions overflow when the header cannot fit them. */
    actions?: readonly PanelAction[];
    /** Optional element constraining modal geometry in addition to the owning overlay boundary. */
    bounds?: HTMLElement;
    /** Whether this modal is the active interactive presentation; defaults to true. */
    active?: boolean;
    /** Initial modal width in pixels, fitted to the available bounds. */
    width?: number;
    /** Initial modal height in pixels, fitted to the available bounds. */
    height?: number;
    /** Places the surface at the center or attaches it to an edge. */
    presentation?: 'modal' | 'drawer';
    /** Physical edge for drawer presentation. */
    drawerSide?: DrawerSide;
    /** Alignment of the custom footer actions. */
    footerAlign?: 'left' | 'right';
    /** Minimum modal height in pixels, subject to the available bounds. */
    minHeight?: number;
    /** Initial maximized presentation state. */
    maximized?: boolean;
    /** Content padding in pixels or a CSS shorthand; omission uses the modal theme token. */
    contentPadding?: number | string;
    /** Allows moving the modal with pointer and keyboard controls; defaults to true. */
    draggable?: boolean;
    /** Allows resizing by pointer and keyboard; only centered modals enable it by default. */
    resizable?: boolean;
    /** Offers modal maximize and restore interaction; defaults to true. */
    maximizable?: boolean;
    /** Displays the title-bar close button; defaults to true. */
    showCloseButton?: boolean;
    /** Stacking position within the owning modal overlay layer; defaults to zero. */
    layer?: number;
  }>(),
  {
    active: true,
    layer: 0,
    draggable: true,
    resizable: undefined,
    presentation: 'modal',
    drawerSide: 'right',
    maximizable: true,
    showCloseButton: true,
  }
);
const emit = defineEmits<{
  /** Requests dismissal of this presentation without disposing its owning controller. */
  close: [];
}>();
// Frame restores focus when a presentation is disposed, not when another modal activates.
const FrameFocusOwner = defineComponent({
  setup() {
    const context = injectDialogRootContext();
    onMounted(() => {
      context.triggerElement.value = undefined;
    });
    return () => null;
  },
});
const dialog = ref<HTMLElement>();
provideOverlayOutlet();
const {
  bounds: boundary,
  target,
  getBounds,
  scale,
} = useOverlayBoundary(() => props.bounds ?? dialog.value);
const layerBounds = ref(viewportBounds());
const layerStyle = computed(() => ({
  ...overlayLayerStyle(layerBounds.value),
  zIndex: 60 + props.layer * 2,
}));
const maximized = ref(props.maximized ?? false);
provideOverlayActivity(computed(() => props.active));

const drawer = computed(() => props.presentation === 'drawer');
const canDrag = computed(() => !drawer.value && props.draggable);
const canMaximize = computed(() => !drawer.value && props.maximizable);
const canResize = computed(() => props.resizable ?? !drawer.value);
const area = reactive<ModalRect>({x: 6, y: 40, width: 800, height: 600});
const rect = reactive<ModalRect>({...area});
const {
  size: drawerSize,
  horizontal,
  available,
  minimum,
} = useDrawerSize(
  () => props.drawerSide,
  () => area,
  () => (horizontal.value ? props.width : props.height)
);
const style = computed(() => {
  const box = drawer.value
    ? {
        x:
          area.x +
          (props.drawerSide === 'right' ? area.width - drawerSize.value : 0),
        y:
          area.y +
          (props.drawerSide === 'bottom' ? area.height - drawerSize.value : 0),
        width: horizontal.value ? drawerSize.value : area.width,
        height: horizontal.value ? area.height : drawerSize.value,
      }
    : maximized.value
      ? area
      : rect;
  return {
    left: `${box.x}px`,
    top: `${box.y}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
  };
});
let previousFocus: HTMLElement | null = null;
let observer: ResizeObserver | undefined;
let stopGesture: (() => void) | undefined;
const dragPoint = ref<{x: number; y: number}>();
let initialized = false;
function measure() {
  const requested = props.bounds?.getBoundingClientRect();
  layerBounds.value = requested
    ? intersectOverlayBounds(getBounds(), requested)
    : getBounds();
  const physical = layerBounds.value;
  const bounds = insetOverlayBounds(
    {
      left: physical.left / scale.value,
      top: physical.top / scale.value,
      width: physical.width / scale.value,
      height: physical.height / scale.value,
    },
    drawer.value ? 0 : undefined
  );
  Object.assign(area, {
    x: bounds.left,
    y: bounds.top,
    width: bounds.width,
    height: bounds.height,
  });
  if (!initialized) {
    Object.assign(
      rect,
      initialModal(area, props.width, props.height, props.minHeight)
    );
    initialized = true;
  } else Object.assign(rect, fitModal(rect, area, props.minHeight));
}
function focusInitial() {
  (
    dialog.value?.querySelector<HTMLElement>(
      '[data-modal-autofocus], [autofocus], input:not(:disabled), textarea:not(:disabled), select:not(:disabled)'
    ) ?? dialog.value
  )?.focus();
}
function escape(event: KeyboardEvent) {
  if (event.defaultPrevented) return;
  event.preventDefault();
  if (!props.active || event.isComposing) return;
  event.stopPropagation();
  emit('close');
}
function ownsPopup(target: HTMLElement) {
  const popup = target.closest<HTMLElement>(
    '.frame-select-popup, .frame-advanced-popup, .frame-date-popover, .frame-color-picker-popover'
  );
  if (
    !popup?.id ||
    popup.closest('.frame-overlays') !==
      dialog.value?.closest('.frame-overlays')
  )
    return false;
  // Reka portals keep their logical owner through the trigger's ARIA relationship.
  return Array.from(
    dialog.value?.querySelectorAll<HTMLElement>(
      '[aria-controls], [aria-owns]'
    ) ?? []
  ).some((control) =>
    [
      control.getAttribute('aria-controls'),
      control.getAttribute('aria-owns'),
    ].some((ids) => ids?.split(/\s+/).includes(popup.id))
  );
}
function focusGuard(event: FocusEvent) {
  const target = event.target as HTMLElement;
  if (
    props.active &&
    dialog.value &&
    !containsOverlayFocus(dialog.value, target) &&
    !target.closest('.frame-menu, .palette-backdrop') &&
    !ownsPopup(target)
  )
    focusInitial();
}
function toggleMaximize() {
  if (!canMaximize.value) return;
  stopGesture?.();
  maximized.value = !maximized.value;
}
function begin(event: PointerEvent, edge?: ModalEdge) {
  if (
    !props.active ||
    (edge ? !canResize.value : !canDrag.value) ||
    maximized.value ||
    event.button !== 0
  )
    return;
  if (
    !edge &&
    (event.target as HTMLElement).closest('button, input, a, select, textarea')
  )
    return;
  event.preventDefault();
  stopGesture?.();
  const origin = {...rect};
  const x = event.clientX,
    y = event.clientY;
  let committed = false;
  const gesture = new PointerDrag(event, {
    scope: dialog.value,
    move(next) {
      if (!edge) dragPoint.value = next;
      Object.assign(
        rect,
        edge
          ? resizeModal(
              origin,
              edge,
              (next.x - x) / scale.value,
              (next.y - y) / scale.value,
              area,
              props.minHeight
            )
          : fitModal(
              {
                ...origin,
                x: origin.x + (next.x - x) / scale.value,
                y: origin.y + (next.y - y) / scale.value,
              },
              area,
              props.minHeight
            )
      );
    },
    drop() {
      committed = true;
    },
    end() {
      if (!committed) Object.assign(rect, origin);
      dragPoint.value = undefined;
      stopGesture = undefined;
    },
  });
  stopGesture = gesture.cancel;
}
watch(
  () => [props.active, canDrag.value, canResize.value],
  () => stopGesture?.()
);
function headerKey(event: KeyboardEvent) {
  if (
    !props.active ||
    drawer.value ||
    (event.shiftKey ? !canResize.value : !canDrag.value) ||
    !event.altKey ||
    maximized.value ||
    !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)
  )
    return;
  event.preventDefault();
  event.stopPropagation();
  const dx =
    event.key === 'ArrowLeft' ? -10 : event.key === 'ArrowRight' ? 10 : 0;
  const dy = event.key === 'ArrowUp' ? -10 : event.key === 'ArrowDown' ? 10 : 0;
  Object.assign(
    rect,
    event.shiftKey
      ? resizeModal(rect, 'se', dx, dy, area, props.minHeight)
      : fitModal(
          {...rect, x: rect.x + dx, y: rect.y + dy},
          area,
          props.minHeight
        )
  );
}
onMounted(() => {
  previousFocus = document.activeElement as HTMLElement;
  measure();
  observer = new ResizeObserver(measure);
  if (props.bounds) observer.observe(props.bounds);
  window.addEventListener('resize', measure);
  document.addEventListener('focusin', focusGuard);
  if (props.active) focusInitial();
});
watch(
  () => props.bounds,
  () => {
    measure();
    observer?.disconnect();
    if (props.bounds) observer?.observe(props.bounds);
  },
  {flush: 'post'}
);
if (boundary) watch(boundary, measure);
watch(scale, measure);
watch(drawer, measure);
watch(
  () => props.active,
  async (active) => {
    if (active) {
      await nextTick();
      focusInitial();
    }
  }
);
onBeforeUnmount(() => {
  stopGesture?.();
  observer?.disconnect();
  window.removeEventListener('resize', measure);
  document.removeEventListener('focusin', focusGuard);
  if (props.active)
    void nextTick(() => {
      if (previousFocus?.isConnected && !previousFocus.closest('[inert]'))
        previousFocus.focus();
    });
});
defineSlots<{
  /** Optional pointer-following representation while moving the dialog. */
  'drag-preview'?(props: {title: string}): unknown;
  /** Modal body rendered within the configured content padding. */ default?(): unknown;
  /** Additional title-bar controls before window actions. */ 'header-actions'?(): unknown;
  /** Optional footer content; omission reserves no footer area. */ footer?(): unknown;
}>();
</script>
<template>
  <DialogRoot :open="active" :modal="false"
    ><Teleport :to="target"
      ><div
        class="frame-modal-layer frame-overlay-interactive"
        :style="layerStyle"
        :inert="!active || undefined"
        @contextmenu.prevent
        ><div class="frame-modal-backdrop" /><DialogContent
          force-mount
          as-child
          :aria-describedby="undefined"
          @escape-key-down="escape"
          @pointer-down-outside.prevent
          @interact-outside.prevent
          @open-auto-focus.prevent="focusInitial"
          @close-auto-focus.prevent
          ><section
            ref="dialog"
            :aria-modal="active ? true : undefined"
            tabindex="-1"
            class="frame-modal frame-overlay-surface frame-scroll-scope"
            data-frame-overlay-owner
            :class="{maximized: !drawer && maximized, 'no-drag': !canDrag}"
            :data-drawer-side="drawer ? drawerSide : undefined"
            :style="style">
            <div ref="outlet" class="frame-overlay-outlet" />
            <header
              class="frame-modal-header frame-dialog-header"
              tabindex="0"
              :aria-label="
                canDrag || (!drawer && canResize)
                  ? 'Move or resize modal'
                  : title
              "
              @pointerdown="begin($event)"
              @dblclick.self="toggleMaximize"
              @keydown="headerKey"
              ><ComponentSourceRenderer
                :component="Icon"
                shorthand="name"
                v-if="icon"
                :source="icon"
                class="modal-icon" /><DialogTitle
                as="h2"
                class="frame-dialog-heading"
                @dblclick="toggleMaximize"
                >{{ title }}</DialogTitle
              ><PanelActions :actions="actions" /><slot
                name="header-actions" /><span
                v-if="
                  canMaximize && (actions?.length || $slots['header-actions'])
                "
                class="frame-modal-header-separator"
                role="separator"
                aria-orientation="vertical" /><FrameIconButton
                v-if="canMaximize"
                :label="maximized ? 'Restore modal' : 'Maximize modal'"
                :icon="maximized ? 'screen-normal' : 'screen-full'"
                tooltip-placement="bottom"
                @click="toggleMaximize" /><FrameIconButton
                v-if="showCloseButton"
                label="Close modal"
                icon="close"
                @click="emit('close')"
            /></header>
            <div
              class="frame-modal-content"
              :style="{
                padding:
                  typeof contentPadding === 'number'
                    ? `${contentPadding}px`
                    : contentPadding,
              }"
              ><slot /></div
            ><footer
              v-if="$slots.footer"
              class="frame-modal-footer frame-dialog-footer"
              :data-align="footerAlign"
              ><slot name="footer"
            /></footer>
            <DrawerResizeHandle
              v-if="drawer && active && canResize"
              v-model="drawerSize"
              :side="drawerSide"
              :minimum="minimum"
              :maximum="available" />
            <template v-else-if="!drawer && canResize && !maximized"
              ><div
                v-for="edge in [
                  'n',
                  's',
                  'e',
                  'w',
                  'ne',
                  'nw',
                  'se',
                  'sw',
                ] as const"
                :key="edge"
                class="modal-resize"
                :class="edge"
                aria-hidden="true"
                @pointerdown="begin($event, edge)"
            /></template> </section></DialogContent></div
      ><OverlayScrollbars :root="dialog" /></Teleport
    ><FrameDragPreview
      v-if="dragPoint"
      class="frame-modal-drag-preview"
      :anchor="dialog"
      :x="dragPoint.x"
      :y="dragPoint.y"
      ><slot name="drag-preview" :title="title">{{
        title
      }}</slot></FrameDragPreview
    ><FrameFocusOwner
  /></DialogRoot>
</template>

<style lang="scss">
@use '../../styles/mixins/surfaces';

.frame-modal-layer {
  position: fixed;
  inset: 0;
  /* Value of font for .frame-modal-layer. @token --frame-modal-layer-font */
  --_frame-default-modal-layer-font-5a4faa6201: 12px system-ui;
  font: var(
    --frame-modal-layer-font,
    var(--_frame-default-modal-layer-font-5a4faa6201)
  );
  /* Foreground for .frame-modal-layer. @token --frame-modal-layer-color */
  --_frame-default-modal-layer-color-d589627b52: #d0d2d4;
  color: var(
    --frame-modal-layer-color,
    var(--_frame-default-modal-layer-color-d589627b52)
  );
}

.frame-modal-layer,
.frame-modal-layer * {
  box-sizing: border-box;
}

.frame-modal-backdrop {
  position: absolute;
  inset: 0;
  /* Background for .frame-modal-backdrop. @token --frame-modal-backdrop-background */
  --_frame-default-modal-backdrop-background-be5275b5b5: #0006;
  background: var(
    --frame-modal-backdrop-background,
    var(--_frame-default-modal-backdrop-background-be5275b5b5)
  );
}

.frame-modal {
  position: fixed;
  display: flex;
  flex-direction: column;
  /* Neutral divider color for content boundaries, tracks, and structural separators. @token --frame-line @context */
  /* Shared corner radius of panel containers and larger floating surfaces. @token --frame-panel-radius @context */
  /* Shared translucent fill for floating surfaces over the application canvas. @token --frame-overlay-background @context */
  @include surfaces.framed-surface(
    1px solid var(--frame-line),
    var(--frame-panel-radius),
    var(--frame-overlay-background)
  );
  /* Blur and saturation treatment behind shared translucent floating surfaces. @token --frame-overlay-backdrop-filter @context */
  backdrop-filter: var(--frame-overlay-backdrop-filter);
  /* Elevation shadow separating floating overlays from underlying content. @token --frame-overlay-shadow @context */
  box-shadow: var(--frame-overlay-shadow);
  /* Outline for .frame-modal. @token --frame-modal-outline */
  --_frame-default-modal-outline-e6ed6df6b7: none;
  outline: var(
    --frame-modal-outline,
    var(--_frame-default-modal-outline-e6ed6df6b7)
  );
}

.modal-icon {
  /* Width for .modal-icon. @token --frame-modal-icon-width */
  --_frame-default-modal-icon-width-1be3aabd2a: 16px;
  width: var(
    --frame-modal-icon-width,
    var(--_frame-default-modal-icon-width-1be3aabd2a)
  );
  /* Height for .modal-icon. @token --frame-modal-icon-height */
  --_frame-default-modal-icon-height-37dd9efb0d: 16px;
  height: var(
    --frame-modal-icon-height,
    var(--_frame-default-modal-icon-height-37dd9efb0d)
  );
}

.frame-modal-content {
  /* Minimum height for .frame-modal-content. @token --frame-modal-content-min-height */
  --_frame-default-modal-content-min-height-42b6bcd057: 0;
  min-height: var(
    --frame-modal-content-min-height,
    var(--_frame-default-modal-content-min-height-42b6bcd057)
  );
  flex: 1;
  overflow: auto;
}

.modal-resize {
  position: absolute;
  touch-action: none;
}

.modal-resize.n,
.modal-resize.s {
  /* Height for .modal-resize.n, .modal-resize.s. @token --frame-modal-resize-n-height */
  --_frame-default-modal-resize-n-height-f1f40ac622: 8px;
  height: var(
    --frame-modal-resize-n-height,
    var(--_frame-default-modal-resize-n-height-f1f40ac622)
  );
  left: 10px;
  right: 10px;
  cursor: ns-resize;
}

.modal-resize.n {
  top: -4px;
}

.modal-resize.s {
  bottom: -4px;
}

.modal-resize.e,
.modal-resize.w {
  /* Width for .modal-resize.e, .modal-resize.w. @token --frame-modal-resize-e-width */
  --_frame-default-modal-resize-e-width-1195d78c34: 8px;
  width: var(
    --frame-modal-resize-e-width,
    var(--_frame-default-modal-resize-e-width-1195d78c34)
  );
  top: 10px;
  bottom: 10px;
  cursor: ew-resize;
}

.modal-resize.e {
  right: -4px;
}

.modal-resize.w {
  left: -4px;
}

.modal-resize.ne,
.modal-resize.nw,
.modal-resize.se,
.modal-resize.sw {
  /* Width for .modal-resize.ne, .modal-resize.nw, .modal-resize.se, .modal-resize.sw. @token --frame-modal-resize-ne-width */
  --_frame-default-modal-resize-ne-width-15e0e4b060: 16px;
  width: var(
    --frame-modal-resize-ne-width,
    var(--_frame-default-modal-resize-ne-width-15e0e4b060)
  );
  /* Height for .modal-resize.ne, .modal-resize.nw, .modal-resize.se, .modal-resize.sw. @token --frame-modal-resize-ne-height */
  --_frame-default-modal-resize-ne-height-f926fa1400: 16px;
  height: var(
    --frame-modal-resize-ne-height,
    var(--_frame-default-modal-resize-ne-height-f926fa1400)
  );
}

.modal-resize.ne {
  top: -5px;
  right: -5px;
  cursor: nesw-resize;
}

.modal-resize.nw {
  top: -5px;
  left: -5px;
  cursor: nwse-resize;
}

.modal-resize.se {
  bottom: -5px;
  right: -5px;
  cursor: nwse-resize;
}

.modal-resize.sw {
  bottom: -5px;
  left: -5px;
  cursor: nesw-resize;
}

.frame-modal {
  /* Foreground for .frame-modal. @token --frame-modal-color */
  --_frame-default-modal-color-2e0972ca74: #d4d4d4;
  color: var(--frame-modal-color, var(--_frame-default-modal-color-2e0972ca74));
}

.frame-modal-content {
  /* Internal spacing for .frame-modal-content. @token --frame-modal-content-padding */
  --_frame-default-modal-content-padding-c751aac5c4: 0;
  padding: var(
    --frame-modal-content-padding,
    var(--_frame-default-modal-content-padding-c751aac5c4)
  );
}

.frame-modal:not(.no-drag) .frame-modal-header {
  cursor: move;
  touch-action: none;
}

.frame-modal-header-separator {
  align-self: stretch;
  /* Width for .frame-modal-header-separator. @token --frame-modal-header-separator-width */
  --_frame-default-modal-header-separator-width-c835aaefed: 1px;
  width: var(
    --frame-modal-header-separator-width,
    var(--_frame-default-modal-header-separator-width-c835aaefed)
  );
  /* Outer spacing for .frame-modal-header-separator. @token --frame-modal-header-separator-margin */
  --_frame-default-modal-header-separator-margin-af197dead3: 7px 2px;
  margin: var(
    --frame-modal-header-separator-margin,
    var(--_frame-default-modal-header-separator-margin-af197dead3)
  );
  /* Neutral divider color for content boundaries, tracks, and structural separators. @token --frame-line @context */
  background: var(--frame-line);
  flex-shrink: 0;
}
</style>
