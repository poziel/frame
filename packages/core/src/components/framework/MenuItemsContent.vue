<script setup lang="ts">
import {computed} from 'vue';
import type {
  MenuItem,
  MenuLinkItem,
  MenuDestinationItem,
} from '../../framework/views/menuItems';
import {
  DropdownMenuRoot,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuPortal,
  DropdownMenuItem,
} from 'reka-ui';
import {useOverlayBoundary} from '../overlays/overlays';
import type {BarDisplay} from '../../framework/layout/barTypes';
import BarItemContent from './BarItemContent.vue';
import './styles/bar-items.scss';

const props = defineProps<{
  /** Registered action tree. */
  items: readonly MenuItem[];
  /** Effective item visibility from its owner. */
  visible: (id: string) => boolean;
  /** Effective item activation gate including ancestor restrictions. */
  enabled: (id: string) => boolean;
  /** Shared activation path for links and actions. */
  activate: (id: string) => unknown;
  /** Label display preference. */
  display: BarDisplay;
  /** Recursive dropdown children use the menu's keyboard focus primitive. */
  menu?: boolean;
  /** Enables direct dragging of root navigation items. */
  canReorder?: boolean;
  /** Effective badge value after the owner's independent visibility preference. */
  badge?: (id: string) => string | number | undefined;
  /** Effective host-projected active state when the owner supports explicit updates. */
  activeState?: (id: string) => boolean;
  /** Optional shell-level collision region for protected navigation. */
  boundary?: HTMLElement;
}>();
defineEmits<{
  /** Reorders root actions without conflating dragging with activation. */
  itemDrag: [id: string, event: PointerEvent];
  /** Alt+arrow keys reorder root items without interfering with menus. */
  itemKey: [id: string, event: KeyboardEvent];
}>();
const {target, layoutBounds} = useOverlayBoundary();
const collisionBoundary = computed(
  () =>
    props.boundary ??
    (typeof target.value === 'string' ? undefined : target.value)
);
/** Navigation activity remains host state; menu actions never become panel items. */
function active(item: MenuItem): boolean {
  if (props.activeState) return props.activeState(item.id);
  if (item.type === 'dropdown')
    return item.items.some((child) => props.visible(child.id) && active(child));
  return (
    (item.type === 'action' ||
      item.type === 'link' ||
      item.type === 'destination') &&
    (typeof item.active === 'function' ? item.active() : !!item.active)
  );
}
/** Intercepts only same-context primary activation; modifiers and new tabs remain native. */
function followLink(
  event: MouseEvent,
  item: MenuLinkItem | MenuDestinationItem
): void {
  if (!props.enabled(item.id)) {
    event.preventDefault();
    return;
  }
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    event.altKey ||
    (item.target && item.target.toLowerCase() !== '_self')
  )
    return;
  event.preventDefault();
  void props.activate(item.id);
}
</script>

