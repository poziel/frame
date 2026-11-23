<script setup lang="ts">
import {
  onBeforeUnmount,
  shallowReactive,
  ref,
  watch,
  type ComponentPublicInstance,
} from 'vue';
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
import FrameIcon from '../data-display/FrameIcon.vue';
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
  /** Side navigation categories render disclosure rows in document flow. */
  inlineSubmenus?: boolean;
  /** Compact descendants share popup row sizing and icon alignment. */
  inlineChild?: boolean;
  /** Mouse interaction for side categories; touch and keyboard remain explicit. */
  hoverSubmenus?: boolean;
  /** Carries mouse intent through portalled descendants of an open root. */
  popupPointer?: (inside: boolean, event: PointerEvent) => void;
}>();
defineEmits<{
  /** Reorders root actions without conflating dragging with activation. */
  itemDrag: [id: string, event: PointerEvent];
  /** Alt+arrow keys reorder root items without interfering with menus. */
  itemKey: [id: string, event: KeyboardEvent];
}>();
const {target} = useOverlayBoundary();
const triggers = shallowReactive(new Map<string, HTMLElement>());
const openCategory = ref<string>();
const pointerCategory = ref<string>();
let hoverTimer: ReturnType<typeof setTimeout> | undefined;

/** Cancels mouse transitions while crossing from the anchor to its popup. */
function cancelHover(): void {
  clearTimeout(hoverTimer);
}

/** Opens only mouse-hovered, enabled popup categories. */
function enterCategory(id: string, event: PointerEvent): void {
  if (
    !props.hoverSubmenus ||
    event.pointerType !== 'mouse' ||
    !props.enabled(id)
  )
    return;
  cancelHover();
  hoverTimer = setTimeout(() => {
    pointerCategory.value = id;
    openCategory.value = id;
  }, 100);
}

/** Lets the pointer cross the gap between the navigation rail and a popup. */
function popupPointer(id: string, inside: boolean, event: PointerEvent): void {
  if (
    !props.hoverSubmenus ||
    props.inlineSubmenus ||
    event.pointerType !== 'mouse'
  )
    return;
  cancelHover();
  if (!inside && openCategory.value === id && pointerCategory.value === id) {
    hoverTimer = setTimeout(() => {
      if (openCategory.value === id) openCategory.value = undefined;
    }, 240);
  }
}

/** Synchronizes Reka keyboard, touch, and outside-dismiss interactions. */
function updateCategory(id: string, open: boolean): void {
  if (!props.hoverSubmenus || props.menu || props.measureWidths) return;
  cancelHover();
  if (open) {
    pointerCategory.value = undefined;
    openCategory.value = id;
  } else if (openCategory.value === id) openCategory.value = undefined;
}

watch(
  () => [props.inlineSubmenus, props.hoverSubmenus, props.dropdownSide],
  () => {
    cancelHover();
    openCategory.value = undefined;
    pointerCategory.value = undefined;
  }
);
onBeforeUnmount(cancelHover);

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
      <div
        v-else-if="item.type === 'dropdown' && inlineSubmenus"
        class="frame-inline-menu-category"
        :data-menu-item="item.id"
      >
        <button
          type="button"
          :ref="triggerRef(item.id)"
          class="frame-menu-category"
          :class="{
            'menu-item-active': active(item),
            'frame-bar-item': !inlineChild,
            'frame-menu-popup-row': inlineChild,
          }"
          :disabled="!enabled(item.id)"
          :aria-expanded="openCategory === item.id"
          @click="
            cancelHover();
            openCategory = openCategory === item.id ? undefined : item.id;
          "
        >
          <BarItemContent
            v-if="!inlineChild"
            :label="item.label"
            :icon="item.icon"
            :badge="badge?.(item.id)"
            display="both"
          />
          <FrameIcon
            v-if="!inlineChild"
            :name="openCategory === item.id ? 'chevron-down' : 'chevron-right'"
            :size="14"
            aria-hidden="true"
          />
          <MenuPopupItemContent
            v-else
            :label="item.label"
            :icon="item.icon"
            :badge="badge?.(item.id)"
            :expanded="openCategory === item.id"
            submenu
            dot
          />
        </button>
        <div
          v-if="openCategory === item.id && enabled(item.id)"
          class="frame-inline-menu-children"
          @keydown.esc.stop="
            openCategory = undefined;
            triggers.get(item.id)?.focus();
          "
        >
          <MenuItemsContent
            :items="item.items"
            :visible="visible"
            :enabled="enabled"
            :activate="activate"
            display="both"
            :badge="badge"
            :active-state="activeState"
            inline-submenus
            inline-child
          />
        </div>
      </div>
      <component
        :is="menu ? DropdownMenuSub : DropdownMenuRoot"
        v-else-if="item.type === 'dropdown'"
        v-bind="
          !menu && hoverSubmenus && !measureWidths
            ? {open: openCategory === item.id, modal: false}
            : {}
        "
        @update:open="updateCategory(item.id, $event)"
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
            @pointerenter="
              !menu && !measureWidths && enterCategory(item.id, $event)
            "
            @pointerleave="!menu && popupPointer(item.id, false, $event)"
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
            :pointer-opened="
              !menu && hoverSubmenus && pointerCategory === item.id
            "
            @pointerenter="
              menu
                ? props.popupPointer?.(true, $event)
                : popupPointer(item.id, true, $event)
            "
            @pointerleave="
              menu
                ? props.popupPointer?.(false, $event)
                : popupPointer(item.id, false, $event)
            "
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
              :popup-pointer="
                menu
                  ? props.popupPointer
                  : hoverSubmenus
                    ? (inside, event) => popupPointer(item.id, inside, event)
                    : undefined
              "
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
              'frame-bar-item': !menu && !inlineChild,
              'frame-menu-popup-row': menu || inlineChild,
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
              v-if="!menu && !inlineChild"
              :label="item.label"
              :icon="item.icon"
              :badge="badge?.(item.id)"
              :display="display"
            /><MenuPopupItemContent
              v-else
              :label="item.label"
              :icon="display === 'text' ? undefined : item.icon"
              :badge="badge?.(item.id)"
              :dot="inlineChild"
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
              'frame-bar-item': !menu && !inlineChild,
              'frame-menu-popup-row': menu || inlineChild,
            }"
            v-else
            type="button"
            :disabled="!enabled(item.id)"
            :aria-label="item.label"
            :aria-pressed="active(item)"
            @click="activate(item.id)"
          >
            <BarItemContent
              v-if="!menu && !inlineChild"
              :label="item.label"
              :icon="item.icon"
              :badge="badge?.(item.id)"
              :display="display"
            /><MenuPopupItemContent
              v-else
              :label="item.label"
              :icon="display === 'text' ? undefined : item.icon"
              :badge="badge?.(item.id)"
              :dot="inlineChild"
            />
          </button>
        </component>
      </component>
    </template>
  </template>
</template>

<style scoped lang="scss">
.frame-inline-menu-category,
.frame-inline-menu-children {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  min-width: 0;
}
.frame-inline-menu-children {
  /* Indent children relative to their category. @token --frame-spacing-unit @context */
  padding-inline-start: var(--frame-spacing-unit);
  /* Separate the first child from its category's highlight. @token --frame-spacing-small @context */
  margin-block-start: var(--frame-spacing-small);
}
.frame-inline-menu-category > .frame-bar-item > :last-child {
  margin-inline-start: auto;
}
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
