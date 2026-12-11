<script setup lang="ts">
import {TooltipTrigger, injectTooltipRootContext} from 'reka-ui';
import {watchPostEffect} from 'vue';

const props = defineProps<{
  /** Tooltip content ID associated with the rendered trigger. */
  contentId: string;
  /** Existing element used for positioning and dismissal. */
  reference?: HTMLElement;
}>();
// Keep Frame's scoped describedby contract connected to Reka's accessible content.
const root = injectTooltipRootContext();
root.contentId = props.contentId;
watchPostEffect(() => {
  if (props.reference && root.trigger.value !== props.reference)
    root.onTriggerChange(props.reference);
});
defineSlots<{
  /** Trigger element receiving Reka's tooltip interactions. */ default?(): unknown;
}>();
</script>
<template>
  <TooltipTrigger as-child :reference="reference"><slot /></TooltipTrigger>
</template>
