<script setup lang="ts">
import {computed} from 'vue';
import {FrameCheckboxGroup} from '../../../../index';
import type {SettingComponentProps} from '../../../../framework/settings/setting';
import type {AgentConfiguration} from '../../services/agents/agentConfiguration';
import type {AgentProvider} from '../../types/agentTypes';
import {agentModelLabel} from './useAgentConfigurationChoices';

const props = defineProps<
  SettingComponentProps & {
    configuration: AgentConfiguration;
    provider: AgentProvider;
  }
>();
const emit = defineEmits<{'update:modelValue': [value: string]}>();
const models = computed(() =>
  props.configuration.provider(props.provider).models.map(({id, label}) => ({
    value: id,
    label: agentModelLabel(id, label),
  }))
);
const visibleIds = computed(() => {
  const hidden = props.configuration.hiddenChatModels(props.provider);
  return models.value.map(({value}) => value).filter((id) => !hidden?.has(id));
});

function selectModels(ids: string[]) {
  emit(
    'update:modelValue',
    props.configuration.chatModelVisibilityValue(props.provider, ids)
  );
}
</script>

<template>
  <FrameCheckboxGroup
    v-if="models.length"
    class="agent-model-visibility"
    :id="inputId"
    :label="setting.label"
    :model-value="visibleIds"
    :options="models"
    :disabled="disabled"
    @update:model-value="selectModels"
  />
  <p v-else class="setting-description"
    >No selectable models are available for this provider.</p
  >
</template>

<style scoped lang="scss">
.agent-model-visibility {
  display: block;
  inline-size: 100%;
  columns: 12rem 3;
  column-gap: var(--frame-gap);
}

.agent-model-visibility :deep(label) {
  display: flex;
  break-inside: avoid;
  padding-block: var(--frame-spacing-small);
  overflow-wrap: anywhere;
}
</style>
