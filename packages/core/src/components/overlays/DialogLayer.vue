<script lang="ts">
// Order sibling Reka dialogs by opening time, including those mounted out of order.
const lastLayer = new WeakMap<HTMLElement, number>();
</script>

<script setup lang="ts">
import {computed, ref, watch} from 'vue';
import type {DrawerSide} from './drawer';
import {linkOverlayOpener, overlayLayerStyle, provideOverlayActivity, type OverlayBounds} from './overlays';

const props = defineProps<{
  open: boolean;
  bounds: OverlayBounds;
  opener?: HTMLElement;
  side?: DrawerSide;
}>();
const layer = ref<HTMLElement>();
const zIndex = ref(1101);
provideOverlayActivity(computed(() => props.open));
watch(
  [layer, () => props.opener],
  ([element, opener], _, onCleanup) => {
    if (element && opener) onCleanup(linkOverlayOpener(element, opener));
  },
  {flush: 'post'}
);
watch(
  [layer, () => props.open],
  ([element, open]) => {
    const host = element?.parentElement;
    if (!open || !host) return;
    zIndex.value = (lastLayer.get(host) ?? 1100) + 1;
    lastLayer.set(host, zIndex.value);
  },
  {flush: 'post'}
);
</script>

<template>
  <div
    ref="layer"
    class="frame-general-layer frame-overlay-layer"
    :class="{'frame-general-drawer-layer': side}"
    :data-drawer-side="side"
    :style="{...overlayLayerStyle(bounds), zIndex}">
    <slot />
  </div>
</template>
