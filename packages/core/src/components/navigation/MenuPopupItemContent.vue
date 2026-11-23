<script setup lang="ts">
import type {Component} from 'vue';
import FrameIcon from '../data-display/FrameIcon.vue';
import VisibilityIndicator from '../framework/VisibilityIndicator.vue';
import './styles/menu-popup.scss';

defineProps<{
  /** Visible row label shared by every menu popup family. */
  label: string;
  /** Optional icon; its column remains reserved when absent. */
  icon?: Component;
  /** Ordinary check mark, independent of navigation activity. */
  checked?: boolean;
  /** Visibility controls use the existing visibility indicator. */
  visibility?: boolean;
  /** Optional trailing keyboard shortcut. */
  shortcut?: string;
  /** Optional owner-projected badge in the metadata column. */
  badge?: string | number;
  /** Nested categories show a trailing arrow. */
  submenu?: boolean;
  /** Indicates an expanded inline submenu. */
  expanded?: boolean;
  /** Marks an iconless inline navigation row without changing its alignment. */
  dot?: boolean;
}>();
</script>

<template>
  <span class="menu-check" aria-hidden="true"
    ><FrameIcon
      v-if="checked && !visibility"
      name="check"
      :size="14" /><component
      v-else-if="icon"
      :is="icon"
      class="menu-popup-icon" /><span v-else-if="dot" class="menu-popup-dot"
  /></span>
  <span class="menu-label">{{ label }}</span>
  <VisibilityIndicator v-if="visibility" :visible="!!checked" />
  <kbd v-if="shortcut">{{ shortcut }}</kbd>
  <span
    v-else-if="badge !== undefined && badge !== ''"
    class="menu-popup-metadata"
    >{{ badge }}</span
  >
  <FrameIcon
    v-if="submenu"
    :name="expanded ? 'chevron-down' : 'chevron-right'"
    :size="13"
    class="menu-chevron"
  /><span v-else class="menu-chevron" />
</template>
