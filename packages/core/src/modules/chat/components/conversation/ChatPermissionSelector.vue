<script setup lang="ts">
import {computed} from 'vue';
import {FrameSelect} from '../../../../index';
import type {ChatPermissionController} from '../../types/chatPermissions';

const props = defineProps<{
  permissions: ChatPermissionController;
  busy: boolean;
}>();
const state = computed(() => props.permissions.state);
const options = computed(() =>
  props.permissions.modes.map(({id, label, description}) => ({
    value: id,
    label,
    description,
  }))
);
async function select(mode: string) {
  if (!props.busy && !state.value.pending && !state.value.error)
    await props.permissions.select(mode);
}
</script>

<template>
  <span v-if="state.pending" role="status">Updating permissions…</span>
  <span v-if="state.error" role="alert">{{ state.error }}</span>
  <FrameSelect
    label="Agent permissions"
    :model-value="state.activeMode"
    :options="options"
    :disabled="busy || state.pending || !!state.error || options.length < 2"
    @update:model-value="select"
  />
</template>
