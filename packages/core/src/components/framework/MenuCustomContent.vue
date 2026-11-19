<script setup lang="ts">
import {ref, watch} from 'vue';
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
}>();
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
function enterCustom(event: FocusEvent): void {
  if (!props.menu || !(event.currentTarget instanceof HTMLElement)) return;
  event.currentTarget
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
      ><div class="frame-menu-custom-content" @keydown="customKey"
        ><component
          v-if="initialized"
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
