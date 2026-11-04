<script setup lang="ts">
import DockSample from '../examples/DockSample.vue';
</script>
<template>
  <section class="dialog-sample">
    <p
      >Drag the title bar, resize an edge, or maximize this dialog. Your draft
      and counter stay in place.</p
    >
    <DockSample label="Dialog draft" />
  </section>
</template>
<style scoped>
.dialog-sample {
  display: grid;
  gap: var(--frame-spacing-normal);
  padding: var(--frame-spacing-normal);
}
p {
  margin: 0;
  color: var(--frame-muted);
}
</style>
