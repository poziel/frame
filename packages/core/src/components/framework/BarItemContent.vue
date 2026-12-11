<script setup lang="ts">
import {ComponentSourceRenderer, type ComponentSource} from '../shared/componentSource';
import type {IconProps} from '../data-display/Icon.vue';
import type {BarDisplay, ItemBadge} from '../../framework/layout/barTypes';
import Icon from '../data-display/Icon.vue';

defineProps<{
  label: string;
  icon?: ComponentSource<IconProps>;
  badge?: ItemBadge;
  display: BarDisplay;
}>();
</script>
<template>
  <span v-if="display !== 'text'" class="bar-icon-slot"
    ><ComponentSourceRenderer
      :component="Icon"
      shorthand="name"
      v-if="icon"
      :source="icon" /><Icon v-else name="window" /></span
  ><span v-if="display !== 'icons'" class="bar-item-label">{{ label }}</span
  ><span
    v-if="badge !== undefined && badge !== ''"
    class="bar-item-badge"
    aria-hidden="true"
    >{{ badge }}</span
  >
</template>
