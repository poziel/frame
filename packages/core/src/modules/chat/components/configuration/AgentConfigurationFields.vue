<script setup lang="ts">
import {computed, ref, watch} from 'vue';
import {FrameButton, FrameSelect} from '../../../../index';
import AgentProviderIcon from './AgentProviderIcon.vue';
import type {AgentProvider} from '../../types/agentTypes';
import type {AgentConfiguration} from '../../services/agents/agentConfiguration';
import type {ChatPermissionMode} from '../../types/chatPermissions';
import {
  agentProviderLabels,
  formatAgentEffort,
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
const unavailable = [{value: '', label: 'Not available'}];
const expanded = ref(false);
watch(
  () => props.selection.provider,
  () => {
    expanded.value = false;
  }
);

const allModels = computed(() =>
  provider.value.models.map(({id, label}) => ({
    value: id,
    label: id.startsWith('opencode/')
      ? label.replace(/^OpenCode · /, '')
      : label,
  }))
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
    model.value?.efforts?.map((value) => ({
      value,
      label: formatAgentEffort(value),
    })) ?? [];
  return model.value?.effortRequired || model.value?.defaultEffort
    ? choices
    : [{value: '', label: 'Model default'}, ...choices];
});
const speeds = computed(() =>
  (model.value?.speeds ?? []).map(({id, label, description}) => ({
    value: id,
    label,
    description,
  }))
);
const modes = computed(() => {
  const available =
    props.surface === 'chat'
      ? (props.confirmedPermissions ?? [])
      : provider.value.permissions;
  return available
    .filter(({id}) => provider.value.permissions.some((mode) => mode.id === id))
    .map(({id, label, description}) => ({
      value: id,
      label,
      description:
        provider.value.permissionChange === 'newSession'
          ? [description, 'Applied when a chat starts.']
              .filter(Boolean)
              .join(' ')
          : description,
    }));
});
const providers = computed(() =>
  props.configuration.providers.map(({id}) => ({
    value: id,
    label: agentProviderLabels[id],
  }))
);
</script>

<template>
  <div
    class="agent-configuration-fields"
    :class="{'agent-configuration-compact': surface === 'chat'}"
  >
    <div v-if="configuration.visible('provider', surface)">
      <div class="frame-field-label">Provider</div>
      <FrameSelect
        label="AI provider"
        :popup-side="surface === 'chat' ? 'right' : undefined"
        :model-value="selection.provider"
        :options="providers"
        :disabled="disabled || providers.length < 2"
        @update:model-value="emit('select', 'provider', $event)"
      >
        <template #option-icon="{option}">
          <AgentProviderIcon :provider="option.value as AgentProvider" />
        </template>
      </FrameSelect>
    </div>
    <div v-if="configuration.visible('model', surface)">
      <div class="frame-field-label">Model</div>
      <FrameSelect
        v-if="allModels.length || surface === 'chat'"
        label="AI model"
        :popup-side="surface === 'chat' ? 'right' : undefined"
        :model-value="allModels.length ? (selection.model ?? '') : ''"
        :options="allModels.length ? modelChoices : unavailable"
        :disabled="disabled || !allModels.length"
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
        v-if="model?.efforts?.length || surface === 'chat'"
        label="AI effort"
        :popup-side="surface === 'chat' ? 'right' : undefined"
        :model-value="model?.efforts?.length ? (selection.effort ?? '') : ''"
        :options="model?.efforts?.length ? efforts : unavailable"
        :default-value="model?.defaultEffort"
        :disabled="disabled || !model?.efforts?.length"
        @update:model-value="emit('select', 'effort', $event)"
      />
      <p v-else>Effort selection is unavailable for the current model.</p>
    </div>
    <div
      v-if="
        configuration.visible('speed', surface) &&
        (surface === 'chat' || speeds.length)
      "
    >
      <div class="frame-field-label">Speed</div>
      <FrameSelect
        label="AI speed"
        :popup-side="surface === 'chat' ? 'right' : undefined"
        :model-value="speeds.length ? (selection.speed ?? '') : ''"
        :options="
          speeds.length
            ? [{value: '', label: 'Provider default'}, ...speeds]
            : unavailable
        "
        :disabled="disabled || !speeds.length"
        @update:model-value="emit('select', 'speed', $event)"
      />
    </div>
    <div v-if="configuration.visible('permission', surface)">
      <div class="frame-field-label">Permissions</div>
      <FrameSelect
        v-if="modes.length || surface === 'chat'"
        label="Agent permissions"
        :popup-side="surface === 'chat' ? 'right' : undefined"
        :model-value="modes.length ? (selection.permission ?? '') : ''"
        :options="modes.length ? modes : unavailable"
        :tooltip="modes.length ? undefined : provider.permissionDescription"
        :disabled="disabled || !modes.length"
        @update:model-value="emit('select', 'permission', $event)"
      />
      <p v-else>{{
        provider.permissionDescription ??
        'Permission selection is unavailable for this provider.'
      }}</p>
    </div>
  </div>
</template>

<style scoped lang="scss">
.agent-configuration-fields {
  display: grid;
  gap: var(--frame-gap);
}

.agent-configuration-compact {
  gap: var(--frame-spacing-small);
}

.agent-configuration-compact > div {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  align-items: center;
  column-gap: var(--frame-content-padding);
  row-gap: var(--frame-spacing-small);
}

.agent-configuration-compact :deep(.frame-select-anchor) {
  justify-self: end;
  width: fit-content;
  max-width: 100%;
}

.agent-configuration-compact :deep(.frame-select) {
  --frame-button-frame-select-gap: var(--frame-spacing-small);
  --frame-button-frame-select-border: 0;
  --frame-button-frame-select-background: transparent;
  --frame-input-border: 0;
  --frame-input-hover-border: 0;
  --frame-input-hover-outline: none;
  --frame-button-frame-select-color: var(--frame-muted);
  --frame-button-frame-select-border-radius: var(--frame-control-radius);
  justify-content: flex-end;
  min-width: 0;
  padding-inline-end: var(--frame-spacing-small);
  text-align: end;
}

.agent-configuration-compact :deep(.frame-select:not(:disabled):hover),
.agent-configuration-compact :deep(.frame-select[data-state='open']) {
  color: var(--frame-text);
}

.agent-configuration-compact :deep(.frame-select > span:first-child) {
  min-width: 0;
}

.agent-configuration-compact
  :deep(.frame-select[data-state='closed'] > .frame-icon) {
  rotate: -90deg;
}

.agent-configuration-compact
  :deep(.frame-select[data-state='closed']:dir(rtl) > .frame-icon) {
  rotate: 90deg;
}

.agent-configuration-compact :deep(.frame-button) {
  --frame-button-frame-button-border: 0;
  --frame-button-frame-button-ghost-hover-not-disabled-background: transparent;
  grid-column: 2;
  justify-self: end;
  color: var(--frame-muted);
}

.agent-configuration-compact :deep(.frame-button:not(:disabled):hover) {
  color: var(--frame-text);
}
</style>
