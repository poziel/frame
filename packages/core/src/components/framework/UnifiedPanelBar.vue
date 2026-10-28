<script setup lang="ts">
import type {PanelSelector} from '../../framework/views/panelSelector';
import type {Frame} from '../../framework/frame';

defineProps<{
  /** Panel-owned selector; every bar shares its panel's selection. */
  bar: PanelSelector;
  /** Accessible owning panel name. */
  label: string;
  /** Owning Frame gates optional user movement. */
  frame: Frame;
  /** Destination membership independent of bar orientation. */
  panelId: string;
}>();
defineEmits<{
  /** Begins item movement from a dedicated handle. */
  viewDrag: [id: string, event: PointerEvent];
}>();

/** Moves keyboard focus between eligible selectors without changing selection. */
function navigate(event: KeyboardEvent): void {
  const root = event.currentTarget as HTMLElement;
  const buttons = [...root.querySelectorAll<HTMLButtonElement>('button')];
  const index = buttons.indexOf(event.target as HTMLButtonElement);
  let next = index;
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next++;
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next--;
  else if (event.key === 'Home') next = 0;
  else if (event.key === 'End') next = buttons.length - 1;
  else return;
  event.preventDefault();
  buttons[(next + buttons.length) % buttons.length]?.focus();
}
</script>

<template>
  <div
    v-if="bar.visible.value && bar.available.value"
    class="unified-panel-bar"
    :class="`unified-bar-${bar.edge.value}`"
    :data-size="bar.size.value"
    :data-unified-panel-id="panelId"
    role="toolbar"
    :aria-label="`${label} views`"
    :aria-orientation="
      ['left', 'right'].includes(bar.edge.value) ? 'vertical' : 'horizontal'
    "
    @keydown="navigate"
  >
    <template v-for="view in bar.items.value" :key="view.id">
      <hr
        v-for="separator in bar.separators.value.filter(
          (item) => item.before === view.id
        )"
        :key="separator.id"
      />
      <span
        class="unified-view-item"
        :data-unified-view-id="view.id"
        :data-unified-panel-id="panelId"
      >
        <button
          v-if="
            frame.placement.can('moveViews') || frame.placement.can('reorder')
          "
          type="button"
          class="unified-view-drag-handle"
          :aria-label="`Drag ${view.label} view`"
          @pointerdown.stop="$emit('viewDrag', view.id, $event)"
          >⠿</button
        >
        <button
          type="button"
          :aria-label="view.label"
          :title="view.label"
          :aria-pressed="bar.selectedViewId.value === view.id"
          @click="bar.select(view.id)"
        >
          <component
            :is="view.icon"
            v-if="view.icon && bar.display.value !== 'text'"
            class="unified-view-icon"
          />
          <span v-if="bar.display.value !== 'icons' || !view.icon">{{
            view.label
          }}</span>
          <span
            v-if="
              bar.getItemState(view.id)?.badgeVisible &&
              bar.getItemState(view.id)?.badge !== undefined
            "
            class="unified-view-badge"
            >{{ bar.getItemState(view.id)?.badge }}</span
          >
        </button>
      </span>
    </template>
    <hr
      v-for="separator in bar.separators.value.filter((item) => !item.before)"
      :key="separator.id"
    />
  </div>
</template>
