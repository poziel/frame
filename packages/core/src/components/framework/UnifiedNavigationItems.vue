<script setup lang="ts">
import type {NavigationItem} from '../../framework/views/navigationItems';
import {
  DropdownMenuRoot,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuPortal,
  DropdownMenuItem,
} from 'reka-ui';
import {useOverlayBoundary} from '../overlays/overlays';

defineProps<{
  /** Registered action tree. */
  items: readonly NavigationItem[];
  /** Effective item visibility from its owner. */
  visible: (id: string) => boolean;
  /** Effective item activation gate including ancestor restrictions. */
  enabled: (id: string) => boolean;
  /** Shared activation path for links and actions. */
  activate: (id: string) => unknown;
  /** Label display preference. */
  display: string;
  /** Recursive dropdown children use the menu's keyboard focus primitive. */
  menu?: boolean;
  /** Root navigation items can expose explicit reorder handles. */
  canReorder?: boolean;
  /** Effective badge value after the owner's independent visibility preference. */
  badge?: (id: string) => string | number | undefined;
}>();
defineEmits<{
  /** Reorders root actions without conflating dragging with activation. */
  itemDrag: [id: string, event: PointerEvent];
  /** Dedicated handles provide the same reorder operation to keyboard users. */
  itemKey: [id: string, event: KeyboardEvent];
}>();
const {target} = useOverlayBoundary();
/** Navigation activity remains host state; action items never become views. */
function active(item: NavigationItem): boolean {
  return (
    (item.type === 'action' || item.type === 'link') &&
    (typeof item.active === 'function' ? item.active() : !!item.active)
  );
}
</script>

<template>
  <template v-for="item in items" :key="item.id">
    <template v-if="visible(item.id)">
      <button
        v-if="!menu && canReorder && item.draggable !== false"
        type="button"
        class="unified-view-drag-handle"
        :data-unified-nav-item="item.id"
        :aria-label="`Move ${item.type === 'separator' ? 'separator' : item.label}; use arrow keys to reorder`"
        @pointerdown.stop="$emit('itemDrag', item.id, $event)"
        @keydown="$emit('itemKey', item.id, $event)"
        >⠿</button
      >
      <hr v-if="item.type === 'separator'" />
      <DropdownMenuRoot v-else-if="item.type === 'dropdown'">
        <DropdownMenuTrigger
          :disabled="!enabled(item.id)"
          :data-unified-nav-item="item.id"
          :aria-label="item.label"
          ><component
            :is="item.icon"
            v-if="item.icon && display !== 'text'"
            class="unified-view-icon"
          /><span v-if="display !== 'icons' || !item.icon">{{
            item.label
          }}</span
          ><span
            v-if="badge?.(item.id) !== undefined"
            class="unified-view-badge"
            >{{ badge?.(item.id) }}</span
          ></DropdownMenuTrigger
        >
        <DropdownMenuPortal :to="target">
          <DropdownMenuContent class="unified-navigation-menu" :side-offset="4">
            <UnifiedNavigationItems
              :items="item.items"
              :visible="visible"
              :enabled="enabled"
              :activate="activate"
              :display="display"
              :badge="badge"
              menu
            />
          </DropdownMenuContent>
        </DropdownMenuPortal>
      </DropdownMenuRoot>
      <component
        :is="menu ? DropdownMenuItem : 'span'"
        v-else
        :as-child="menu ? true : undefined"
        :disabled="menu ? !enabled(item.id) : undefined"
        :data-unified-nav-item="item.id"
      >
        <a
          v-if="item.type === 'link'"
          :href="enabled(item.id) ? item.href : undefined"
          :target="item.target"
          :rel="item.rel"
          :aria-label="item.label"
          :aria-disabled="!enabled(item.id)"
          :aria-current="active(item) ? 'page' : undefined"
          @click.prevent="enabled(item.id) && activate(item.id)"
        >
          <component
            :is="item.icon"
            v-if="item.icon && display !== 'text'"
            class="unified-view-icon"
          />
          <span v-if="display !== 'icons' || !item.icon">{{ item.label }}</span>
          <span
            v-if="badge?.(item.id) !== undefined"
            class="unified-view-badge"
            >{{ badge?.(item.id) }}</span
          >
        </a>
        <button
          v-else
          type="button"
          :disabled="!enabled(item.id)"
          :aria-label="item.label"
          :aria-pressed="active(item)"
          @click="activate(item.id)"
        >
          <component
            :is="item.icon"
            v-if="item.icon && display !== 'text'"
            class="unified-view-icon"
          />
          <span v-if="display !== 'icons' || !item.icon">{{ item.label }}</span>
          <span
            v-if="badge?.(item.id) !== undefined"
            class="unified-view-badge"
            >{{ badge?.(item.id) }}</span
          >
        </button>
      </component>
    </template>
  </template>
</template>
