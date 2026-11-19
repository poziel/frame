<script setup lang="ts">
import {computed, toRef, useId} from 'vue';
import {provideOverlayBoundary} from '../overlays/overlays';
import FrameIcon from '../data-display/FrameIcon.vue';
import {useFrame} from '../../framework/useFrame';
import MenuItemsContent from './MenuItemsContent.vue';

const props = defineProps<{
  /** Shell-level collision bounds for protected navigation dropdowns only. */
  boundary?: HTMLElement;
  /** The same owning themed portal host used by the rest of this Frame. */
  overlayHost?: HTMLElement;
}>();
provideOverlayBoundary(toRef(props, 'boundary'), toRef(props, 'overlayHost'));
const frame = useFrame();
const side = computed(() => frame.shell.navigationPlacement.value !== 'header');
const itemsId = `frame-navigation-${useId()}`;
const collapseIcon = computed(() =>
  (frame.shell.navigationPlacement.value === 'left') !==
  frame.shell.effectiveNavigationCollapsed.value
    ? 'chevron-left'
    : 'chevron-right'
);
const navigation = frame.shell.navigation;
</script>

<template>
  <nav
    class="frame-shell-navigation"
    :class="{
      'frame-shell-navigation-side': side,
      'frame-shell-navigation-collapsed':
        frame.shell.effectiveNavigationCollapsed.value,
    }"
    :data-placement="frame.shell.navigationPlacement.value"
    :aria-label="frame.shell.navigationLabel"
  >
    <div
      :id="itemsId"
      class="frame-shell-navigation-items menu"
      :class="side ? 'menu-vertical' : 'menu-horizontal'"
      :data-display="frame.shell.effectiveNavigationDisplay.value"
      :data-justification="
        frame.shell.effectiveNavigationCollapsed.value ? 'center' : 'left'
      "
    >
      <MenuItemsContent
        :items="navigation.items.value"
        :visible="
          (id) =>
            !!navigation.getItemState(id)?.visible &&
            !!navigation.getItemState(id)?.available
        "
        :enabled="navigation.enabled"
        :activate="navigation.activate"
        :active-state="(id) => navigation.getItemState(id)?.active ?? false"
        :badge="
          (id) =>
            navigation.getItemState(id)?.badgeVisible
              ? navigation.getItemState(id)?.badge
              : undefined
        "
        :boundary="boundary"
        :display="frame.shell.effectiveNavigationDisplay.value"
      />
    </div>
    <div
      v-if="side"
      class="frame-shell-navigation-controls menu menu-horizontal"
      data-display="icons"
    >
      <button
        type="button"
        class="frame-bar-item"
        :aria-label="
          frame.shell.effectiveNavigationCollapsed.value
            ? 'Expand navigation'
            : 'Collapse navigation'
        "
        :title="
          frame.shell.effectiveNavigationCollapsed.value
            ? 'Expand navigation'
            : 'Collapse navigation'
        "
        :aria-expanded="!frame.shell.effectiveNavigationCollapsed.value"
        :aria-controls="itemsId"
        @click="frame.shell.toggleNavigationCollapsed()"
        ><span class="bar-icon-slot"><FrameIcon :name="collapseIcon" /></span
      ></button>
    </div>
  </nav>
</template>

<style scoped lang="scss">
.frame-shell-navigation {
  display: flex;
  align-items: center;
  min-width: 0;
  flex: 1;
  overflow: hidden;
  /* Shared space between shell navigation contributions. @token --frame-gap @context */
  gap: var(--frame-gap);
}
.frame-shell-navigation-items {
  flex: 1;
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  min-height: 0;
  overflow: auto;
}
.frame-shell-navigation-side {
  flex-direction: column;
  align-items: stretch;
  height: 100%;
  max-width: 100%;
  /* Expanded side navigation width, bounded by the middle row. @token --frame-shell-navigation-width */
  --_frame-default-shell-navigation-width: 220px;
  width: var(
    --frame-shell-navigation-width,
    var(--_frame-default-shell-navigation-width)
  );
}
.frame-shell-navigation-controls {
  flex: none;
  align-self: flex-end;
}
.frame-shell-navigation-collapsed .frame-shell-navigation-controls {
  align-self: center;
}
.frame-shell-navigation-collapsed {
  /* Compact side strip; the item list remains scrollable and accessible. @token --frame-shell-navigation-collapsed-width */
  --_frame-default-shell-navigation-collapsed-width: 48px;
  width: var(
    --frame-shell-navigation-collapsed-width,
    var(--_frame-default-shell-navigation-collapsed-width)
  );
}
</style>
