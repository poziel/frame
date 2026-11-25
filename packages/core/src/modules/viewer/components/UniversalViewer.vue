<script setup lang="ts">
import '../styles/index.scss';
import {provide, ref, watch} from 'vue';
import FrameIcon from '../../../components/data-display/FrameIcon.vue';
import {viewerChromeKey} from './viewerChrome';
import {
  DialogRoot,
  DialogPortal,
  DialogOverlay,
  DialogContent,
  DialogTitle,
  DialogClose,
} from 'reka-ui';
import UniversalViewerContent from './UniversalViewerContent.vue';
import {viewerFileName, type ViewerFile} from '../services/viewer';

const props = defineProps<{
  /** Controlled fullscreen dialog visibility. */
  open: boolean;
  /** Portable document; omission displays the existing empty state. */
  file?: ViewerFile;
  /** Portal destination; defaults to body. */
  target?: string | HTMLElement;
}>();
const emit = defineEmits<{
  /** Close-button and Escape requests forwarded to the controlling host. */
  'update:open': [open: boolean];
  /** Active content or renderer failure. */
  error: [error: unknown];
}>();
const mode = ref<HTMLElement>();
const actions = ref<HTMLElement>();
const navigation = ref<HTMLElement>();
provide(viewerChromeKey, {mode, actions, navigation});

const controlsIdle = ref(false);
const idleDelay = 2000;
let idleTimer: ReturnType<typeof setTimeout> | undefined;

function hideControls() {
  clearTimeout(idleTimer);
  controlsIdle.value = true;
}

function showControls(autohide = false) {
  clearTimeout(idleTimer);
  controlsIdle.value = false;
  if (autohide) idleTimer = setTimeout(hideControls, idleDelay);
}

function handlePointerActivity(event: PointerEvent) {
  showControls(event.pointerType === 'mouse');
}

function handlePointerLeave(event: PointerEvent) {
  if (event.pointerType === 'mouse') hideControls();
}

watch(
  () => props.open,
  (open, _, onCleanup) => {
    if (!open || typeof window === 'undefined') return;
    const hoveringPointer = window.matchMedia('(any-hover: hover)').matches;
    showControls(hoveringPointer);
    if (hoveringPointer) window.addEventListener('blur', hideControls);
    onCleanup(() => {
      clearTimeout(idleTimer);
      window.removeEventListener('blur', hideControls);
    });
  },
  {immediate: true}
);
</script>
<template>
  <DialogRoot :open="open" @update:open="emit('update:open', $event)">
    <DialogPortal :to="target">
      <DialogOverlay class="frame-viewer-backdrop" />
      <DialogContent
        class="frame-viewer-dialog"
        :aria-describedby="undefined"
        @interact-outside.prevent
        @pointermove="handlePointerActivity"
        @pointerdown="handlePointerActivity"
        @pointerleave="handlePointerLeave"
        @wheel="showControls(true)"
        @keydown="showControls()"
      >
        <header
          class="frame-viewer-header"
          :data-idle="controlsIdle || undefined"
        >
          <div class="frame-viewer-identity frame-viewer-control-row">
            <DialogTitle
              class="frame-viewer-title frame-viewer-control-surface frame-overlay-surface"
              >{{
                file ? viewerFileName(file) : 'Document viewer'
              }}</DialogTitle
            >
            <div ref="mode"></div>
          </div>
          <div class="frame-viewer-actions">
            <div ref="actions"></div>
            <DialogClose
              class="frame-viewer-button frame-viewer-control-surface frame-viewer-icon-button frame-overlay-surface"
              aria-label="Close document viewer"
              ><FrameIcon name="close" :size="14"
            /></DialogClose>
          </div>
          <div ref="navigation" class="frame-viewer-navigation"></div>
        </header>
        <UniversalViewerContent
          v-if="file"
          :file="file"
          @error="emit('error', $event)"
        />
        <p v-else role="status">No document selected.</p>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>

<style lang="scss">
.frame-viewer-backdrop {
  position: fixed;
  inset: 0;
  /* Z index for .frame-viewer-backdrop; viewer z index. @token --frame-viewer-z-index */
  --_frame-default-viewer-z-index-52ead56467: 1000;
  z-index: var(
    --frame-viewer-z-index,
    var(--_frame-default-viewer-z-index-52ead56467)
  );
  /* Background for .frame-viewer-backdrop; viewer backdrop. @token --frame-viewer-backdrop */
  --_frame-default-viewer-backdrop-98098ecc4d: rgb(0 0 0 / 80%);
  background: var(
    --frame-viewer-backdrop,
    var(--_frame-default-viewer-backdrop-98098ecc4d)
  );
  /* Backdrop filter for .frame-viewer-backdrop; viewer blur. @token --frame-viewer-blur */
  --_frame-default-viewer-blur-528cece281: 10px;
  backdrop-filter: blur(
    var(--frame-viewer-blur, var(--_frame-default-viewer-blur-528cece281))
  );
}

