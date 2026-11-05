<script setup lang="ts">
import {reactive} from 'vue';
import QuickMenuExample from './QuickMenuExample.vue';

const options = reactive({
  icons: true,
  details: true,
  shortcuts: true,
  actions: true,
  sections: true,
  separators: true,
});
</script>

<template>
  <section aria-label="Quick Menu comparison">
    <h3>Quick Menu variants</h3>
    <p
      >Both previews use FrameQuickMenu with the same items. Try search, nested
      choices, disabled rows, selection checks, and independent actions. Inline
      presentation keeps both menus visible without competing dialogs.</p
    >
    <div class="quick-menu-options">
      <label v-for="(_, option) in options" :key="option">
        <input v-model="options[option]" type="checkbox" /> {{ option }}
      </label>
    </div>
    <div class="quick-menu-comparison">
      <QuickMenuExample
        v-for="searchable in [true, false]"
        :key="String(searchable)"
        :searchable="searchable"
        v-bind="options"
      />
    </div>
  </section>
</template>

<style scoped lang="scss">
.quick-menu-options {
  display: flex;
  flex-wrap: wrap;
  gap: var(--frame-spacing-normal);
}
.quick-menu-comparison {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--frame-spacing-large);
}
@media (max-width: 800px) {
  .quick-menu-comparison {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
