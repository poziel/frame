<script setup lang="ts">
import {ComponentSourceRenderer} from '../shared/componentSource';
import Icon from '../data-display/Icon.vue';
import {computed} from 'vue';
import type {LayoutDragSource, LayoutDragPreview} from '../../framework/layout/dragPreview';

const props = defineProps<{
  /** Captured source shared with the configured custom preview. */
  source: Readonly<LayoutDragSource>;
  /** Host-resolved default metadata or custom Vue component. */
  preview: LayoutDragPreview;
}>();
const items = computed(() =>
  props.source.items?.length === 1 &&
  props.source.items[0]?.label === props.preview.label
    ? []
    : (props.source.items ?? [])
);
</script>
<template>
  <component
    v-if="preview.component"
    :is="preview.component"
    v-bind="preview.props"
    :source="source" />
  <template v-else>
    <div class="drag-source-label">
      <ComponentSourceRenderer
        :component="Icon"
        shorthand="name"
        :source="preview.icon"
        v-if="preview.icon"
        class="frame-item-icon" />
      <span>{{ preview.label }}</span>
    </div>
    <div v-if="items.length" class="drag-source-items">
      <span
        v-for="item in items.slice(0, 3)"
        :key="item.id"
        class="drag-source-label">
        <ComponentSourceRenderer
          :component="Icon"
          shorthand="name"
          :source="item.icon"
          v-if="item.icon"
          class="frame-item-icon" />
        <span>{{ item.label }}</span>
      </span>
      <span v-if="items.length > 3">+{{ items.length - 3 }}</span>
    </div>
  </template>
</template>
<style scoped lang="scss">
.drag-source-label,
.drag-source-items {
  display: flex;
  align-items: center;
  gap: var(--frame-gap);
  min-width: 0;
}
.drag-source-label span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.drag-source-items {
  margin-top: var(--frame-spacing-small);
  flex-wrap: wrap;
  color: var(--frame-muted);
}
</style>
