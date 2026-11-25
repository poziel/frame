<script setup lang="ts">
import {computed} from 'vue';
import type {SelectOption} from '../../../../components/forms/shared/selectOption';
import type {
  SettingComponentProps,
  SettingValue,
} from '../../../../framework/settings/setting';
import {FrameButton, FrameSelect} from '../../../../index';
import type {AgentConfiguration} from '../../services/agents/agentConfiguration';
import type {AgentConfigurationField} from '../../types/agentConfiguration';
import type {AgentProvider} from '../../types/agentTypes';
import AgentProviderIcon from './AgentProviderIcon.vue';
import {useAgentConfigurationChoices} from './useAgentConfigurationChoices';

defineOptions({inheritAttrs: false});

const props = defineProps<
  SettingComponentProps & {
    configuration: AgentConfiguration;
    field: AgentConfigurationField;
  }
>();
const emit = defineEmits<{'update:modelValue': [value: SettingValue]}>();
const selection = computed(() => props.configuration.defaults());
const {
  provider,
  providers,
  allModels,
  recommended,
  model,
  modelChoices,
  efforts,
  speeds,
  modes,
  expanded,
} = useAgentConfigurationChoices({
  configuration: props.configuration,
  get selection() {
    return selection.value;
  },
  surface: 'settings',
});

const control = computed<{
  options: readonly SelectOption[];
  readonly?: boolean;
  unavailable?: boolean;
  description?: string;
}>(() => {
  switch (props.field) {
    case 'provider':
      return {
        options: providers.value,
        readonly: providers.value.length < 2,
        unavailable: !providers.value.length,
      };
    case 'model':
      return {
        options: modelChoices.value,
        unavailable: !allModels.value.length,
      };
    case 'effort':
      return {
        options: efforts.value,
        unavailable: !model.value?.efforts?.length,
      };
    case 'speed':
      return {
        options: [{value: '', label: 'Provider default'}, ...speeds.value],
        unavailable: !speeds.value.length,
      };
    case 'permission':
      return {
        options: modes.value,
        unavailable: !modes.value.length,
        description: provider.value.permissionDescription,
      };
  }
});
const details = computed(() => {
  const {options, unavailable, description} = control.value;
  if (unavailable) return description;
  const value = selection.value[props.field] ?? '';
  return options.find((option) => option.value === value)?.description;
});

function select(value: string) {
  if (props.field === 'model') {
    // A model change also reconciles the stored effort and speed for that provider.
    props.configuration.setDefault('model', value);
    return;
  }
  emit('update:modelValue', value);
}
</script>

<template>
  <FrameSelect
    :id="inputId"
    :label="setting.label"
    :model-value="control.unavailable ? '' : (selection[field] ?? '')"
    :options="
      control.unavailable
        ? [{value: '', label: 'Not available'}]
        : control.options
    "
    :default-value="String(setting.default)"
    :disabled="disabled || control.unavailable || control.readonly"
    :aria-describedby="
      [$attrs['aria-describedby'], details ? inputId + '-details' : undefined]
        .filter(Boolean)
        .join(' ') || undefined
    "
    @update:model-value="select"
  >
    <template
      v-if="field === 'provider' && !control.unavailable"
      #option-icon="{option}"
    >
      <AgentProviderIcon :provider="option.value as AgentProvider" />
    </template>
  </FrameSelect>
  <p v-if="details" :id="inputId + '-details'" class="setting-description">{{
    details
  }}</p>
  <FrameButton
    v-if="field === 'model' && recommended.length < allModels.length"
    :disabled="disabled"
    @click="expanded = !expanded"
    >{{
      expanded ? 'Show recommended models' : 'Show all available models'
    }}</FrameButton
  >
</template>
