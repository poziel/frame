<script setup lang="ts">
import {ref} from 'vue';
import {FrameButton, FrameReorderList, FrameTextField} from '@frame/core';

const props = defineProps<{
  /** Tab identity displayed beside its persistent draft. */
  label: string;
  /** Application-owned interaction policy shared with the playground controls. */
  movement: {disabled: boolean};
  /** Optional example layers, with independent order in each document tab. */
  items?: readonly string[];
}>();
const draft = ref(`${props.label} draft stays with this tab`);
const count = ref(0);
const order = ref([...(props.items ?? [])]);
const selected = ref<string[]>([]);
</script>

<template>
  <section class="workspace-sample" :aria-label="`${label} document`">
    <header>
      <h2>{{ label }}</h2>
      <FrameButton :aria-label="`${label} counter`" @click="count++"
        >Count: {{ count }}</FrameButton
      >
    </header>
    <label
      >{{ label }} draft<FrameTextField
        v-model="draft"
        :aria-label="`${label} draft`"
    /></label>
    <template v-if="items?.length">
      <p>Drag layers to reorder. Use Shift or Ctrl to select several.</p>
      <FrameReorderList
        v-model="order"
        v-model:selected="selected"
        :label="`${label} layers`"
        :disabled="movement.disabled"
      >
        <template #default="{id, selected: active, select}">
          <FrameButton
            class="layer-row"
            variant="ghost"
            :aria-pressed="active"
            @click="select"
            >{{ id }}</FrameButton
          >
        </template>
        <template #drag-preview="{ids}"
          ><strong>Moving {{ ids.join(', ') }}</strong></template
        >
      </FrameReorderList>
      <output :aria-label="`${label} layer order`">{{
        order.join(' → ')
      }}</output>
    </template>
    <p v-else
      >Switch tabs or drag this tab into another pane. The draft and counter
      stay with it.</p
    >
  </section>
</template>

<style scoped>
.workspace-sample {
  display: grid;
  align-content: start;
  gap: var(--frame-spacing-small);
  padding: var(--frame-spacing-normal);
  color: var(--frame-text);
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--frame-gap);
}
h2,
p {
  margin: 0;
}
h2 {
  font-size: var(--frame-font-size-body);
}
p,
output {
  color: var(--frame-muted);
  font-size: var(--frame-view-compact-font-size);
}
label {
  display: grid;
  gap: var(--frame-spacing-small);
}
.layer-row {
  width: 100%;
  justify-content: flex-start;
}
.layer-row[aria-pressed='true'] {
  background: var(--frame-menu-hover);
}
</style>