<template>
  <template v-for="item in items" :key="item.id">
    <template v-if="visible(item.id)">
      <hr
        v-if="item.type === 'separator'"
        :data-menu-item="item.id"
        aria-label="Separator"
        :tabindex="!menu && canReorder ? 0 : undefined"
        @pointerdown="
          !menu &&
          canReorder &&
          item.draggable !== false &&
          $emit('itemDrag', item.id, $event)
        "
        @keydown="
          !menu &&
          canReorder &&
          $event.altKey &&
          $emit('itemKey', item.id, $event)
        "
      />
      <DropdownMenuRoot v-else-if="item.type === 'dropdown'">
        <DropdownMenuTrigger
          :class="{'menu-item-active': active(item), 'frame-bar-item': !menu}"
          :title="!menu && display === 'icons' ? item.label : undefined"
          :aria-description="
            active(item) ? 'Contains current destination' : undefined
          "
          :disabled="!enabled(item.id)"
          :data-menu-item="item.id"
          :aria-label="item.label"
          @pointerdown="
            !menu &&
            canReorder &&
            item.draggable !== false &&
            $emit('itemDrag', item.id, $event)
          "
          @keydown="
            !menu &&
            canReorder &&
            $event.altKey &&
            $emit('itemKey', item.id, $event)
          "
          ><BarItemContent
            v-if="!menu"
            :label="item.label"
            :icon="item.icon"
            :badge="badge?.(item.id)"
            :display="display"
          /><template v-else
            ><component
              :is="item.icon"
              v-if="item.icon && display !== 'text'"
              class="unified-item-icon"
            /><span v-if="display !== 'icons' || !item.icon">{{
              item.label
            }}</span
            ><span
              v-if="badge?.(item.id) !== undefined"
              class="unified-item-badge"
              >{{ badge?.(item.id) }}</span
            ></template
          ></DropdownMenuTrigger
        >
        <DropdownMenuPortal :to="target">
          <DropdownMenuContent
            class="menu-dropdown frame-overlay-surface"
            :side-offset="4"
            :collision-boundary="collisionBoundary"
            :collision-padding="8"
            :style="{
              maxWidth: `${Math.max(0, layoutBounds.width - 16)}px`,
              maxHeight: `min(${Math.max(0, layoutBounds.height - 16)}px, calc(var(--reka-dropdown-menu-content-available-height) / var(--_frame-ui-zoom, 1)))`,
              overflow: 'auto',
            }"
          >
            <MenuItemsContent
              :items="item.items"
              :visible="visible"
              :enabled="enabled"
              :activate="activate"
              :display="display === 'icons' ? 'both' : display"
              :badge="badge"
              :active-state="activeState"
              :boundary="boundary"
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
        :data-menu-item="item.id"
        @pointerdown="
          !menu &&
          canReorder &&
          item.draggable !== false &&
          $emit('itemDrag', item.id, $event)
        "
        @keydown="
          !menu &&
          canReorder &&
          $event.altKey &&
          $emit('itemKey', item.id, $event)
        "
      >
        <a
          :class="{'menu-item-active': active(item), 'frame-bar-item': !menu}"
          :title="!menu && display === 'icons' ? item.label : undefined"
          v-if="item.type === 'link' || item.type === 'destination'"
          :href="enabled(item.id) ? item.href : undefined"
          :target="item.target"
          :rel="item.rel"
          :aria-label="item.label"
          :aria-disabled="!enabled(item.id)"
          :aria-current="active(item) ? 'page' : undefined"
          @click="followLink($event, item)"
        >
          <BarItemContent
            v-if="!menu"
            :label="item.label"
            :icon="item.icon"
            :badge="badge?.(item.id)"
            :display="display"
          /><template v-else
            ><component
              :is="item.icon"
              v-if="item.icon && display !== 'text'"
              class="unified-item-icon"
            />
            <span v-if="display !== 'icons' || !item.icon">{{
              item.label
            }}</span>
            <span
              v-if="badge?.(item.id) !== undefined"
              class="unified-item-badge"
              >{{ badge?.(item.id) }}</span
            ></template
          >
        </a>
        <button
          :class="{'menu-item-active': active(item), 'frame-bar-item': !menu}"
          :title="!menu && display === 'icons' ? item.label : undefined"
          v-else
          type="button"
          :disabled="!enabled(item.id)"
          :aria-label="item.label"
          :aria-pressed="active(item)"
          @click="activate(item.id)"
        >
          <BarItemContent
            v-if="!menu"
            :label="item.label"
            :icon="item.icon"
            :badge="badge?.(item.id)"
            :display="display"
          /><template v-else
            ><component
              :is="item.icon"
              v-if="item.icon && display !== 'text'"
              class="unified-item-icon"
            />
            <span v-if="display !== 'icons' || !item.icon">{{
              item.label
            }}</span>
            <span
              v-if="badge?.(item.id) !== undefined"
              class="unified-item-badge"
              >{{ badge?.(item.id) }}</span
            ></template
          >
        </button>
      </component>
    </template>
  </template>
</template>

<style scoped lang="scss">
.menu .menu-item-active,
.menu-dropdown .menu-item-active {
  /* Readable current destination foreground on the accent fill. @token --frame-accent-foreground @context */
  color: var(--frame-accent-foreground);
  /* Current destination and ancestor-group selection fill. @token --frame-accent @context */
  background: var(--frame-accent);
}
</style>
