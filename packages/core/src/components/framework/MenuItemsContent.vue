<script setup lang="ts">
import {shallowReactive, watch, type ComponentPublicInstance} from 'vue';
import type {
  MenuItem,
  MenuLinkItem,
  MenuDestinationItem,
} from '../../framework/views/menuItems';
import {
  Primitive,
  DropdownMenuRoot,
  DropdownMenuTrigger,
  DropdownMenuPortal,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
} from 'reka-ui';
import FrameControlTooltip from '../overlays/FrameControlTooltip.vue';
import {useOverlayBoundary} from '../overlays/overlays';
import type {BarDisplay} from '../../framework/layout/barTypes';
import BarItemContent from './BarItemContent.vue';
import MenuPopupItemContent from '../navigation/MenuPopupItemContent.vue';
import MenuDropdownContent from './MenuDropdownContent.vue';
import MenuCustomContent from './MenuCustomContent.vue';
import type {MenuCustomPool} from './menuCustomPool';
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
  /** Preferred root popup direction; child dropdowns retain their own anchors. */
  dropdownSide?: 'left' | 'right' | 'bottom';
  /** Protected side rail used as the root popup's horizontal anchor. */
  dropdownRail?: HTMLElement;
  /** Root custom content persists across inline/overflow presentation. */
  customPool?: MenuCustomPool;
  /** Internal geometry pass; never creates application custom content. */
  measureWidths?: ReadonlyMap<string, number>;
}>();
defineEmits<{
  /** Reorders root actions without conflating dragging with activation. */
  itemDrag: [id: string, event: PointerEvent];
  /** Alt+arrow keys reorder root items without interfering with menus. */
  itemKey: [id: string, event: KeyboardEvent];
}>();
const {target} = useOverlayBoundary();
const triggers = shallowReactive(new Map<string, HTMLElement>());

type TriggerRef = (value: Element | ComponentPublicInstance | null) => void;

