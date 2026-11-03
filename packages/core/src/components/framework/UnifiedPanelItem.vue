<script setup lang="ts">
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
    class="unified-panel-item"
    :class="{'unified-root-item': root}"
    :aria-label="root ? undefined : item.label"
  >
    <header
      v-if="!root && item.showHeader !== false"
      class="section-header unified-item-section-header"
    >
      <component
        :is="item.icon"
        v-if="item.icon"
        class="unified-item-section-icon"
        :style="{color: item.iconColor}"
      />
      <button
        v-if="item.children"
        type="button"
        class="unified-section-toggle"
        :style="{color: item.titleColor}"
        :aria-expanded="!item.collapsed"
        @click="panel.setItemCollapsed(item.id, !item.collapsed)"
        >{{ item.collapsed ? '▸' : '▾' }} {{ item.label }}</button
      >
      <h3 v-else :style="{color: item.titleColor}">{{ item.label }}</h3>
      <PanelActions :actions="item.actions" :feature="panel.featureId" />
    </header>
    <div v-if="!item.children || !item.collapsed" class="unified-item-grid">
      <div
        v-for="edge in edges.filter((edge) => item.fixed?.[edge])"
        :key="edge"
        :ref="(element) => fixedHost(item.id, edge, element)"
        class="unified-fixed-content"
        :class="[
          `unified-fixed-${edge}`,
          {
            'unified-item-padded':
              item.fixed?.[edge]?.padding ?? item.padding !== false,
          },
        ]"
      />
      <div
        class="unified-item-main"
        :class="{'unified-item-padded': item.padding !== false}"
      >
        <template v-if="item.children">
          <UnifiedPanelItem
            v-for="child in item.children"
            :key="child.id"
            :item="child"
            :panel="panel"
            :host="host"
            :fixed-host="fixedHost"
          />
        </template>
        <div
          v-else
          :ref="(element) => host(item.id, element)"
          class="unified-item-host"
        />
      </div>
    </div>
  </section>
</template>
