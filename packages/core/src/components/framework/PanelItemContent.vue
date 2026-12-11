<script setup lang="ts">
import {ComponentSourceRenderer} from '../shared/componentSource';
import Icon from '../data-display/Icon.vue';
import type {PanelItemDefinition} from '../../framework/views/panelTypes';
import type {PanelContainer} from '../../framework/views/panelContainer';
import PanelActions from './PanelActions.vue';

withDefaults(
  defineProps<{
    /** Retained root or nested item definition. */
    item: Readonly<PanelItemDefinition>;
    /** Root header is rendered by its panel with presentation controls. */
    root?: boolean;
    /** Owning lifecycle and expansion controller. */
    panel: PanelContainer;
    /** Stable main-component destination. */
    host: (id: string, element: unknown) => void;
    /** Independently retained destinations for fixed item regions. */
    fixedHost: (id: string, edge: string, element: unknown) => void;
  }>(),
  {root: false}
);
const edges = ['top', 'bottom', 'left', 'right'] as const;
</script>
<template>
  <section
    v-if="item.available !== false && item.visible !== false"
    class="frame-panel-item"
    :class="{'frame-root-item': root}"
    :aria-label="root ? undefined : item.label">
    <header
      v-if="!root && item.showHeader !== false"
      class="section-header frame-item-section-header">
      <ComponentSourceRenderer
        :component="Icon"
        shorthand="name"
        :source="item.icon"
        v-if="item.icon"
        class="frame-item-section-icon"
        :style="{color: item.iconColor}" />
      <button
        v-if="item.children"
        type="button"
        class="frame-section-toggle"
        :style="{color: item.titleColor}"
        :aria-expanded="!item.collapsed"
        @click="panel.setItemCollapsed(item.id, !item.collapsed)"
        >{{ item.collapsed ? '▸' : '▾' }} {{ item.label }}</button
      >
      <h3 v-else :style="{color: item.titleColor}">{{ item.label }}</h3>
      <PanelActions :actions="item.actions" :feature="panel.featureId" />
    </header>
    <div v-if="!item.children || !item.collapsed" class="frame-item-grid">
      <div
        v-for="edge in edges.filter((edge) => item.fixed?.[edge])"
        :key="edge"
        :ref="(element) => fixedHost(item.id, edge, element)"
        class="frame-fixed-content"
        :class="[
          `frame-fixed-${edge}`,
          {
            'frame-item-padded':
              item.fixed?.[edge]?.padding ?? item.padding !== false,
          },
        ]" />
      <div
        class="frame-item-main"
        :class="{'frame-item-padded': item.padding !== false}">
        <template v-if="item.children">
          <PanelItemContent
            v-for="child in item.children"
            :key="child.id"
            :item="child"
            :panel="panel"
            :host="host"
            :fixed-host="fixedHost" />
        </template>
        <div
          v-else
          :ref="(element) => host(item.id, element)"
          class="frame-item-host" />
      </div>
    </div>
  </section>
</template>

<style lang="scss">
.frame-item-section {
  min-height: 0;
}

.frame-section-toggle {
  width: 100%;
  text-align: left;
}

.frame-section-children {
  padding-left: var(--frame-spacing-small);
}

.frame-panel-item {
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.frame-panel-item.frame-root-item {
  height: 100%;
}

.frame-item-grid {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  grid-template-rows: auto minmax(0, 1fr) auto;
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

.frame-item-main {
  grid-area: 2 / 2;
  min-width: 0;
  min-height: 0;
  overflow: auto;
}

.frame-fixed-content {
  min-width: 0;
  min-height: 0;
  overflow: auto;
}

.frame-fixed-top {
  grid-area: 1 / 1 / 2 / 4;
}

.frame-fixed-bottom {
  grid-area: 3 / 1 / 4 / 4;
}

.frame-fixed-left {
  grid-area: 2 / 1;
}

.frame-fixed-right {
  grid-area: 2 / 3;
}

.frame-item-padded {
  /* Inset around contributed panel content. @token --frame-content-padding */
  --_frame-default-content-padding-unified: var(--frame-spacing-normal);
  padding: var(
    --frame-content-padding,
    var(--_frame-default-content-padding-unified)
  );
}

.frame-item-section-header {
  border-bottom: 1px solid var(--frame-line);
  flex: none;
}

.frame-item-section-header h3 {
  margin: 0;
  font: inherit;
}

.frame-item-section-icon {
  width: 16px;
  height: 16px;
  flex: none;
}
</style>
