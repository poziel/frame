<script setup lang="ts">
import {computed, inject, onBeforeUnmount, onMounted, ref, watch} from 'vue';
import {DialogRoot, DialogContent, DialogTitle, VisuallyHidden} from 'reka-ui';
import {frameKey} from '../../framework/useFrame';
import {fitOverlay, overlayLayerStyle, provideOverlayActivity, provideOverlayOutlet, useOverlayBoundary} from '../overlays/overlays';
import OverlayScrollbars from '../layout/OverlayScrollbars.vue';

defineOptions({inheritAttrs: false});
const props = defineProps<{
  title: string;
  position?: 'top' | 'center';
  panel?: boolean;
  scroll?: boolean;
  inline?: boolean;
  /** Preferred viewport CSS-pixel center; unavailable space keeps the surface inside its boundary. */
  horizontalCenter?: number;
}>();
const emit = defineEmits<{close: []}>();
const frame = inject(frameKey, undefined);
const origin = ref<HTMLElement>(),
  content = ref<HTMLElement>();
const surface = computed(() => content.value?.closest<HTMLElement>('.palette'));
const {active, target, getBounds, scale} = useOverlayBoundary(
  () => origin.value
);
provideOverlayActivity(computed(() => (props.inline ? active.value : true)));
provideOverlayOutlet();
const position = computed(
  () => props.position ?? frame?.layout.quickInputPosition ?? 'top'
);
const layerStyle = computed(() => overlayLayerStyle(getBounds()));
const surfaceWidth = ref(0);
let surfaceObserver: ResizeObserver | undefined;
/** Measures physical width so alignment stays correct through zoom and theme changes. */
function measureSurface(): void {
  surfaceWidth.value = surface.value?.getBoundingClientRect().width ?? 0;
}
// CSS zoom changes physical width without changing ResizeObserver's CSS content box.
watch(scale, measureSurface, {flush: 'post'});
watch(
  surface,
  (element) => {
    surfaceObserver?.disconnect();
    if (element) surfaceObserver?.observe(element);
    measureSurface();
  },
  {flush: 'post'}
);
onMounted(() => {
  surfaceObserver = new ResizeObserver(measureSurface);
  if (surface.value) surfaceObserver.observe(surface.value);
  measureSurface();
});
const horizontalOffset = computed(() => {
  const center = props.horizontalCenter;
  if (center === undefined || !Number.isFinite(center) || !surfaceWidth.value)
    return undefined;
  const bounds = getBounds();
  const aligned = fitOverlay(
    {
      left: center - surfaceWidth.value / 2,
      top: bounds.top,
      width: surfaceWidth.value,
      height: 0,
    },
    bounds,
    8
  );
  const defaultLeft = bounds.left + (bounds.width - surfaceWidth.value) / 2;
  return `${(aligned.left - defaultLeft) / scale.value}px`;
});
const surfaceStyle = computed(() => ({
  maxHeight: `${Math.max(0, Math.min(420, (getBounds().height - 12) / scale.value))}px`,
  maxWidth: `${Math.max(0, (getBounds().width - 16) / scale.value)}px`,
  minHeight: '0',
  position:
    horizontalOffset.value === undefined ? undefined : ('relative' as const),
  left: horizontalOffset.value,
}));
const previousFocus =
  typeof document === 'undefined'
    ? undefined
    : (document.activeElement as HTMLElement | null);
