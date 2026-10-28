<script setup lang="ts">
import type {Frame} from '../../framework/frame';
import type {LayoutSurfaceRef} from '../../framework/layout/layoutTree';
import FrameQuickPanel from './FrameQuickPanel.vue';

const props = defineProps<{frame: Frame}>();
defineEmits<{close: []}>();
/** Presentation controls obey the same user locks as direct shell gestures. */
function canHide(surface: LayoutSurfaceRef): boolean {
  const id = props.frame.placement.nodeFor(surface);
  return props.frame.placement.can('hide', id);
}
</script>

<template>
  <FrameQuickPanel
    title="Customize layout"
    :position="frame.layout.quickInputPosition"
    @close="$emit('close')"
  >
    <div class="layout-settings">
      <p
        >Move allowed surfaces using their handles or destination menus. These
        controls also restore closed content.</p
      >
      <h2>Panels</h2>
      <div
        v-for="panel in frame.panels.items.value"
        :key="panel.id"
        class="layout-settings-row"
      >
        <span>{{ panel.label }}</span>
        <button
          type="button"
          :disabled="
            !panel.available.value ||
            !canHide({kind: 'panel', id: panel.id}) ||
            panel.permissions.hide === false
          "
          @click="
            frame.requestPresentation({kind: 'panel', id: panel.id}, true)
          "
          >Open</button
        >
        <button
          v-if="
            canHide({kind: 'panel', id: panel.id}) &&
            panel.permissions.hide !== false
          "
          type="button"
          @click="
            frame.requestPresentation({kind: 'panel', id: panel.id}, false)
          "
          >Hide</button
        >
        <details
          ><summary>View bars</summary>
          <label v-for="bar in panel.bars.items.value" :key="bar.id"
            ><input
              type="checkbox"
              :checked="bar.visible.value"
              :disabled="!canHide({kind: 'panel', id: panel.id})"
              @change="
                bar.setVisible(($event.target as HTMLInputElement).checked)
              "
            />{{ bar.id }}</label
          >
        </details>
      </div>
      <h2>Docks</h2>
      <div
        v-for="dock in frame.surfaces.docks.items.value"
        :key="dock.id"
        class="layout-settings-row"
      >
        <span>{{ dock.label }}</span
        ><button
          type="button"
          :disabled="
            !dock.available.value ||
            !canHide(dock.ref) ||
            dock.permissions.hide === false
          "
          @click="frame.requestPresentation(dock.ref, true)"
          >Open</button
        >
        <button
          v-if="canHide(dock.ref) && dock.permissions.hide !== false"
          type="button"
          @click="frame.requestPresentation(dock.ref, false)"
          >Hide</button
        >
      </div>
      <h2>Navigation bars</h2>
      <div
        v-for="bar in frame.surfaces.navigationBars.items.value"
        :key="bar.id"
        class="layout-settings-row"
      >
        <span>{{ bar.label }}</span
        ><button
          type="button"
          :disabled="
            !bar.available.value ||
            !canHide(bar.ref) ||
            bar.permissions.hide === false
          "
          @click="frame.requestPresentation(bar.ref, true)"
          >Open</button
        >
        <button
          v-if="canHide(bar.ref) && bar.permissions.hide !== false"
          type="button"
          @click="frame.requestPresentation(bar.ref, false)"
          >Hide</button
        >
      </div>
      <button type="button" @click="frame.resetLayout()"
        >Reset to host layout</button
      >
    </div>
  </FrameQuickPanel>
</template>

<style scoped>
.layout-settings {
  display: grid;
  gap: var(--frame-spacing-small, 4px);
  padding: var(--frame-spacing-normal, 10px);
}
.layout-settings-row {
  display: flex;
  align-items: center;
  gap: var(--frame-spacing-small, 4px);
  flex-wrap: wrap;
}
.layout-settings-row > span {
  flex: 1;
}
h2 {
  font-size: inherit;
  margin: var(--frame-spacing-normal, 10px) 0 0;
}
label {
  display: flex;
  align-items: center;
}
</style>
