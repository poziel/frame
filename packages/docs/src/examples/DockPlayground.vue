<script setup lang="ts">
import {computed, onBeforeUnmount, ref} from 'vue';
import {
  useFrame,
  FrameButton,
  FrameTextField,
  FrameSelect,
  type PlacementAnchor,
} from '@frame/core';
import {playgroundOptions} from '../layouts/playgroundOptions';
import DockSample from './DockSample.vue';

const frame = useFrame();
const label = ref('My dock');
const edge = ref<'left' | 'right' | 'top' | 'bottom'>('bottom');
const treatment = ref<'inside' | 'outside' | 'overlay'>('outside');
const anchor = ref('workspace');
const feedback = ref('');
const owned = ref<string[]>([]);
const removers = new Map<string, () => void>();
const entries = computed(() =>
  owned.value
    .map((id) => frame.surfaces.docks.get(id))
    .filter((item) => item !== undefined)
);
const edges = playgroundOptions(['left', 'right', 'top', 'bottom']);
const treatments = playgroundOptions(['inside', 'outside', 'overlay']);
const anchors = playgroundOptions(['workspace', 'inspector', 'statusBar']);
const inspectorRegistration = frame.panels.register({
  id: 'dock.inspector',
  label: 'Inspector',
  placement: {edge: 'right'},
});
inspectorRegistration.controller.registerItem({
  id: 'dock.details',
  label: 'Details',
  component: DockSample,
  props: {label: 'Anchor panel'},
});
inspectorRegistration.controller.open();
let sequence = 0;
/** Builds a typed anchor instead of a string naming a historical shell region. */
function target(): PlacementAnchor {
  return anchor.value === 'inspector'
    ? {kind: 'panel', id: 'dock.inspector'}
    : anchor.value === 'statusBar'
      ? {kind: 'statusBar'}
      : {kind: 'workspace'};
}
/** Creates retained arbitrary content with explicit bounded attachment geometry. */
function createDock() {
  if (!label.value.trim()) return;
  const id = `docs.dock.${++sequence}`;
  const registration = frame.surfaces.docks.register({
    id,
    label: label.value,
    component: DockSample,
    props: {label: label.value},
    placement: {
      mode: 'attached',
      target: target(),
      edge: edge.value,
      placement: treatment.value,
    },
  });
  removers.set(id, registration);
  owned.value.push(id);
  feedback.value =
    'Dock registered. Edit its draft, hide it, then show it again.';
}
/** Moves the same retained component through the placement authority. */
function move(id: string) {
  const result = frame.placement.move(
    {kind: 'dock', id},
    {
      mode: 'attached',
      target: target(),
      edge: edge.value,
      placement: treatment.value,
    }
  );
  feedback.value = result.ok ? 'Dock moved' : result.reason;
}
/** Releases only the selected registration. */
function remove(id: string) {
  removers.get(id)?.();
  removers.delete(id);
  owned.value = owned.value.filter((value) => value !== id);
}
onBeforeUnmount(() => {
  removers.forEach((remove) => remove());
  inspectorRegistration();
});
</script>
<template>
  <main class="dock-playground"
    ><h1>Dock attachments</h1
    ><p
      >Choose an anchor and edge. Overlay stays bounded to its anchor; it is
      separate from floating geometry.</p
    >
    <form class="controls" @submit.prevent="createDock"
      ><label>Label<FrameTextField v-model="label" required /></label
      ><label
        >Anchor<FrameSelect
          v-model="anchor"
          :options="anchors"
          label="Anchor" /></label
      ><label
        >Edge<FrameSelect v-model="edge" :options="edges" label="Edge" /></label
      ><label
        >Placement<FrameSelect
          v-model="treatment"
          :options="treatments"
          label="Placement" /></label
      ><FrameButton type="submit">Create dock</FrameButton></form
    >
    <div class="controls"
      ><FrameButton @click="inspectorRegistration.controller.toggle()"
        >Toggle anchor panel</FrameButton
      ></div
    >
    <article v-for="entry in entries" :key="entry.id"
      ><strong>{{ entry.label }}</strong
      ><FrameButton @click="move(entry.id)">Move to selected anchor</FrameButton
      ><FrameButton @click="entry.setVisible(!entry.visible.value)">{{
        entry.visible.value ? 'Hide' : 'Show'
      }}</FrameButton
      ><FrameButton @click="remove(entry.id)">Remove</FrameButton></article
    >
    <p role="status">{{ feedback }}</p>
  </main>
</template>
<style scoped>
.dock-playground {
  height: 100%;
  overflow: auto;
  box-sizing: border-box;
  padding: var(--frame-spacing-large);
  color: var(--frame-text);
}
.controls,
article {
  display: flex;
  flex-wrap: wrap;
  gap: var(--frame-spacing-small);
  align-items: end;
  margin-block: var(--frame-spacing-small);
}
label {
  display: grid;
  gap: var(--frame-spacing-unit);
}
</style>
