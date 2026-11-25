<script setup lang="ts">
import {FrameButton, FrameSelect} from '../../../../index';
import {useAgentConfigurationChoices} from './useAgentConfigurationChoices';
import AgentProviderIcon from './AgentProviderIcon.vue';
import type {AgentProvider} from '../../types/agentTypes';
import type {AgentConfiguration} from '../../services/agents/agentConfiguration';
import type {ChatPermissionMode} from '../../types/chatPermissions';
import {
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
  /** Restricts choices that would require replacing a conversation with messages. */
  lockSession?: boolean;
  /** Permission choices confirmed by this chat's native session. */
  confirmedPermissions?: readonly ChatPermissionMode[];
  /** Effective model confirmed when the current default-model session started. */
  resolvedModel?: string;
}>();

const emit = defineEmits<{
  /** Requests an authorized change to one field. */
  select: [field: AgentConfigurationField, value: string];
}>();

const unavailable = [{value: '', label: 'Not available'}];
const {
  provider,
  model,
  providers,
  allModels,
  recommended,
  modelChoices,
  efforts,
  speeds,
  modes,
  expanded,
  canChange,
  canSelect,
} = useAgentConfigurationChoices(props);
const lockedMessage = 'Start a new conversation to change this setting.';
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
        :disabled="
          disabled ||
          providers.length < 2 ||
          (lockSession && !canChange('provider'))
        "
        :tooltip="
          lockSession && providers.length > 1 && !canChange('provider')
            ? lockedMessage
            : undefined
        "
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
        :options="
          allModels.length || resolvedModel || provider.defaultModel
            ? modelChoices.filter(
                ({value}) =>
                  !lockSession ||
                  value === (selection.model ?? '') ||
                  canSelect('model', value)
              )
            : unavailable
        "
        :disabled="
          disabled || !allModels.length || (lockSession && !canChange('model'))
        "
        :tooltip="
          lockSession && allModels.length && !canChange('model')
            ? lockedMessage
            : undefined
        "
        @update:model-value="emit('select', 'model', $event)"
      />
      <p v-else>Model selection is unavailable for this provider.</p>
      <FrameButton
        v-if="
          recommended.length < allModels.length &&
          (!lockSession || canChange('model'))
        "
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
        :disabled="
          disabled ||
          !model?.efforts?.length ||
          (lockSession && !canChange('effort'))
        "
        :tooltip="
          lockSession && model?.efforts?.length && !canChange('effort')
            ? lockedMessage
            : undefined
        "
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
        :tooltip="
          modes.length
            ? lockSession && !canChange('permission')
              ? lockedMessage
              : undefined
            : provider.permissionDescription
        "
        :disabled="
          disabled || !modes.length || (lockSession && !canChange('permission'))
        "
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
  /* Gap between the compact select value and its icon. @token --frame-button-frame-select-gap */
  --frame-button-frame-select-gap: var(--frame-spacing-small);
  /* Resting border of the compact select trigger. @token --frame-button-frame-select-border */
  --frame-button-frame-select-border: 0;
  /* Resting background of the compact select trigger. @token --frame-button-frame-select-background */
  --frame-button-frame-select-background: transparent;
  /* Shared input border override for the compact select. @token --frame-input-border */
  --frame-input-border: 0;
  /* Pointer hover border override for the compact select. @token --frame-input-hover-border */
  --frame-input-hover-border: 0;
  /* Pointer hover outline override for the compact select. @token --frame-input-hover-outline */
  --frame-input-hover-outline: none;
  /* Foreground color of the compact select trigger. @token --frame-button-frame-select-color */
  --frame-button-frame-select-color: var(--frame-muted);
  /* Corner radius of the compact select trigger. @token --frame-button-frame-select-border-radius */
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
  /* Resting border of the compact action. @token --frame-button-frame-button-border */
  --frame-button-frame-button-border: 0;
  /* Hover background of an enabled compact action. @token --frame-button-frame-button-ghost-hover-not-disabled-background */
  --frame-button-frame-button-ghost-hover-not-disabled-background: transparent;
  grid-column: 2;
  justify-self: end;
  color: var(--frame-muted);
}

.agent-configuration-compact :deep(.frame-button:not(:disabled):hover) {
  color: var(--frame-text);
}
</style>
