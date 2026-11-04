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
              :disabled="
                !panel.available.value ||
                !bar.available.value ||
                panel.permissions.hide === false ||
                !canHide({kind: 'panel', id: panel.id})
              "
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
        <details>
          <summary>Presentation</summary>
          <label>
            Display
            <select
              :aria-label="`${bar.label} display`"
              :value="bar.display.value"
              :disabled="!bar.available.value"
              @change="
                bar.setDisplay(
                  ($event.target as HTMLSelectElement).value as
                    'icons' | 'text' | 'both'
                )
              "
            >
              <option value="icons">Icons</option>
              <option value="text">Text</option>
              <option value="both">Icons and text</option>
            </select>
          </label>
          <label>
            Size
            <select
              :aria-label="`${bar.label} size`"
              :value="bar.size.value"
              :disabled="!bar.available.value"
              @change="
                bar.setSize(
                  ($event.target as HTMLSelectElement).value as
                    'default' | 'compact'
                )
              "
            >
              <option value="default">Default</option>
              <option value="compact">Compact</option>
            </select>
          </label>
          <label>
            Orientation
            <select
              :aria-label="`${bar.label} orientation`"
              :value="bar.snapshot().orientation"
              :disabled="!bar.available.value"
              @change="
                bar.setOrientation(
                  ($event.target as HTMLSelectElement).value as
                    'auto' | 'horizontal' | 'vertical'
                )
              "
            >
              <option value="auto">Follow placement</option>
              <option value="horizontal">Horizontal</option>
              <option value="vertical">Vertical</option>
            </select>
          </label>
          <label>
            Alignment
            <select
              :aria-label="`${bar.label} alignment`"
              :value="bar.justification.value"
              :disabled="!bar.available.value"
              @change="
                bar.setJustification(
                  ($event.target as HTMLSelectElement).value as
                    'left' | 'center' | 'right'
                )
              "
            >
              <option value="left">Left</option>
              <option value="center">Center</option>
              <option value="right">Right</option>
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              :aria-label="`${bar.label} collapsed`"
              :checked="bar.collapsed.value"
              :disabled="!bar.available.value || !bar.canCollapse.value"
              @change="
                bar.setCollapsed(($event.target as HTMLInputElement).checked)
              "
            />
            Collapse to icons
          </label>
        </details>
      </div>
      <button type="button" @click="frame.resetLayout()"
        >Reset to host layout</button
      >
    </div>
  </FrameQuickPanel>
</template>

<style scoped lang="scss">
.layout-settings {
  display: grid;
  /* Compact spacing between layout controls. @token --frame-spacing-small */
  --_frame-default-spacing-small-unified: 4px;
  gap: var(--frame-spacing-small, var(--_frame-default-spacing-small-unified));
  /* Content spacing around layout settings. @token --frame-spacing-normal */
  --_frame-default-spacing-normal-unified: 10px;
  padding: var(
    --frame-spacing-normal,
    var(--_frame-default-spacing-normal-unified)
  );
}
.layout-settings-row {
  display: flex;
  align-items: center;
  /* Compact spacing between layout controls. @token --frame-spacing-small */
  --_frame-default-spacing-small-unified: 4px;
  gap: var(--frame-spacing-small, var(--_frame-default-spacing-small-unified));
  flex-wrap: wrap;
}
.layout-settings-row > span {
  flex: 1;
}
h2 {
  font-size: inherit;
  /* Content spacing around layout settings. @token --frame-spacing-normal */
  --_frame-default-spacing-normal-unified: 10px;
  margin: var(
      --frame-spacing-normal,
      var(--_frame-default-spacing-normal-unified)
    )
    0 0;
}
label {
  display: flex;
  align-items: center;
}
</style>
