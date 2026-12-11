<script
  setup
  lang="ts"
  generic="T extends FrameGeneralMenuItem | FrameMenuItem">
import {inject} from 'vue';
import {frameKey} from '../../framework/useFrame';
import {computed, ref, watch} from 'vue';
import {
  DropdownMenuRoot,
  DropdownMenuTrigger,
  DropdownMenuPortal,
  DropdownMenuContent,
  useForwardPropsEmits,
  useEmitAsProps,
  type DropdownMenuRootProps,
  type DropdownMenuRootEmits,
  type DropdownMenuContentProps,
  type DropdownMenuContentEmits,
} from 'reka-ui';
import {normalizeMenuItems, type FrameGeneralMenuItem} from './generalMenu';
import type {FrameMenuItem} from './generalMenu';
import MenuList from './MenuList.vue';
import MenuItemContent from './MenuItemContent.vue';
import OverlayScrollbars from '../layout/OverlayScrollbars.vue';
import AnchoredMenu from './AnchoredMenu.vue';
import {useId} from 'vue';
import {useOverlayBoundary} from '../overlays/overlays';
import '../overlays/styles/surfaces.scss';

const commandFrame = inject(frameKey, undefined);
defineOptions({inheritAttrs: false});

const props = withDefaults(
  defineProps<
    DropdownMenuRootProps & {
      /** Menu entries normalized for rendering; select returns the original matching entry. */
      items: readonly T[];
      /** Accessible name of the menu content. */
      label?: string;
      /** Horizontal alignment of menu entry content. @defaultValue left */
      itemAlignment?: 'left' | 'center' | 'right';
      /** Uses the anchored-menu presentation instead of the built-in dropdown trigger. */
      anchor?: HTMLElement;
      /** Coordinates passed to the anchored-menu presentation. */
      point?: {x: number; y: number};
      /** Preferred direction used by the anchored-menu presentation. */
      placement?: 'bottom' | 'right';
      /** Identifier passed to the anchored-menu presentation. */
      id?: string;
      /** Text used when the trigger slot is absent. @defaultValue Actions */
      triggerLabel?: string;
      /** Additional Reka content options for the dropdown presentation; native attributes are forwarded to that content. */
      contentProps?: DropdownMenuContentProps;
    }
  >(),
  {open: undefined, modal: false}
);
const emit = defineEmits<
  Omit<DropdownMenuRootEmits, 'update:open'> &
    Omit<DropdownMenuContentEmits, 'openAutoFocus'> & {
      /** Requests an updated controlled open state for the dropdown presentation. */
      'update:open': [payload: boolean];
      /** Before dropdown content receives focus; preventDefault overrides automatic focusing. */
      openAutoFocus: [event: Event];
      /** Anchored presentation was dismissed. */ close: [];
      /** Menu entry selected, with its originating event when available. */ select: [
        item: T,
        event?: Event,
      ];
    }
