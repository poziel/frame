<script lang="ts">
/** Shared presentation props for Frame components. */
export interface FrameComponentProps {

  /** DOM ID applied to the component's designated element. */
  id?: string;

  /** Shows the component while retaining its mounted state. @defaultValue true */
  visible?: boolean;
}

/** Shared defaults for components that expose the presentation props. */
export const frameComponentDefaults = {visible: true};
</script>

<script setup lang="ts">
import {Primitive} from 'reka-ui';

withDefaults(defineProps<FrameComponentProps>(), frameComponentDefaults);
defineSlots<{
  /** The single element that receives the shared presentation behavior. */
  default(): unknown;
}>();
</script>

<template>
  <Primitive v-show="visible" as-child :id="id"><slot /></Primitive>
</template>
