<script setup lang="ts">
import {computed} from 'vue';
import {FrameButton, FrameIconButton, FrameSelect} from '../../../../index';
import type {SettingComponentProps} from '../../../../framework/settings/setting';
import type {AgentConfiguration} from '../../services/agents/agentConfiguration';
import type {AgentProvider} from '../../types/agentTypes';
import {
  formatAgentEffort,
  type AgentConfigurationPreset,
} from '../../types/agentConfiguration';
import {agentModelLabel} from './useAgentConfigurationChoices';

const props = defineProps<
  SettingComponentProps & {
    configuration: AgentConfiguration;
    provider: AgentProvider;
  }
>();
const emit = defineEmits<{'update:modelValue': [value: string]}>();
const activeProvider = computed(() =>
  props.configuration.provider(props.provider)
);
const steps = computed(() => props.configuration.sliderSteps(props.provider));
const models = computed(() =>
  activeProvider.value.models.map(({id, label}) => ({
    value: id,
    label: agentModelLabel(id, label),
  }))
);
const modelFor = (id: string) =>
  activeProvider.value.models.find((model) => model.id === id);
const canEdit = (field: 'model' | 'effort' | 'speed') =>
  !props.disabled && props.configuration.visible(field, 'chat');

function modelOptions(id: string) {
  return modelFor(id)
    ? models.value
    : [
        ...models.value,
        {value: id, label: id + ' (unavailable)', disabled: true},
      ];
}

function effortOptions(id: string) {
  const efforts = modelFor(id)?.efforts;
  return activeProvider.value.effortChange !== 'none' && efforts?.length
    ? [
        {value: '', label: 'Model default'},
        ...efforts.map((value) => ({
          value,
          label: formatAgentEffort(value),
        })),
      ]
    : [{value: '', label: 'Not available'}];
}

function speedOptions(id: string) {
  const speeds = modelFor(id)?.speeds;
  return activeProvider.value.modelChange === 'nextTurn' && speeds?.length
    ? [
        {value: 'keep', label: 'Keep current'},
        {value: '', label: 'Provider default'},
        ...speeds.map(({id, label, description}) => ({
          value: id,
          label,
          description,
        })),
      ]
    : [{value: 'keep', label: 'Not available'}];
}

function save(rows: readonly AgentConfigurationPreset[]) {
  emit('update:modelValue', JSON.stringify(rows));
}

function change(index: number, next: AgentConfigurationPreset) {
  save(steps.value.map((row, at) => (at === index ? next : row)));
}

function add() {
  const model = steps.value[steps.value.length - 1]?.model;
  const id =
    (model && modelFor(model)?.id) ||
    props.configuration.defaults(props.provider).model ||
    models.value[0]?.value;
  if (id) save([...steps.value, {model: id}]);
}
</script>

<template>
  <div :id="inputId" class="agent-slider-table">
    <table v-if="steps.length" :aria-label="setting.label">
      <colgroup>
        <col class="agent-slider-step-column" />
        <col />
        <col class="agent-slider-effort-column" />
        <col class="agent-slider-speed-column" />
        <col class="agent-slider-remove-column" />
      </colgroup>
      <thead>
        <tr>
          <th scope="col">Step</th>
          <th scope="col">Model</th>
          <th scope="col">Effort</th>
          <th scope="col">Speed</th>
          <th scope="col"></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, index) in steps" :key="index">
          <th scope="row">{{ index + 1 }}</th>
          <td>
            <FrameSelect
              :label="`Step ${index + 1} model`"
              :model-value="row.model"
              :options="modelOptions(row.model)"
              :disabled="!canEdit('model') || !models.length"
              @update:model-value="(model) => change(index, {model})"
            />
          </td>
          <td>
            <FrameSelect
              :label="`Step ${index + 1} effort`"
              :model-value="row.effort ?? ''"
              :options="effortOptions(row.model)"
              :disabled="
                !canEdit('effort') || effortOptions(row.model).length < 2
              "
              @update:model-value="
                (effort) => change(index, {...row, effort: effort || undefined})
              "
            />
          </td>
          <td>
            <FrameSelect
              :label="`Step ${index + 1} speed`"
              :model-value="row.speed ?? 'keep'"
              :options="speedOptions(row.model)"
              :disabled="
                !canEdit('speed') || speedOptions(row.model).length < 2
              "
              @update:model-value="
                (speed) =>
                  change(index, {
                    ...row,
                    speed: speed === 'keep' ? undefined : speed,
                  })
              "
            />
          </td>
          <td>
            <FrameIconButton
              class="agent-slider-remove"
              icon="close"
              variant="icon"
              :size="24"
              :label="`Remove step ${index + 1}`"
              :disabled="disabled"
              @click="save(steps.filter((_, at) => at !== index))"
            />
          </td>
        </tr>
      </tbody>
    </table>
    <p v-else class="setting-description"
      >Add at least two steps to use the slider.</p
    >
    <FrameButton :disabled="disabled || !models.length" @click="add"
      >Add step</FrameButton
    >
  </div>
</template>

<style scoped lang="scss">
.agent-slider-table {
  width: 100%;
  overflow-x: auto;
}

.agent-slider-table table {
  width: 100%;
  min-width: 26rem;
  table-layout: fixed;
  margin-block-end: var(--frame-gap);
  border-collapse: collapse;
}

.agent-slider-table :is(th, td) {
  padding: var(--frame-spacing-small);
  border-bottom: 1px solid var(--frame-line);
  text-align: start;
}

.agent-slider-step-column {
  width: 3rem;
}

.agent-slider-effort-column {
  width: 27%;
}

.agent-slider-speed-column {
  width: 22%;
}

.agent-slider-remove-column {
  width: 2rem;
}

@media (hover: hover) {
  .agent-slider-table
    tr:not(:hover)
    :deep(.agent-slider-remove:not(:focus-visible)) {
    opacity: 0;
    pointer-events: none;
  }
}
</style>
