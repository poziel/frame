<script setup lang="ts">
import {computed, ref, watch} from 'vue';
import {FrameButton, FrameSelect} from '../../../../index';
import type {AgentConfiguration} from '../../services/agents/agentConfiguration';
import type {ChatPermissionMode} from '../../types/chatPermissions';
import {
  agentProviderLabels,
  type AgentConfigurationField,
  type AgentConfigurationSurface,
  type AgentSelection,
} from '../../types/agentConfiguration';

const props = defineProps<{
  /** Host policy shared by settings and chat. */
  configuration: AgentConfiguration;
  /** Values displayed on this surface. */
  selection: AgentSelection;
  /** Determines which fields and model recommendations are visible. */
  surface: AgentConfigurationSurface;
  /** Blocks edits during an in-flight session operation. */
  disabled?: boolean;
  /** Permission choices confirmed by this chat's native session. */
  confirmedPermissions?: readonly ChatPermissionMode[];
}>();

const emit = defineEmits<{
  /** Requests an authorized change to one field. */
  select: [field: AgentConfigurationField, value: string];
}>();

const provider = computed(() =>
  props.configuration.provider(props.selection.provider)
);
const model = computed(() =>
  provider.value.models.find((item) => item.id === props.selection.model)
);
const expanded = ref(false);
watch(
  () => props.selection.provider,
  () => {
    expanded.value = false;
  }
);

const allModels = computed(() =>
  provider.value.models.map(({id, label}) => ({value: id, label}))
);
const recommended = computed(() => {
  const subset = props.configuration.recommended(
    props.selection.provider,
    props.surface
  );
  return subset
    ? allModels.value.filter(
        (item) =>
          subset.includes(item.value) || item.value === props.selection.model
      )
    : allModels.value;
});
const modelChoices = computed(() => {
  const models = expanded.value ? allModels.value : recommended.value;
  return provider.value.modelRequired
    ? models
    : [{value: '', label: 'Provider default'}, ...models];
});
const efforts = computed(() => {
  const choices =
    model.value?.efforts?.map((value) => ({value, label: value})) ?? [];
  return model.value?.effortRequired || model.value?.defaultEffort
    ? choices
    : [{value: '', label: 'Model default'}, ...choices];
});
const modes = computed(() => {
  const available =
    props.surface === 'chat'
      ? (props.confirmedPermissions ?? [])
      : provider.value.permissions;
  return available
    .filter(({id}) => provider.value.permissions.some((mode) => mode.id === id))
    .map(({id, label, description}) => ({value: id, label, description}));
});
const providers = computed(() =>
  props.configuration.providers.map(({id}) => ({
    value: id,
    label: agentProviderLabels[id],
  }))
);
</script>

<template>
  <div class="agent-configuration-fields">
    <div v-if="configuration.visible('provider', surface)">
      <div class="frame-field-label">Provider</div>
      <FrameSelect
        label="AI provider"
        :model-value="selection.provider"
        :options="providers"
        :disabled="disabled || providers.length < 2"
        @update:model-value="emit('select', 'provider', $event)"
      />
    </div>
    <div v-if="configuration.visible('model', surface)">
      <div class="frame-field-label">Model</div>
      <FrameSelect
        v-if="allModels.length"
        label="AI model"
        :model-value="selection.model ?? ''"
        :options="modelChoices"
        :disabled="disabled"
        @update:model-value="emit('select', 'model', $event)"
      />
      <p v-else>Model selection is unavailable for this provider.</p>
      <FrameButton
        v-if="recommended.length < allModels.length"
        :disabled="disabled"
        @click="expanded = !expanded"
        >{{
          expanded ? 'Show recommended models' : 'Show all available models'
        }}</FrameButton
      >
    </div>
    <div v-if="configuration.visible('effort', surface)">
      <div class="frame-field-label">Effort</div>
      <FrameSelect
        v-if="model?.efforts?.length"
        label="AI effort"
        :model-value="selection.effort ?? ''"
        :options="efforts"
        :default-value="model?.defaultEffort"
        :disabled="disabled"
        @update:model-value="emit('select', 'effort', $event)"
      />
      <p v-else>Effort selection is unavailable for the current model.</p>
    </div>
    <div v-if="configuration.visible('permission', surface)">
      <div class="frame-field-label">Permissions</div>
      <FrameSelect
        v-if="modes.length"
        label="Agent permissions"
        :model-value="selection.permission ?? ''"
        :options="modes"
        :disabled="disabled"
        @update:model-value="emit('select', 'permission', $event)"
      />
      <p v-else>Permission selection is unavailable for this provider.</p>
    </div>
  </div>
</template>

<style scoped lang="scss">
.agent-configuration-fields {
  display: grid;
  gap: var(--frame-gap);
}
</style>
