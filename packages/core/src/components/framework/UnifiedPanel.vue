<script setup lang="ts">
import {computed} from 'vue';
import type {Frame} from '../../framework/frame';
import type {PanelContainer} from '../../framework/views/panelContainer';
import UnifiedPanelBar from './UnifiedPanelBar.vue';
import FrameIconButton from '../actions/FrameIconButton.vue';
import PanelActions from './PanelActions.vue';
import type {LayoutMoveMenu} from './layoutMoveMenu';

const props = defineProps<{
  /** Owning Frame supplies the shared user-policy gate. */
  frame: Frame;
  /** Stable panel registration. */
  panel: PanelContainer;
  /** Current placement identity used for restrictive interaction checks. */
  nodeId: string;
  /** Builds a revision-bound placement menu when a selector is right-clicked. */
  movementMenu?: () => LayoutMoveMenu | undefined;
  /** Bars rendered as independent reserved leaves. */
  externalBars: readonly string[];
  /** Reserved inside attachments inset content without moving selector bars. */
  contentInsets?: Partial<Record<'left' | 'right' | 'top' | 'bottom', number>>;
  /** Attached local bar content reserves its own frame independently. */
  barInsets?: Record<
    string,
    Partial<Record<'left' | 'right' | 'top' | 'bottom', number>>
  >;
}>();
defineEmits<{
  /** Measures the panel's complete content frame for inside attachments. */
  contentHost: [element: unknown];
  /** Measures independently anchored local selector frames. */
  barHost: [id: string, element: unknown];
  /** Routes item gestures through the shell's shared drag coordinator. */
  itemDrag: [id: string, event: PointerEvent];
}>();
defineSlots<{
  /** Stable retained content host. */
  default(): unknown;
}>();
const bars = computed(() =>
  props.panel.bars.items.value.filter(
    (bar) => !props.externalBars.includes(bar.id)
  )
);
const edges = ['left', 'right', 'top', 'bottom'] as const;
/** Insets are applied to the bar frame, preserving its measured anchor. */
function barStyle(id: string): Record<string, string> {
  const inset = props.barInsets?.[id];
  return {
    paddingTop: `${inset?.top ?? 0}px`,
    paddingBottom: `${inset?.bottom ?? 0}px`,
    paddingLeft: `${inset?.left ?? 0}px`,
    paddingRight: `${inset?.right ?? 0}px`,
  };
}
const selectedView = computed(() =>
  props.panel.items.value.find(
    (view) => view.id === props.panel.selectedItemId.value
  )
);
</script>

<template>
  <section
    class="unified-panel"
    :aria-label="panel.label"
    :data-unified-panel-id="panel.id"
  >
    <div class="unified-panel-grid">
      <div
        v-for="edge in edges"
        :key="edge"
        class="unified-panel-bars-edge"
        :class="`unified-bar-${edge}`"
      >
        <div
          v-for="bar in bars.filter(
            (item) =>
              item.edge.value === edge &&
              item.visible.value &&
              item.available.value
          )"
          :key="bar.id"
          :ref="(element) => $emit('barHost', bar.id, element)"
          class="unified-panel-bar-frame"
          :style="barStyle(bar.id)"
          ><UnifiedPanelBar
            :bar="bar"
            :label="panel.label"
            :frame="frame"
            :panel-id="panel.id"
            :movement-menu="movementMenu"
            @item-drag="(id, event) => $emit('itemDrag', id, event)"
        /></div>
      </div>
      <div
        v-if="panel.visible.value"
        :ref="(element) => $emit('contentHost', element)"
        class="unified-panel-content"
      >
        <header
          v-if="selectedView && selectedView.showHeader !== false"
          class="section-header unified-item-header"
        >
          <h2 class="side-title" :style="{color: selectedView.titleColor}">{{
            selectedView.label
          }}</h2>
          <PanelActions
            :actions="selectedView.actions"
            :feature="panel.featureId"
          />
          <div class="unified-item-actions">
            <FrameIconButton
              v-if="panel.canMaximize.value"
              :label="
                panel.maximized.value ? 'Restore panel' : 'Maximize panel'
              "
              :icon="panel.maximized.value ? 'screen-normal' : 'screen-full'"
              :icon-size="15"
              @click="panel.toggleMaximized()"
            />
            <FrameIconButton
              v-if="
                frame.placement.can('hide', nodeId) ||
                frame.placement.can('close', nodeId)
              "
              :label="`${frame.placement.can('hide', nodeId) ? 'Hide' : 'Close'} ${panel.label}`"
              icon="layout-sidebar-right"
              :icon-size="15"
              @click="
                frame.requestPresentation(
                  {kind: 'panel', id: panel.id},
                  false,
                  frame.placement.can('hide', nodeId) ? 'hide' : 'close'
                )
              "
            />
          </div>
        </header>
        <div
          class="unified-panel-inner"
          :style="{
            paddingTop: `${contentInsets?.top ?? 0}px`,
            paddingBottom: `${contentInsets?.bottom ?? 0}px`,
            paddingLeft: `${contentInsets?.left ?? 0}px`,
            paddingRight: `${contentInsets?.right ?? 0}px`,
          }"
          ><slot
        /></div>
      </div>
    </div>
  </section>
</template>

<style lang="scss">
.unified-panel {
  display: flex;
  flex-direction: column;
}

.unified-item-header {
  flex: none;
}

.unified-item-header .side-title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.unified-item-actions {
  display: flex;
  align-items: center;
  margin-inline-start: auto;
}

.unified-panel-grid {
  display: grid;
  flex: 1;
  grid-template-columns: auto minmax(0, 1fr) auto;
  grid-template-rows: auto minmax(0, 1fr) auto;
  min-height: 0;
  overflow: hidden;
}

.unified-panel-content {
  display: flex;
  flex-direction: column;
  position: relative;
  grid-area: 2 / 2;
  min-width: 0;
  min-height: 0;
  overflow: auto;
}

.unified-panel-inner {
  flex: 1;
  overflow: auto;
  box-sizing: border-box;
  width: 100%;
  height: 0;
  min-height: 0;
}

.unified-panel-bars-edge {
  display: flex;
  min-width: 0;
  min-height: 0;
}

.unified-panel-bars-edge.unified-bar-top,
.unified-panel-bars-edge.unified-bar-bottom {
  flex-direction: column;
}

.unified-panel-bar-frame {
  box-sizing: border-box;
  min-width: 0;
  min-height: 0;
}

.unified-panel-bars-edge.unified-bar-left .unified-panel-bar-frame,
.unified-panel-bars-edge.unified-bar-right .unified-panel-bar-frame {
  height: 100%;
}

.unified-panel-bars-edge.unified-bar-top .unified-panel-bar-frame,
.unified-panel-bars-edge.unified-bar-bottom .unified-panel-bar-frame {
  width: 100%;
}
</style>
