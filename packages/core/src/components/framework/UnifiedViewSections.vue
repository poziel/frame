<script setup lang="ts">
import type {PanelViewDefinition} from '../../framework/views/panelTypes';
import type {PanelContainer} from '../../framework/views/panelContainer';

defineProps<{
  /** Selected root or recursively nested child. */
  view: Readonly<PanelViewDefinition>;
  /** Selection and group presentation owner. */
  panel: PanelContainer;
  /** Registers a destination without taking ownership of contributed content. */
  host: (id: string, element: unknown) => void;
}>();
</script>

<template>
  <template v-if="view.available !== false && view.visible !== false">
    <section
      v-if="view.children"
      class="unified-view-section"
      :aria-label="view.label"
    >
      <button
        type="button"
        class="unified-section-toggle"
        :aria-expanded="!view.collapsed"
        @click="panel.setViewCollapsed(view.id, !view.collapsed)"
        >{{ view.collapsed ? '▸' : '▾' }} {{ view.label }}</button
      >
      <div v-if="!view.collapsed" class="unified-section-children">
        <UnifiedViewSections
          v-for="child in view.children"
          :key="child.id"
          :view="child"
          :panel="panel"
          :host="host"
        />
      </div>
    </section>
    <div
      v-else
      :ref="(element) => host(view.id, element)"
      class="unified-view-host"
    ></div>
  </template>
</template>
