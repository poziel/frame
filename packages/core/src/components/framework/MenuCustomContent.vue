<script setup lang="ts">
import {nextTick, ref, watch, onBeforeUnmount} from 'vue';
import type {MenuCustomPool} from './menuCustomPool';
import {DropdownMenuItem, Primitive} from 'reka-ui';
import type {MenuCustomItem} from '../../framework/views/menuItems';

const props = defineProps<{
  /** Host-owned component and props. */
  item: MenuCustomItem;
  /** Hiding retains content after its first presentation. */
  visible: boolean;
  /** Unavailable or disabled ancestors block interaction. */
  enabled: boolean;
  /** Popup focus entry without selecting or closing the custom content. */
  menu?: boolean;
  /** Stable root content owner shared by inline and overflow outlets. */
  pool?: MenuCustomPool;
}>();
const outlet = ref<HTMLElement>();
let release: (() => void) | undefined;
watch(
  () => [outlet.value, props.visible, props.pool, props.item.id],
  () => {
    release?.();
    release =
      props.pool && props.visible && outlet.value
        ? props.pool.attach(props.item.id, outlet.value)
        : undefined;
  },
  {flush: 'post'}
);
onBeforeUnmount(() => release?.());
const initialized = ref(false);
watch(
  () => props.visible,
  (visible) => {
    if (visible) initialized.value = true;
  },
  {immediate: true}
);
/** Let custom controls own typing, arrows and Tab; Escape still dismisses a popup. */
function customKey(event: KeyboardEvent): void {
  if (event.key !== 'Escape') event.stopPropagation();
}
/** Forward a popup's keyboard entry into its first application control. */
async function enterCustom(event: FocusEvent): Promise<void> {
  if (!props.menu || !(event.currentTarget instanceof HTMLElement)) return;
  const element = event.currentTarget;
  await nextTick();
  element
    .querySelector<HTMLElement>(
      'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"], [contenteditable="true"]'
    )
    ?.focus();
}
</script>

<template>
  <component
    :is="menu ? DropdownMenuItem : Primitive"
    as-child
    :disabled="!enabled"
    :text-value="menu ? item.label : undefined"
    @select.prevent
  >
    <div
      v-show="visible"
      class="frame-menu-custom"
      :data-menu-item="item.id"
      role="group"
      :aria-label="item.label"
      :inert="!enabled || undefined"
      @focus="enterCustom"
      ><div ref="outlet" class="frame-menu-custom-content" @keydown="customKey"
        ><component
          v-if="initialized && !pool"
          :is="item.component"
          v-bind="item.props" /></div></div
  ></component>
</template>

<style scoped lang="scss">
.frame-menu-custom {
  display: flex;
  align-items: center;
  min-width: 0;
}
.frame-menu-custom-content {
  display: contents;
}
</style>