>();
defineSlots<{
  /** Trigger element; defaults to a button displaying triggerLabel or Actions. */
  trigger?(): unknown;
  /** Content before the dropdown menu entries. */
  before?(): unknown;
  /** Additional content after dropdown menu entries. */
  default?(): unknown;
  /** Replaces the content of one normalized dropdown menu entry. */
  item?(props: {item: FrameMenuItem}): unknown;
  /** Trailing actions for one normalized menu entry. */
  'item-actions'?(props: {item: FrameMenuItem}): unknown;
}>();
const contentEvents = useEmitAsProps(emit);
const rootProps = computed(() => {
  const {
    items,
    label,
    itemAlignment,
    anchor,
    point,
    placement,
    id,
    triggerLabel,
    contentProps,
    ...root
  } = props;
  return root;
});
const forwarded = useForwardPropsEmits(rootProps, emit);
const localOpen = ref(props.defaultOpen ?? false);
const menuOpen = computed({
  get: () => props.open ?? localOpen.value,
  set: (value: boolean) => {
    localOpen.value = value;
    emit('update:open', value);
  },
});
const rootBindings = computed(() =>
  Object.fromEntries(
    Object.entries(forwarded.value).filter(
      ([key]) => !key.startsWith('on') || key.startsWith('onUpdate:')
    )
  )
);
const triggerAnchor = ref<HTMLElement>();
const owner = useId();
const normalized = computed(() =>
  commandFrame
    ? commandFrame.resolveMenuItems(normalizeMenuItems(props.items))
    : normalizeMenuItems(props.items)
);
const content = ref<{$el: HTMLElement}>();
const surface = computed(() => {
  const element = content.value?.$el;
  return element instanceof HTMLElement
    ? (element.querySelector<HTMLElement>('[data-reka-menu-content]') ??
        element)
    : undefined;
});
function selected(item: FrameMenuItem, event?: Event) {
  emit(
    'select',
    (props.items.find((original) => original.id === item.id) ?? item) as T,
    event
  );
}
const {
  active,
  target,
  layoutBounds: bounds,
} = useOverlayBoundary(() => triggerAnchor.value);
watch(active, (value) => {
  if (!value && menuOpen.value) menuOpen.value = false;
});
const collisionBoundary = computed(() =>
  typeof target.value === 'string' ? undefined : target.value
);
</script>
<template>
  <AnchoredMenu
    v-if="anchor"
    :anchor="anchor"
    :point="point"
    :placement="placement"
    :items="normalized"
    :label="label"
    :id="id"
    :item-alignment="itemAlignment"
    @close="emit('close')"
    @select="selected"
    ><template v-if="$slots['item-actions']" #item-actions="scope"
      ><slot name="item-actions" v-bind="scope" /></template></AnchoredMenu
  ><DropdownMenuRoot
    v-else
    v-bind="rootBindings"
    v-model:open="menuOpen"
    :modal="modal ?? false"
    ><span
      ref="triggerAnchor"
      class="frame-general-anchor frame-dropdown-menu-trigger"
      ><DropdownMenuTrigger as-child
        ><slot name="trigger"
          ><button type="button" class="frame-general-button">{{
            triggerLabel ?? 'Actions'
          }}</button></slot
        ></DropdownMenuTrigger
      ></span
    ><DropdownMenuPortal :to="target"
      ><DropdownMenuContent
        v-bind="{...contentEvents, ...contentProps, ...$attrs}"
        ref="content"
        class="frame-menu frame-menu-popup frame-overlay-surface frame-overlay-interactive frame-box-scope frame-control-scope frame-shell-text frame-scroll-scope"
        @pointermove="
          ($event.currentTarget as HTMLElement).dataset.menuInput = 'pointer'
        "
        @keydown.capture="
          ($event.currentTarget as HTMLElement).dataset.menuInput = 'keyboard'
        "
        :aria-label="label"
        :aria-labelledby="undefined"
        :data-item-alignment="itemAlignment ?? 'left'"
        :data-frame-menu-owner="owner"
        :collision-boundary="collisionBoundary"
        :collision-padding="8"
        :style="{
          maxHeight: Math.max(0, bounds.height - 16) + 'px',
          maxWidth: Math.max(0, bounds.width - 16) + 'px',
        }"
        ><slot name="before" /><MenuList
          :items="normalized"
          kind="dropdown"
          :owner="owner"
          :anchor="triggerAnchor!"
          :item-alignment="itemAlignment ?? 'left'"
          @select="selected"
          @dismiss="menuOpen = false"
          ><template v-if="$slots.item" #item="scope"
            ><slot name="item" :item="scope.item"
              ><MenuItemContent :item="scope.item" /></slot></template
          ><template v-if="$slots['item-actions']" #item-actions="scope"
            ><slot name="item-actions" v-bind="scope" /></template></MenuList
        ><slot /></DropdownMenuContent
      ><OverlayScrollbars v-if="surface" :root="surface" /></DropdownMenuPortal
  ></DropdownMenuRoot>
</template>
