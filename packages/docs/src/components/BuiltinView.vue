<script setup lang="ts">
import {useFrame} from '../../../core/src/framework/useFrame';

withDefaults(
  defineProps<{view?: 'workspace' | 'activity' | 'preferences' | 'session'}>(),
  {view: 'workspace'}
);
const frame = useFrame();
</script>
<template>
  <template v-if="view === 'workspace'">
    <div class="side-group-label">PERSONAL WORKSPACE</div>
    <p class="side-description"
      >Choose a view from the activity rail or search for an action.</p
    >
    <button class="side-action" @click="frame.openCommands()"
      >Show all commands</button
    >
  </template>
  <template v-else-if="view === 'preferences'">
    <div class="side-group-label">LAYOUT</div>
    <div class="preference">
      <div
        ><strong>Documentation panel</strong
        ><p>Show documentation navigation.</p></div
      >
      <button
        class="switch"
        :class="{
          on: frame.panels.get('docs.navigation')?.visible.value ?? false,
        }"
        role="switch"
        :aria-checked="
          frame.panels.get('docs.navigation')?.visible.value ?? false
        "
        aria-label="Show documentation panel"
        @click="frame.panels.get('docs.navigation')?.toggle()"
        ><span
      /></button>
    </div>
    <p class="side-description">Layout changes apply to this session.</p>
  </template>
  <div
    v-else
    class="panel-log"
    :class="{'side-log': view === 'activity'}"
    role="log"
    aria-label="Session events"
  >
    <div v-for="entry in frame.state.entries" :key="entry.id"
      ><time>{{ entry.time }}</time
      ><span>{{ entry.message }}</span></div
    >
  </div>
</template>
