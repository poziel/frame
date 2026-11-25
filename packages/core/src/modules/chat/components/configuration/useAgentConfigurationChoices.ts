import {computed, ref, watch} from 'vue';
import type {AgentConfiguration} from '../../services/agents/agentConfiguration';
import type {ChatPermissionMode} from '../../types/chatPermissions';
import {
  agentConfigurationFields,
  agentProviderLabels,
  formatAgentEffort,
  type AgentConfigurationField,
  type AgentConfigurationProvider,
  type AgentConfigurationSurface,
  type AgentSelection,
} from '../../types/agentConfiguration';

interface AgentConfigurationChoicesState {

  readonly configuration: AgentConfiguration;

  readonly selection: AgentSelection;

  readonly surface: AgentConfigurationSurface;

  readonly confirmedPermissions?: readonly ChatPermissionMode[];

  readonly lockSession?: boolean;

  readonly resolvedModel?: string;
}

/** Supplies reactive, provider-approved choices for chat and settings. */
export function useAgentConfigurationChoices(
  state: AgentConfigurationChoicesState
) {
  const provider = computed(() =>
    state.configuration.provider(state.selection.provider)
  );
  const model = computed(() =>
    provider.value.models.find((item) => item.id === state.selection.model)
  );
  const expanded = ref(false);
  watch(
    () => state.selection.provider,
    () => {
      expanded.value = false;
    }
  );

  const hidden = computed(() =>
    state.surface === 'chat'
      ? state.configuration.hiddenChatModels(provider.value.id)
      : undefined
  );
  const allModels = computed(() =>
    provider.value.models
      .filter(({id}) => id === state.selection.model || !hidden.value?.has(id))
      .map(({id, label}) => ({
        value: id,
        label: agentModelLabel(id, label),
      }))
  );
  const recommended = computed(() => {
    if (hidden.value) return allModels.value;
    const subset = state.configuration.recommended(
      state.selection.provider,
      state.surface
    );
    return subset
      ? allModels.value.filter(
          (item) =>
            subset.includes(item.value) || item.value === state.selection.model
        )
      : allModels.value;
  });
  const modelChoices = computed(() => {
    const models = expanded.value ? allModels.value : recommended.value;
    return provider.value.modelRequired
      ? models
      : [
          {
            value: '',
            label: providerDefaultLabel(provider.value, state.resolvedModel),
          },
          ...models,
        ];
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
      state.surface === 'chat'
        ? (state.confirmedPermissions ?? [])
        : provider.value.permissions;
    return available
      .filter(({id}) =>
        provider.value.permissions.some((mode) => mode.id === id)
      )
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
    state.configuration.providerChoices.map((id) => {
      const reason = state.configuration.providerUnavailableReason(id);
      return {
        value: id,
        label: agentProviderLabels[id],
        detail: reason,
        disabled: !!reason,
      };
    })
  );

  function canSelect(field: AgentConfigurationField, value: string): boolean {
    const next = state.configuration.resolveSelection(
      state.selection,
      field,
      value
    );
    return (
      !!next &&
      (!state.lockSession ||
        !state.configuration.requiresNewSession(state.selection, next))
    );
  }

  const choices = {
    provider: providers,
    model: allModels,
    effort: efforts,
    speed: speeds,
    permission: modes,
  };
  function canChange(field: AgentConfigurationField): boolean {
    return choices[field].value.some(
      ({value}) =>
        value !== (state.selection[field] ?? '') && canSelect(field, value)
    );
  }

  const locked = computed(
    () =>
      state.lockSession === true &&
      !agentConfigurationFields.some(
        (field) =>
          state.configuration.visible(field, state.surface) && canChange(field)
      )
  );

  return {
    locked,
    canChange,
    canSelect,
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
  };
}

/** Avoids repeating the OpenCode brand in both the model and provider labels. */
export function agentModelLabel(id: string, label: string): string {
  return id.startsWith('opencode/') ? label.replace(/^OpenCode · /, '') : label;
}

/** Labels the unset model choice with the best confirmed connector information. */
export function providerDefaultLabel(
  provider: AgentConfigurationProvider,
  resolvedModel?: string
): string {
  const id = resolvedModel ?? provider.defaultModel;
  if (!id) return 'Provider default';
  return `Provider default (${agentModelLabel(
    id,
    provider.models.find((model) => model.id === id)?.label ?? id
  )})`;
}
