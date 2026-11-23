<script setup lang="ts">
import {toRef} from 'vue';
import type {MenuItems} from '../../framework/views/menuItems';
import {provideOverlayBoundary} from '../overlays/overlays';
import MenuOverflow from './MenuOverflow.vue';

const props = defineProps<{
  /** Existing per-Frame menu registration owner. */
  controller: MenuItems;
  /** Accessible name for this header region. */
  label: string;
  /** Align trailing menu contributions against the end of their region. */
  trailing?: boolean;
  /** Presentation gate; custom content mounts lazily and survives later hiding. */
  shown: boolean;
  /** Shell collision boundary for portaled dropdowns. */
  boundary?: HTMLElement;
  /** Owning Frame's themed portal target. */
  overlayHost?: HTMLElement;
}>();
provideOverlayBoundary(toRef(props, 'boundary'), toRef(props, 'overlayHost'));
defineSlots<{
  /** Compatibility content presented as a custom menu item. */
  default?(): unknown;
}>();
</script>

<template>
  <MenuOverflow
    :items="controller.items.value"
    :visible="
      (id) =>
        shown &&
        !!controller.getItemState(id)?.visible &&
        !!controller.getItemState(id)?.available
    "
    :enabled="controller.enabled"
    :activate="controller.activate"
    :active-state="(id) => controller.getItemState(id)?.active ?? false"
    :badge="
      (id) =>
        controller.getItemState(id)?.badgeVisible
          ? controller.getItemState(id)?.badge
          : undefined
    "
    display="both"
    :label="'More ' + label.toLowerCase()"
    :boundary="boundary"
    overflow-enabled
    :legacy-visible="shown"
    class="frame-shell-menu menu menu-horizontal"
    role="group"
    :aria-label="label"
    data-display="both"
    :data-justification="trailing ? 'right' : 'left'"
  >
    <template v-if="$slots.default" #default><slot /></template>
  </MenuOverflow>
</template>

<style scoped lang="scss">
.frame-shell-menu {
  box-sizing: border-box;
  flex: 1;
  min-width: 0;
  overflow: hidden;
}
.frame-shell-menu[data-justification='right'] {
  justify-content: safe flex-end;
}
.frame-menu-custom {
  display: flex;
  align-items: center;
  flex: none;
}
</style>
