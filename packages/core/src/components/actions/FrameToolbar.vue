<script setup lang="ts">
import {ComponentSourceRenderer} from '../shared/componentSource';
import Icon from '../data-display/Icon.vue';
import {computed} from 'vue';
import {ToolbarRoot, ToolbarButton, ToolbarLink, ToolbarSeparator, useForwardProps} from 'reka-ui';
import type {ToolbarRootProps} from 'reka-ui';
import type {FrameToolbarItem} from './toolbarTypes';
import '../navigation/styles/navigation.scss';

const props = defineProps<
  ToolbarRootProps & {
    /** Toolbar actions, links, and separators rendered when the default slot is absent. */
    items?: FrameToolbarItem[];
    /** Accessible name of the toolbar. */
    label?: string;
  }
>();
const emit = defineEmits<{
  /** The application action was activated. */
  action: [item: FrameToolbarItem];
}>();
const root = computed(() => {
  const {items, label, ...rest} = props;
  return rest;
});
const forwarded = useForwardProps(root);

defineSlots<{
  /** Replaces the built-in toolbar items composition. */
  default?(): unknown;
}>();
</script>
<template>
  <ToolbarRoot
    v-bind="forwarded"
    class="frame-toolbar frame-navigation-text frame-navigation-list-layout"
    :aria-label="label"
    ><slot
      ><template v-for="item in items" :key="item.id"
        ><ToolbarSeparator
          v-if="item.separator"
          class="frame-toolbar-separator" /><ToolbarLink
          v-else-if="item.href && !item.disabled"
          :href="item.href"
          class="frame-toolbar-button frame-navigation-control frame-navigation-focus"
          @click="emit('action', item)"
          ><ComponentSourceRenderer
            :component="Icon"
            shorthand="name"
            v-if="item.icon"
            :source="item.icon" />{{ item.label }}</ToolbarLink
        ><ToolbarButton
          v-else
          :disabled="item.disabled"
          class="frame-toolbar-button frame-navigation-control frame-navigation-focus"
          @click="emit('action', item)"
          ><ComponentSourceRenderer
            :component="Icon"
            shorthand="name"
            v-if="item.icon"
            :source="item.icon" />{{ item.label }}</ToolbarButton
        ></template
      ></slot
    ></ToolbarRoot
  >
</template>

<style lang="scss">
.frame-toolbar-separator {
  width: 1px;
  align-self: stretch;
  /* Background for .frame-toolbar-separator. @token --frame-control-border */
  --_frame-default-control-border-70a9ec99ca: #555;
  background: var(
    --frame-control-border,
    var(--_frame-default-control-border-70a9ec99ca)
  );
  margin: 3px;
}
.frame-toolbar[data-orientation='vertical'] > .frame-toolbar-separator {
  height: 1px;
  width: auto;
}
</style>
