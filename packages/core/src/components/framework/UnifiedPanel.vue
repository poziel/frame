<script setup lang="ts">
import {computed} from 'vue';
import type {Frame} from '../../framework/frame';
import type {PanelContainer} from '../../framework/views/panelContainer';
import UnifiedPanelBar from './UnifiedPanelBar.vue';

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
/** Transfers through the same restrictive registry path as pointer actions. */
function transfer(event: Event): void {
  const target = event.target as HTMLSelectElement;
  const view = props.panel.selectedViewId.value;
  if (view && target.value)
    props.frame.panels.requestViewMove(view, {panelId: target.value});
  target.value = '';
}
/** Reorders the selected view without changing its registration or content. */
function reorder(delta: number): void {
  const id = props.panel.selectedViewId.value;
  const views = props.panel.views.value;
  const index = views.findIndex((view) => view.id === id);
  if (!id || index < 0 || index + delta < 0 || index + delta >= views.length)
    return;
  props.frame.panels.requestViewMove(id, {
    panelId: props.panel.id,
    before: delta < 0 ? views[index - 1]!.id : views[index + 2]?.id,
  });
}
</script>

<template>
  <section
    class="unified-panel"
    :aria-label="panel.label"
    :data-unified-panel-id="panel.id"
  >
    <header class="unified-panel-header">
      <button
        v-if="frame.placement.can('move', nodeId)"
        type="button"
        class="unified-move-handle"
        :aria-label="`Move ${panel.label}`"
        title="Drag to move; activate to choose a destination"
        @pointerdown="$emit('move', $event)"
        @keydown="$emit('moveKey', $event)"
        @click="$emit('customize')"
        >⠿</button
      >
      <span class="unified-panel-title">{{ panel.label }}</span>
      <details
        v-if="
          frame.placement.can('moveViews') || frame.placement.can('reorder')
        "
        class="unified-view-options"
      >
        <summary aria-label="View options">⋯</summary>
        <div class="unified-view-menu">
          <label v-if="frame.placement.can('moveViews')"
            >Move selected view to
            <select
              aria-label="Move selected view to panel"
              :disabled="!panel.selectedViewId.value"
              @change="transfer"
            >
              <option value="">Choose panel</option>
              <option
                v-for="destination in frame.panels.items.value.filter(
                  (item) => item.id !== panel.id && item.available.value
                )"
                :key="destination.id"
                :value="destination.id"
                >{{ destination.label }}</option
              >
            </select>
          </label>
          <button
            v-if="frame.placement.can('reorder')"
            type="button"
            @click="reorder(-1)"
            >Move selected view earlier</button
          >
          <button
            v-if="frame.placement.can('reorder')"
            type="button"
            @click="reorder(1)"
            >Move selected view later</button
          >
        </div>
      </details>
      <button
        v-if="
          frame.placement.can('hide', nodeId) ||
          frame.placement.can('close', nodeId)
        "
        type="button"
        :aria-label="`${frame.placement.can('hide', nodeId) ? 'Hide' : 'Close'} ${panel.label}`"
        @click="
          frame.requestPresentation(
            {kind: 'panel', id: panel.id},
            false,
            frame.placement.can('hide', nodeId) ? 'hide' : 'close'
          )
        "
        >×</button
      >
    </header>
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