function focusInitial(event: Event) {
  event.preventDefault();
  const panel =
    surface.value ??
    (event.target instanceof HTMLElement ? event.target : undefined);
  const first =
    panel?.querySelector<HTMLElement>('[data-quick-autofocus], [autofocus]') ??
    panel?.querySelector<HTMLElement>(
      'input:not(:disabled), textarea:not(:disabled), button:not(:disabled), [tabindex="0"]'
    );
  (first ?? panel)?.focus();
}
function escape(event: KeyboardEvent) {
  if (event.defaultPrevented || event.isComposing) return;
  event.preventDefault();
  event.stopPropagation();
  emit('close');
}
onBeforeUnmount(() => {
  surfaceObserver?.disconnect();
  if (!props.inline && previousFocus?.isConnected) previousFocus.focus();
});
</script>
<template>
  <section
    v-if="inline"
    v-bind="$attrs"
    class="palette frame-overlay-surface frame-box-scope frame-control-scope frame-shell-text frame-scroll-scope quick-overlay-inline"
    :class="{'quick-panel': panel}"
    :aria-label="title"
    @keydown.esc.stop.prevent="emit('close')">
    <slot name="header" />
    <div
      class="quick-overlay-content"
      style="
        min-height: 0;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        flex: 1 1 auto;
      "
      ><slot
    /></div>
    <slot name="footer" />
  </section>
  <template v-else>
    <span ref="origin" hidden />
    <DialogRoot :open="true" :modal="false">
      <Teleport :to="target">
        <div
          class="palette-backdrop frame-overlay-layer frame-overlay-interactive frame-box-scope frame-control-scope frame-shell-text frame-scroll-scope"
          :class="{'position-center': position === 'center'}"
          :style="layerStyle"
          @pointerdown.self.prevent="emit('close')">
          <DialogContent
            as="section"
            v-bind="$attrs"
            class="palette frame-overlay-surface"
            data-frame-overlay-owner
            :class="{'quick-panel': panel}"
            :style="surfaceStyle"
            :aria-describedby="undefined"
            :aria-label="title"
            :aria-labelledby="undefined"
            aria-modal="true"
            @escape-key-down="escape"
            @pointer-down-outside.prevent
            @interact-outside.prevent
            @open-auto-focus="focusInitial"
            @close-auto-focus.prevent>
            <VisuallyHidden as-child
              ><DialogTitle>{{ title }}</DialogTitle></VisuallyHidden
            >
            <div ref="outlet" class="frame-overlay-outlet" /><slot
              name="header" />
            <div
              ref="content"
              class="quick-overlay-content"
              :style="{
                minHeight: '0',
                overflow: scroll ? 'auto' : 'hidden',
                display: scroll ? 'block' : 'flex',
                flexDirection: 'column',
                flex: '1 1 auto',
              }"
              ><slot
            /></div>
            <slot name="footer" />
          </DialogContent>
        </div>
        <OverlayScrollbars v-if="surface" :root="surface" />
      </Teleport>
    </DialogRoot>
  </template>
</template>

<style lang="scss">
.palette.quick-overlay-inline {
  width: 100%;
  max-height: 100%;
}
/* One quick-input surface, with no dimming or blur over the workbench. */
.palette-backdrop {
  z-index: 20;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  /* Internal spacing for .palette-backdrop. @token --frame-One-quick-input-surface-padding */
  --_frame-default-One-quick-input-surface-padding-b55c66237b: 6px 8px;
  padding: var(
    --frame-One-quick-input-surface-padding,
    var(--_frame-default-One-quick-input-surface-padding-b55c66237b)
  );
}

.palette {
  /* Width for .palette. @token --frame-palette-width */
  --_frame-default-palette-width-413af10ee4: 600px;
  width: var(
    --frame-palette-width,
    var(--_frame-default-palette-width-413af10ee4)
  );
  /* Maximum width for .palette. @token --frame-palette-max-width */
  --_frame-default-palette-max-width-27ed04f316: 100%;
  max-width: var(
    --frame-palette-max-width,
    var(--_frame-default-palette-max-width-27ed04f316)
  );
  /* Maximum height for .palette. @token --frame-palette-max-height */
  --_frame-default-palette-max-height-a0cd1199ad: min(
    420px,
    calc(100dvh - 12px)
  );
  max-height: var(
    --frame-palette-max-height,
    var(--_frame-default-palette-max-height-a0cd1199ad)
  );
  display: flex;
  flex-direction: column;
  /* Background for .palette. @token --frame-palette-background */
  --_frame-default-palette-background-ecccd12011: #202325;
  background: var(
    --frame-palette-background,
    var(--_frame-default-palette-background-ecccd12011)
  );
  /* Border for .palette. @token --frame-quick-border-color */
  --_frame-default-quick-border-color-323e02e361: #32383b;
  /* Border for .palette. @token --frame-palette-border */
  --_frame-default-palette-border-0673f110a1: 1px solid
    var(
      --frame-quick-border-color,
      var(--_frame-default-quick-border-color-323e02e361)
    );
  border: var(
    --frame-palette-border,
    var(--_frame-default-palette-border-0673f110a1)
  );
  /* Corner radius for .palette. @token --frame-palette-border-radius */
  --_frame-default-palette-border-radius-7d167802c2: var(--frame-radius-large);
  /* Large shared corner radius used by panel and menu containers. @token --frame-radius-large @context */
  border-radius: var(
    --frame-palette-border-radius,
    var(--_frame-default-palette-border-radius-7d167802c2)
  );
  /* Internal spacing for .palette. @token --frame-palette-padding */
  --_frame-default-palette-padding-2afb541657: 6px;
  padding: var(
    --frame-palette-padding,
    var(--_frame-default-palette-padding-2afb541657)
  );
  /* Elevation shadow for .palette. @token --frame-palette-box-shadow */
  --_frame-default-palette-box-shadow-b9c24b2184: 0 9px 28px #0006;
  box-shadow: var(
    --frame-palette-box-shadow,
    var(--_frame-default-palette-box-shadow-b9c24b2184)
  );
  overflow: hidden;
}

.palette[data-frame-overlay-owner] {
  overflow: visible;
}

.position-center {
  align-items: center;
}
</style>