const triggerRefs = new Map<string, TriggerRef>();
/** Stable callbacks prevent ref detach/attach updates from scheduling another render. */
function triggerRef(id: string): TriggerRef {
  let capture = triggerRefs.get(id);
  if (!capture) {
    capture = (value) => captureTrigger(id, value);
    triggerRefs.set(id, capture);
  }
  return capture;
}
watch(
  () => props.items,
  (items) => {
    const ids = new Set(
      items.filter((item) => item.type === 'dropdown').map((item) => item.id)
    );
    for (const id of triggerRefs.keys()) {
      if (!ids.has(id)) {
        triggerRefs.delete(id);
        triggers.delete(id);
      }
    }
  },
  {flush: 'post'}
);
/** Keeps row anchors scoped to their currently mounted registration. */
function captureTrigger(
  id: string,
  value: Element | ComponentPublicInstance | null
): void {
  const element =
    value instanceof HTMLElement
      ? value
      : value && '$el' in value
        ? value.$el
        : undefined;
  if (element instanceof HTMLElement) triggers.set(id, element);
  else triggers.delete(id);
}
/** Navigation activity remains host state; menu actions never become panel items. */
function active(item: MenuItem): boolean {
  if (item.type === 'dropdown')
    return item.items.some((child) => props.visible(child.id) && active(child));
  if (
    item.type === 'title' ||
    item.type === 'separator' ||
    item.type === 'custom'
  )
    return false;
  if (props.activeState) return props.activeState(item.id);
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
    <div
      v-if="item.type === 'custom' && measureWidths && visible(item.id)"
      :data-menu-item="measureWidths ? undefined : item.id"
      :data-menu-measure="measureWidths ? item.id : undefined"
      :style="{width: `${measureWidths.get(item.id) ?? 0}px`}"
    />
    <MenuCustomContent
      v-else-if="item.type === 'custom' && !measureWidths"
      :item="item"
      :visible="visible(item.id)"
      :enabled="enabled(item.id)"
      :menu="menu"
      :pool="customPool"
    />
    <template v-else-if="item.type !== 'custom' && visible(item.id)">
      <span
        v-if="item.type === 'title'"
        class="frame-menu-title"
        :data-menu-item="measureWidths ? undefined : item.id"
        :data-menu-measure="measureWidths ? item.id : undefined"
        >{{ item.label }}</span
      >
      <hr
        :class="{'menu-separator': menu}"
        v-else-if="item.type === 'separator'"
        :data-menu-item="measureWidths ? undefined : item.id"
        :data-menu-measure="measureWidths ? item.id : undefined"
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
      <component
        :is="menu ? DropdownMenuSub : DropdownMenuRoot"
        v-else-if="item.type === 'dropdown'"
      >
        <FrameControlTooltip
          :tooltip="
            !menu && !measureWidths && display === 'icons' ? item.label : false
          "
          v-slot="{describedby}"
        >
          <component
            :aria-describedby="describedby"
            :is="menu ? DropdownMenuSubTrigger : DropdownMenuTrigger"
            :ref="triggerRef(item.id)"
            class="frame-menu-category"
            :class="{
              'menu-item-active': active(item),
              'frame-bar-item': !menu,
              'frame-menu-popup-row': menu,
            }"
            :data-display="menu ? (item.icon ? display : 'text') : undefined"
            :aria-description="
              active(item) ? 'Contains current destination' : undefined
            "
            :disabled="!enabled(item.id)"
            :data-menu-item="measureWidths ? undefined : item.id"
            :data-menu-measure="measureWidths ? item.id : undefined"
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
              :display="display" />
            <MenuPopupItemContent
              v-else
              :label="item.label"
              :icon="display === 'text' ? undefined : item.icon"
              :badge="badge?.(item.id)"
              submenu
          /></component>
        </FrameControlTooltip>
        <DropdownMenuPortal :to="target">
          <MenuDropdownContent
            :sub="menu"
            :boundary="boundary"
            :side="dropdownSide"
            :rail="dropdownRail"
            :trigger="triggers.get(item.id)"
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
          </MenuDropdownContent>
        </DropdownMenuPortal>
      </component>
      <component
        :is="menu ? Primitive : 'span'"
        v-else
        :as-child="menu ? true : undefined"
        v-bind="
          menu
            ? {}
            : measureWidths
              ? {'data-menu-measure': item.id}
              : {'data-menu-item': item.id}
        "
      >
        <component
          :is="menu ? DropdownMenuItem : FrameControlTooltip"
          v-bind="
            menu
              ? {
                  asChild: true,
                  disabled: !enabled(item.id),
                  'data-menu-item': item.id,
                }
              : {
                  tooltip:
                    !measureWidths && display === 'icons' ? item.label : false,
                }
          "
          v-slot="scope"
        >
          <a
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
            :aria-describedby="
              scope && 'describedby' in scope ? scope.describedby : undefined
            "
            :class="{
              'menu-item-active': active(item),
              'frame-bar-item': !menu,
              'frame-menu-popup-row': menu,
            }"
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
            /><MenuPopupItemContent
              v-else
              :label="item.label"
              :icon="display === 'text' ? undefined : item.icon"
              :badge="badge?.(item.id)"
            />
          </a>
          <button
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
            :aria-describedby="
              scope && 'describedby' in scope ? scope.describedby : undefined
            "
            :class="{
              'menu-item-active': active(item),
              'frame-bar-item': !menu,
              'frame-menu-popup-row': menu,
            }"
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
            /><MenuPopupItemContent
              v-else
              :label="item.label"
              :icon="display === 'text' ? undefined : item.icon"
              :badge="badge?.(item.id)"
            />
          </button>
        </component>
      </component>
    </template>
  </template>
</template>

<style scoped lang="scss">
.frame-menu-title {
  /* Noninteractive category heading. @token --frame-muted @context */
  color: var(--frame-muted);
  /* Heading inset matches ordinary menu rows. @token --frame-spacing-small @context */
  padding: var(--frame-spacing-small);
  font-weight: 600;
}
.menu .menu-item-active,
.menu-dropdown .menu-item-active {
  /* Readable current destination foreground on the accent fill. @token --frame-accent-foreground @context */
  color: var(--frame-accent-foreground);
  /* Current destination and ancestor-group selection fill. @token --frame-accent @context */
  background: var(--frame-accent);
}
</style>
