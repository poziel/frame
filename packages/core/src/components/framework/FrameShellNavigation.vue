<script setup lang="ts">
import {computed, ref, toRef, useId, watch, onBeforeUnmount} from 'vue';
import {provideOverlayBoundary} from '../overlays/overlays';
import FrameIcon from '../data-display/FrameIcon.vue';
import FrameControlTooltip from '../overlays/FrameControlTooltip.vue';
import FrameLogo from './FrameLogo.vue';
import BarItemContent from './BarItemContent.vue';
import type {Component} from 'vue';
import {useFrame} from '../../framework/useFrame';
import MenuOverflow from './MenuOverflow.vue';

const props = defineProps<{
  /** Shared application brand used when a left navigation replaces the header. */
  appIcon?: Component;
  /** Accessible application name, with Frame as the default. */
  appName?: string;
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
const root = ref<HTMLElement>();
const emit = defineEmits<{
  /** Physical viewport center of the side navigation icon column. */
  iconCenter: [center: number | undefined];
}>();
let iconObserver: ResizeObserver | undefined;
/** Measure owned presentation nodes so arbitrary icon/rail sizing stays aligned. */
function measureIconCenter(): void {
  const icon = root.value?.querySelector<HTMLElement>('.bar-icon-slot');
  const box = icon?.getBoundingClientRect();
  emit(
    'iconCenter',
    frame.shell.mode.value === 'web' &&
      frame.shell.navigationPlacement.value === 'left' &&
      box &&
      box.width > 0
      ? box.x + box.width / 2
      : undefined
  );
}
watch(
  () => [
    root.value,
    frame.shell.mode.value,
    frame.shell.navigationPlacement.value,
    frame.shell.effectiveNavigationCollapsed.value,
    frame.layout.density,
    frame.layout.zoom,
    navigation.items.value,
  ],
  () => {
    iconObserver?.disconnect();
    const icon = root.value?.querySelector<HTMLElement>('.bar-icon-slot');
    if (root.value && icon) {
      iconObserver = new ResizeObserver(measureIconCenter);
      iconObserver.observe(root.value);
      iconObserver.observe(icon);
    }
    measureIconCenter();
  },
  {flush: 'post'}
);
onBeforeUnmount(() => iconObserver?.disconnect());
defineSlots<{
  /** Legacy leading header content appended as a custom item to header navigation. */
  headerContent?(): unknown;
}>();
// Codicon chevron ink is offset by 0.75 units within its 16-unit viewBox.
const collapseIconStyle = computed(() => ({
  translate: `${((collapseIcon.value === 'chevron-right' ? -0.75 : 0.75) / 16) * 100}% 0`,
}));
</script>

<template>
  <nav
    ref="root"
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
      v-if="
        frame.shell.mode.value === 'web' &&
        frame.shell.navigationPlacement.value === 'left' &&
        !frame.shell.headerVisible.value
      "
      class="frame-navigation-brand menu menu-vertical"
      :data-display="frame.shell.effectiveNavigationDisplay.value"
    >
      <div
        class="frame-bar-item frame-navigation-brand-item"
        role="img"
        :aria-label="appName ?? 'Frame'"
        ><BarItemContent
          :label="appName ?? 'Frame'"
          :icon="appIcon ?? FrameLogo"
          :display="frame.shell.effectiveNavigationDisplay.value"
      /></div>
    </div>
    <MenuOverflow
      :id="itemsId"
      class="frame-shell-navigation-items menu"
      :class="side ? 'menu-vertical' : 'menu-horizontal'"
      :data-display="frame.shell.effectiveNavigationDisplay.value"
      :data-justification="
        frame.shell.effectiveNavigationCollapsed.value ? 'center' : 'left'
      "
      :items="navigation.items.value"
      :visible="
        (id) =>
          !!navigation.getItemState(id)?.visible &&
          !!navigation.getItemState(id)?.available &&
          frame.shell.mode.value === 'web' &&
          (side || frame.shell.headerVisible.value)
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
      :dropdown-side="
        side
          ? frame.shell.navigationPlacement.value === 'left'
            ? 'right'
            : 'left'
          : 'bottom'
      "
      :dropdown-rail="side ? root : undefined"
      :inline-submenus="
        frame.shell.effectiveNavigationSubmenu.value === 'inline'
      "
      :hover-submenus="
        side &&
        frame.shell.effectiveNavigationSubmenu.value === 'popup' &&
        frame.shell.navigationSubmenuTrigger.value === 'hover'
      "
      :display="frame.shell.effectiveNavigationDisplay.value"
      :label="'More ' + frame.shell.navigationLabel.toLowerCase()"
      :overflow-enabled="!side"
      :legacy-visible="
        !side &&
        frame.shell.mode.value === 'web' &&
        frame.shell.headerVisible.value
      "
    >
      <template v-if="$slots.headerContent" #default
        ><slot name="headerContent"
      /></template>
    </MenuOverflow>
    <div
      v-if="side"
      class="frame-shell-navigation-controls menu menu-horizontal"
      data-display="icons"
    >
      <FrameControlTooltip
        :tooltip="
          frame.shell.effectiveNavigationCollapsed.value
            ? 'Expand navigation'
            : 'Collapse navigation'
        "
        tooltip-placement="top"
        v-slot="{describedby}"
      >
        <button
          :aria-describedby="describedby"
          type="button"
          class="frame-bar-item"
          :aria-label="
            frame.shell.effectiveNavigationCollapsed.value
              ? 'Expand navigation'
              : 'Collapse navigation'
          "
          :aria-expanded="!frame.shell.effectiveNavigationCollapsed.value"
          :aria-controls="itemsId"
          @click="frame.shell.toggleNavigationCollapsed()"
          ><span class="bar-icon-slot"
            ><FrameIcon :name="collapseIcon" :style="collapseIconStyle" /></span
        ></button>
      </FrameControlTooltip>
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
  overflow: hidden;
}
.frame-shell-navigation-side .frame-shell-navigation-items {
  overflow: auto;
}
.frame-navigation-brand {
  box-sizing: border-box;
  flex: none;
  width: 100%;
}
.frame-navigation-brand .frame-navigation-brand-item {
  width: 100%;
  justify-content: flex-start;
  cursor: default;
  background: transparent;
  /* Application branding shares the shell's foreground. @token --frame-text @context */
  color: var(--frame-text);
}
.frame-shell-navigation-collapsed .frame-navigation-brand-item {
  width: auto;
  justify-content: center;
}
.frame-shell-navigation-items
  :deep(.frame-menu-category[aria-expanded='true']:not(.menu-item-active)) {
  /* Keep the parent highlighted while its submenu owns the pointer. @token --frame-menu-hover @context */
  background: var(--frame-menu-hover);
  /* Match the ordinary hover foreground. @token --frame-text @context */
  color: var(--frame-text);
}
.frame-shell-navigation-side {
  --_frame-menu-density: var(--_frame-web-density-factor, 1);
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
  box-sizing: border-box;
  width: 100%;
  justify-content: flex-end;
}
.frame-shell-navigation-collapsed .frame-shell-navigation-controls {
  justify-content: center;
}
.frame-shell-navigation-side :deep(.frame-shell-navigation-items) {
  /* The shell already supplies an outer inset. @token --frame-spacing-small @context */
  padding-inline: calc(var(--frame-spacing-small) / 2);
  gap: calc(var(--frame-spacing-small) * var(--_frame-menu-density));
}
.frame-shell-navigation-collapsed :deep(.menu) {
  padding-inline: 0;
}
.frame-shell-navigation-collapsed {
  /* Compact side strip; the item list remains scrollable and accessible. @token --frame-shell-navigation-collapsed-width */
  --_frame-default-shell-navigation-collapsed-width: calc(
    40px * var(--_frame-menu-density)
  );
  width: var(
    --frame-shell-navigation-collapsed-width,
    var(--_frame-default-shell-navigation-collapsed-width)
  );
}
</style>
