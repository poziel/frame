<script setup lang="ts">
import {computed} from 'vue';
import type {Frame} from '../../framework/frame';
import type {PanelContainer} from '../../framework/views/panelContainer';
import UnifiedPanelBar from './UnifiedPanelBar.vue';
import FrameIconButton from '../actions/FrameIconButton.vue';

const props = defineProps<{
  /** Owning Frame supplies the shared user-policy gate. */
  frame: Frame;
  /** Stable panel registration. */
  panel: PanelContainer;
  /** Current placement identity used for restrictive interaction checks. */
  nodeId: string;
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
  /** Begins an explicit panel movement gesture. */
  move: [event: PointerEvent];
  /** Opens the keyboard-accessible destination chooser. */
  customize: [];
  /** Measures the panel's complete content frame for inside attachments. */
  contentHost: [element: unknown];
  /** Measures independently anchored local selector frames. */
  barHost: [id: string, element: unknown];
  /** Routes item gestures through the shell's shared drag coordinator. */
  viewDrag: [id: string, event: PointerEvent];
  /** Moves floating content with arrow keys from its explicit handle. */
  moveKey: [event: KeyboardEvent];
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
  props.panel.views.value.find(
    (view) => view.id === props.panel.selectedViewId.value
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
            @view-drag="(id, event) => $emit('viewDrag', id, event)"
        /></div>
      </div>
      <div
        :ref="(element) => $emit('contentHost', element)"
        class="unified-panel-content"
      >
        <header v-if="selectedView" class="section-header unified-view-header">
          <h2 class="side-title">{{ selectedView.label }}</h2>
          <div class="unified-view-actions">
            <FrameIconButton
              v-if="frame.placement.can('move', nodeId)"
              class="unified-panel-move"
              :label="`Move ${panel.label}`"
              icon="ellipsis"
              :icon-size="15"
              @pointerdown="$emit('move', $event)"
              @keydown="$emit('moveKey', $event)"
              @click="$emit('customize')"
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