.frame-viewer-dialog {
  position: fixed;
  inset: 0;
  /* Z index for .frame-viewer-dialog; viewer z index. @token --frame-viewer-z-index */
  --_frame-default-viewer-z-index-52ead56467: 1000;
  z-index: var(
    --frame-viewer-z-index,
    var(--_frame-default-viewer-z-index-52ead56467)
  );
  display: flex;
  flex-direction: column;
  /* Padding for .frame-viewer-dialog; content padding. @token --frame-content-padding */
  --_frame-default-content-padding-130: 12px;
  --_frame-viewer-padding: var(
    --frame-content-padding,
    var(--_frame-default-content-padding-130)
  );
  padding: var(--_frame-viewer-padding);
  /* Color for .frame-viewer-dialog; text. @token --frame-text @context */
  color: var(--frame-text);
  /*   _frame default font body 84e892f96e for .frame-viewer-dialog; font size body. @token --frame-font-size-body */
  --_frame-default-font-size-body-5e0c1e1e0a: 12px;
  /* Font for .frame-viewer-dialog; font body. @token --frame-font-body */
  --_frame-default-font-body-84e892f96e: sans-serif;
  font: var(
      --frame-font-size-body,
      var(--_frame-default-font-size-body-5e0c1e1e0a)
    )
    var(--frame-font-body, var(--_frame-default-font-body-84e892f96e));
}

.frame-viewer-dialog:has(
  .frame-viewer-canvas,
  .frame-viewer-video,
  .frame-viewer-pages
) {
  padding: 0;
}

.frame-viewer-dialog:has(
    .frame-viewer-canvas,
    .frame-viewer-video,
    .frame-viewer-pages
  )
  .frame-viewer-header {
  position: absolute;
  z-index: 1;
  inset: var(--_frame-viewer-padding) var(--_frame-viewer-padding) auto;
}

.frame-viewer-header {
  --_frame-viewer-control-padding: 6px;
  --_frame-viewer-control-content-height: 14px;
  display: flex;
  flex: none;
  justify-content: space-between;
  align-items: flex-start;
  /* Spacing between floating viewer controls. @token --frame-gap */
  --_frame-default-gap-gap: 6px;
  gap: var(--frame-gap, var(--_frame-default-gap-gap));
  /* Margin bottom for .frame-viewer-header; gap. @token --frame-gap */
  --_frame-default-gap-3e2a1ab688: 6px;
  margin-bottom: var(--frame-gap, var(--_frame-default-gap-3e2a1ab688));
  pointer-events: none;
}

.frame-viewer-navigation {
  position: fixed;
  inset: auto 0 var(--_frame-viewer-padding);
  display: flex;
  justify-content: center;
}

.frame-viewer-identity {
  min-width: 0;
}

.frame-viewer-actions {
  display: flex;
  flex: 0 0 auto;
  max-width: 78%;
  align-items: flex-start;
  /* Spacing between floating viewer controls. @token --frame-gap */
  --_frame-default-gap-gap: 6px;
  gap: var(--frame-gap, var(--_frame-default-gap-gap));
}

.frame-viewer-actions .frame-viewer-toolbar {
  justify-content: flex-end;
}

.frame-viewer-dialog .frame-viewer-header .frame-viewer-control-surface {
  box-sizing: border-box;
  padding: var(--_frame-viewer-control-padding);
  line-height: var(--_frame-viewer-control-content-height);
  /* Translucent fill behind floating viewer labels and controls. @token --frame-overlay-background */
  /* Translucent fill behind floating viewer labels and controls. @token --frame-overlay-background */
  --_frame-default-overlay-background-viewer-control-background: rgb(
    31 31 31 / 83%
  );
  --_frame-viewer-control-background: var(
    --frame-overlay-background,
    var(--_frame-default-overlay-background-viewer-control-background)
  );
  background: var(--_frame-viewer-control-background);
  pointer-events: auto;
  // These controls share the viewer's geometry, even in a scaled shell portal.
  zoom: 1;
}

.frame-viewer-dialog
  .frame-viewer-header
  .frame-viewer-button:enabled:is(:hover, :focus-visible) {
  /* Blend the floating surface with the theme's opaque fill on hover or keyboard focus. @token --frame-overlay-surface */
  /* Opaque color mixed into the hovered viewer control. @token --frame-overlay-surface */
  --_frame-default-overlay-surface-background: #1f1f1f;
  background: color-mix(
    in srgb,
    var(--_frame-viewer-control-background),
    var(
        --frame-overlay-surface,
        var(--_frame-default-overlay-surface-background)
      )
      45%
  );
}

.frame-viewer-header :is(.frame-viewer-icon-button, .frame-viewer-zoom) {
  display: inline-grid;
  flex: none;
  place-items: center;
  min-inline-size: 0;
}

.frame-viewer-header[data-idle]:not(
    :has(.frame-viewer-control-surface:hover, :focus-visible)
  ) {
  opacity: 0;

  .frame-viewer-control-surface {
    pointer-events: none;
  }
}

@media (prefers-reduced-motion: no-preference) {
  .frame-viewer-header {
    transition: opacity 150ms ease;
  }
}

.frame-viewer-title {
  flex: 1;
  min-width: 0;
  margin: 0;
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
