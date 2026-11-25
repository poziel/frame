<script setup lang="ts">
import {
  computed,
  nextTick,
  reactive,
  ref,
  shallowRef,
  toRefs,
  watch,
} from 'vue';
import {SliderRoot, SliderThumb, SliderTrack} from 'reka-ui';
import {FrameButton, FrameIcon, FramePopover} from '../../../../index';
import AgentConfigurationFields from './AgentConfigurationFields.vue';
import AgentProviderIcon from './AgentProviderIcon.vue';
import {
  providerDefaultLabel,
  useAgentConfigurationChoices,
} from './useAgentConfigurationChoices';
import type {AgentConfiguration} from '../../services/agents/agentConfiguration';
import {
  agentProviderLabels,
  formatAgentEffort,
  type AgentConfigurationField,
  type AgentSelection,
} from '../../types/agentConfiguration';
import type {ChatPermissionMode} from '../../types/chatPermissions';

const props = defineProps<{
  /** Host configuration and active chat lifecycle. */
  configuration: AgentConfiguration;
  /** Effective settings for the active chat. */
  selection: AgentSelection;
  /** Modes confirmed by the current native session. */
  confirmedPermissions?: readonly ChatPermissionMode[];
  /** Effective model confirmed for a session opened with provider defaults. */
  resolvedModel?: string;
  /** Disables changes during an active turn or another session operation. */
  disabled?: boolean;
  /** Anchors the panel beside the plus button when its action is in that menu. */
  compact?: boolean;
  /** Edits the selection locally before a native session exists. */
  draft?: boolean;
  /** Prevents choices that would replace a native session with messages. */
  lockSession?: boolean;
}>();
const emit = defineEmits<{updateSelection: [selection: AgentSelection]}>();

const open = defineModel<boolean>('open', {default: false});
const advanced = defineModel<boolean>('advanced', {default: false});
const preview = ref(0);
const dragging = ref(false);
const pendingPreset = shallowRef<AgentSelection>();
const previewIndex = computed(() => Math.round(preview.value));
const provider = computed(() =>
  props.configuration.provider(props.selection.provider)
);
const model = computed(() =>
  provider.value.models.find((item) => item.id === props.selection.model)
);
const {locked, canSelect} = useAgentConfigurationChoices(
  reactive({...toRefs(props), surface: 'chat' as const})
);
const lockedMessage =
  'Settings are fixed for this conversation. Start a new chat to change them.';
const allPresets = computed(() => props.configuration.presets(props.selection));
const presets = computed(() =>
  allPresets.value.filter(
    (preset) =>
      !props.lockSession ||
      !props.configuration.requiresNewSession(
        props.selection,
        props.configuration.presetSelection(props.selection, preset)
      )
  )
);
const showSlider = computed(() => !advanced.value && presets.value.length > 1);
const atMax = computed(
  () => showSlider.value && preview.value >= presets.value.length - 1
);
const fraction = computed(
  () => preview.value / Math.max(1, presets.value.length - 1)
);
const showProvider = computed(
  () =>
    props.configuration.providers.length > 1 &&
    (props.configuration.visible('provider', 'chat') ||
      props.configuration.visible('provider', 'settings'))
);
const showModel = computed(
  () =>
    (provider.value.models.length > 1 ||
      (!provider.value.modelRequired &&
        (provider.value.models.length === 1 ||
          !!props.resolvedModel ||
          !!provider.value.defaultModel))) &&
    (props.configuration.visible('model', 'chat') ||
      props.configuration.visible('model', 'settings'))
);
const canChangeSpeed = computed(() =>
  props.configuration.visible('speed', 'chat')
);
const speed = computed(() =>
  model.value?.speeds?.find(({id}) => id === props.selection.speed)
);
const normal = computed(() =>
  model.value?.speeds?.find((item) => !item.accelerated)
);
const fast = computed(() =>
  model.value?.speeds?.find((item) => item.accelerated)
);
const selected = computed(() =>
  presets.value.findIndex((preset) => {
    const selected = props.configuration.presetSelection(
      props.selection,
      preset
    );
    return (
      selected.model === props.selection.model &&
      selected.effort === props.selection.effort &&
      selected.speed === props.selection.speed
    );
  })
);
const previewSelection = computed(() => {
  const preset = presets.value[previewIndex.value];
  return preset && props.configuration.presetSelection(props.selection, preset);
});
const summary = computed(
  () =>
    (dragging.value ? previewSelection.value : pendingPreset.value) ??
    props.selection
);
const summaryModel = computed(() =>
  provider.value.models.find(({id}) => id === summary.value.model)
);
const summaryModelLabel = computed(() => {
  const model = summaryModel.value;
  if (!model) return providerDefaultLabel(provider.value, props.resolvedModel);
  return model.id.startsWith('opencode/')
    ? model.label.replace(/^OpenCode · /, '')
    : model.label;
});
const summarySpeed = computed(() =>
  summaryModel.value?.speeds?.find(({id}) => id === summary.value.speed)
);
const summaryLabel = computed(
  () =>
    [
      showProvider.value
        ? agentProviderLabels[summary.value.provider]
        : undefined,
      showModel.value ? summaryModelLabel.value : undefined,
      summary.value.effort && formatAgentEffort(summary.value.effort),
    ]
      .filter(Boolean)
      .join(' · ') || 'AI configuration'
);
const previewText = computed(() => {
  const preset = presets.value[previewIndex.value];
  const selection = previewSelection.value;
  const model = provider.value.models.find(({id}) => id === selection?.model);
  return [
    preset?.label ?? model?.label,
    selection?.effort && formatAgentEffort(selection.effort),
    model?.speeds?.find(({id}) => id === selection?.speed)?.label,
  ]
    .filter(Boolean)
    .join(' · ');
});

watch(
  [selected, presets],
  () => {
    if (!pendingPreset.value) preview.value = Math.max(0, selected.value);
  },
  {immediate: true}
);
watch(open, (value) => {
  if (!value && !props.configuration.state.proposal) advanced.value = false;
  cancelDrag();
});
watch(
  () => props.configuration.state.proposal,
  (proposal) => {
    if (proposal) open.value = false;
  }
);

function toggleAdvanced() {
  advanced.value = !advanced.value;
  cancelDrag();
}

function selectField(field: AgentConfigurationField, value: string) {
  if (field === 'provider') advanced.value = true;
  if (props.draft) {
    const selection = props.configuration.resolveSelection(
      props.selection,
      field,
      value
    );
    if (selection) emit('updateSelection', selection);
    return;
  }
  if (canSelect(field, value)) return props.configuration.select(field, value);
}

async function applyPreset(index: number) {
  const preset = presets.value[index];
  if (!preset || props.disabled || pendingPreset.value) return;
  preview.value = index;
  pendingPreset.value = props.configuration.presetSelection(
    props.selection,
    preset
  );
  try {
    if (props.draft) emit('updateSelection', pendingPreset.value);
    else
      await props.configuration.selectPreset(allPresets.value.indexOf(preset));
    await nextTick();
  } finally {
    pendingPreset.value = undefined;
    preview.value = Math.max(0, selected.value);
  }
}

function startDrag(event: PointerEvent) {
  if (!props.disabled && event.isPrimary && event.button === 0)
    dragging.value = true;
}

function finishDrag() {
  if (!dragging.value) return;
  dragging.value = false;
  void applyPreset(previewIndex.value);
}

function cancelDrag() {
  dragging.value = false;
  if (!pendingPreset.value) preview.value = Math.max(0, selected.value);
}

function commitKeyboard(values: number[]) {
  if (!dragging.value) void applyPreset(Math.round(values[0]));
}
</script>

<template>
  <FramePopover
    :open="open && !locked"
    dismiss-on-focus-outside
    @update:open="open = $event && !locked"
    aria-label="AI configuration"
    class="agent-selector-popover"
    :content-props="{side: 'top', align: 'start'}"
  >
    <template #trigger>
      <button
        class="frame-general-button agent-selector-trigger"
        :class="{'agent-selector-hidden-trigger': compact}"
        :tabindex="compact ? -1 : undefined"
        :aria-hidden="compact || undefined"
        type="button"
        :aria-label="summaryLabel"
        :disabled="locked"
        :title="locked ? lockedMessage : undefined"
        :aria-description="locked ? lockedMessage : undefined"
      >
        <span
          v-if="canChangeSpeed && summarySpeed?.accelerated"
          class="agent-selector-lightning"
          aria-hidden="true"
          >⚡︎</span
        >
        <AgentProviderIcon v-if="showProvider" :provider="selection.provider" />
        <span v-if="showModel" class="agent-selector-model">{{
          summaryModelLabel
        }}</span>
        <span v-if="summary.effort" class="agent-selector-effort">{{
          formatAgentEffort(summary.effort)
        }}</span>
        <span v-if="!showProvider && !showModel && !summary.effort"
          >AI configuration</span
        >
        <FrameIcon :name="open ? 'chevron-up' : 'chevron-down'" :size="14" />
      </button>
    </template>
    <div
      class="agent-selector"
      :class="{
        'agent-selector-sliding': showSlider,
        'agent-selector-dragging': dragging,
        'agent-selector-at-max': atMax,
        'agent-selector-at-min': preview === 0,
      }"
      :style="{'--selector-progress': fraction}"
    >
      <AgentConfigurationFields
        v-if="!showSlider"
        :configuration="configuration"
        :selection="selection"
        :resolved-model="resolvedModel"
        :confirmed-permissions="confirmedPermissions"
        :disabled="disabled"
        :lock-session="lockSession"
        surface="chat"
        @select="selectField"
      />
      <div v-if="presets.length > 1" class="agent-selector-header">
        <div class="agent-selector-header-actions">
          <button
            class="frame-general-button agent-selector-toggle"
            type="button"
            :aria-expanded="advanced"
            @click="toggleAdvanced"
          >
            Advanced
            <FrameIcon
              :name="advanced ? 'chevron-up' : 'chevron-right'"
              :size="14"
            />
          </button>
          <FrameButton
            v-if="showSlider && canChangeSpeed && fast && normal"
            class="agent-selector-speed"
            aria-label="Fast speed"
            :aria-pressed="!!speed?.accelerated"
            :title="
              speed?.accelerated
                ? 'Use standard speed'
                : (fast.description ?? 'Use fast speed')
            "
            :disabled="disabled"
            @click="
              selectField('speed', speed?.accelerated ? normal.id : fast.id)
            "
            ><span class="agent-selector-lightning" aria-hidden="true"
              >⚡︎</span
            ></FrameButton
          >
        </div>
        <div
          v-if="showSlider"
          class="agent-selector-endpoints"
          aria-hidden="true"
        >
          <span>Faster</span>
          <span>Smarter</span>
        </div>
      </div>
      <div v-if="showSlider">
        <SliderRoot
          class="agent-selector-slider"
          :model-value="[preview]"
          :max="presets.length - 1"
          :step="dragging ? 0.01 : 1"
          thumb-alignment="contain"
          :disabled="disabled"
          @update:model-value="preview = $event?.[0] ?? 0"
          @value-commit="commitKeyboard"
          @pointerdown="startDrag"
          @pointerup="finishDrag"
          @pointercancel="cancelDrag"
        >
          <SliderTrack class="agent-selector-track">
            <span class="agent-selector-progress">
              <span
                v-if="preview > 0"
                class="agent-selector-sparkles"
                aria-hidden="true"
              >
                <span v-for="spark in 4" :key="spark" />
              </span>
            </span>
            <span class="agent-selector-stops" aria-hidden="true">
              <span
                v-for="(_, index) in presets"
                :key="index"
                :data-reached="index <= preview"
              />
            </span>
          </SliderTrack>
          <SliderThumb
            class="agent-selector-thumb"
            aria-label="Faster to smarter preset"
            :aria-valuetext="previewText"
            @keydown.enter.prevent="applyPreset(previewIndex)"
          />
        </SliderRoot>
      </div>
    </div>
  </FramePopover>
</template>

<style scoped lang="scss">
:global(.agent-selector-popover) {
  border-radius: var(--frame-panel-radius);
  scrollbar-width: thin;
  scrollbar-color: var(--frame-line) transparent;
}

:global(
  .agent-selector-popover:has(
    .agent-selector:not(.agent-selector-sliding) > .agent-selector-header
  )
) {
  padding-block-end: 0;
}

:global(.agent-selector-popover > .frame-general-button),
:global(.agent-selector-popover > :has(.frame-general-arrow)) {
  display: none;
}

.agent-selector-trigger,
.agent-selector-toggle {
  display: inline-flex;
  align-items: center;
  gap: var(--frame-gap);
  border-radius: var(--frame-control-radius);
}

.agent-selector-effort,
.agent-selector-endpoints {
  color: var(--frame-muted);
}

.agent-selector {
  width: 17rem;
  max-width: 100%;
  display: grid;
  gap: var(--frame-gap);
}

.agent-selector-toggle {
  border: 0;
  padding: var(--frame-spacing-small) var(--frame-control-padding-x);
  background: transparent;
  color: var(--frame-muted);
}

.agent-selector-toggle:hover {
  color: var(--frame-text);
}

.agent-selector-header {
  display: grid;
  border-top: 1px solid var(--frame-line);
  padding-block: var(--frame-spacing-normal);
}

.agent-selector-sliding .agent-selector-header {
  border-top: 0;
  padding-block: 0;
}

.agent-selector-trigger {
  justify-content: center;
  min-inline-size: min(13rem, 100%);
  padding-inline: var(--frame-content-padding);
}

.agent-selector-trigger:disabled {
  opacity: 0.55;
  cursor: default;
}

.agent-selector-trigger.agent-selector-hidden-trigger {
  inline-size: 1px;
  min-inline-size: 0;
  block-size: 24px;
  padding: 0;
  border: 0;
  overflow: hidden;
  opacity: 0;
  pointer-events: none;
}

.agent-selector-model {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.agent-selector-endpoints,
.agent-selector-header-actions {
  grid-area: 1 / 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 26px;
}

.agent-selector-endpoints {
  opacity: 0;
  pointer-events: none;
}

.agent-selector:has(.agent-selector-slider:hover) .agent-selector-endpoints,
.agent-selector:has(.agent-selector-slider :focus-visible)
  .agent-selector-endpoints,
.agent-selector-dragging .agent-selector-endpoints {
  opacity: 1;
}

.agent-selector:has(.agent-selector-slider:hover)
  .agent-selector-header-actions,
.agent-selector:has(.agent-selector-slider :focus-visible)
  .agent-selector-header-actions,
.agent-selector-dragging .agent-selector-header-actions {
  opacity: 0;
  pointer-events: none;
}

.agent-selector:has(.agent-selector-header-actions :focus-visible)
  .agent-selector-header-actions {
  opacity: 1;
  pointer-events: auto;
}

.agent-selector:has(.agent-selector-header-actions :focus-visible)
  .agent-selector-endpoints {
  opacity: 0;
}

.agent-selector-header-actions :deep(.agent-selector-speed) {
  /* Resting border of the compact action. @token --frame-button-frame-button-border */
  --frame-button-frame-button-border: 0;
  /* Hover background of an enabled compact action. @token --frame-button-frame-button-ghost-hover-not-disabled-background */
  --frame-button-frame-button-ghost-hover-not-disabled-background: transparent;
  padding-block: 0;
  color: var(--frame-muted);
}

.agent-selector-header-actions
  :deep(.agent-selector-speed:not(:disabled):hover) {
  color: var(--frame-text);
}

.agent-selector-header-actions
  :deep(.agent-selector-speed[aria-pressed='true']) {
  color: var(--frame-accent);
}

.agent-selector-slider {
  --selector-thumb-size: 26px;
  position: relative;
  display: flex;
  align-items: center;
  min-height: 34px;
  touch-action: none;
  user-select: none;
}

.agent-selector-track {
  position: relative;
  flex: 1;
  height: 22px;
  overflow: hidden;
  border-radius: var(--frame-panel-radius);
  background: var(--frame-line);
}

.agent-selector-progress {
  position: absolute;
  inset-inline-start: 0;
  width: calc(
    var(--selector-thumb-size) / 2 + (100% - var(--selector-thumb-size)) *
      var(--selector-progress)
  );
  height: 100%;
  overflow: hidden;
  border-radius: inherit;
  background: linear-gradient(
    90deg,
    color-mix(in srgb, var(--frame-accent), var(--frame-canvas) 15%),
    var(--frame-accent)
  );
}

.agent-selector-at-min .agent-selector-track {
  background: linear-gradient(
    to right,
    transparent calc(var(--selector-thumb-size) / 2),
    var(--frame-line) 0
  );
}

.agent-selector-at-min:dir(rtl) .agent-selector-track {
  background: linear-gradient(
    to left,
    transparent calc(var(--selector-thumb-size) / 2),
    var(--frame-line) 0
  );
}

.agent-selector-at-min .agent-selector-progress {
  width: 0;
}

.agent-selector-at-max .agent-selector-progress {
  width: 100%;
  background: linear-gradient(
    var(--selector-gradient-direction, to right),
    var(--frame-accent),
    oklch(from var(--frame-accent) calc(l + 0.13) c calc(h + 48))
  );
}

.agent-selector-at-max:dir(rtl) .agent-selector-progress {
  --selector-gradient-direction: to left;
}

.agent-selector-sparkles {
  display: none;
}

.agent-selector-stops {
  position: absolute;
  inset-block: 0;
  inset-inline: calc(var(--selector-thumb-size) / 2);
  display: flex;
  align-items: center;
  justify-content: space-between;
  pointer-events: none;
}

.agent-selector-stops > span {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--frame-muted);
}

.agent-selector-stops > span[data-reached='true'] {
  visibility: hidden;
}

.agent-selector-thumb {
  display: block;
  box-sizing: border-box;
  width: var(--selector-thumb-size);
  height: var(--selector-thumb-size);
  border: 1px solid var(--frame-control-border);
  border-radius: 50%;
  background: var(--frame-control-text);
  box-shadow: 0 2px 5px color-mix(in srgb, var(--frame-canvas), transparent 35%);
  cursor: grab;
}

.agent-selector-dragging .agent-selector-thumb {
  cursor: grabbing;
}

.agent-selector-thumb:focus-visible {
  outline: 2px solid var(--frame-accent);
  outline-offset: 2px;
}

.agent-selector-lightning {
  display: inline-block;
  line-height: 1;
}

@media (prefers-reduced-motion: no-preference) {
  .agent-selector-sparkles,
  .agent-selector-sparkles > span {
    position: absolute;
    inset: 0;
    display: block;
    pointer-events: none;
  }

  .agent-selector-sparkles > span {
    animation: agent-selector-sparkle 1.8s linear infinite;
  }

  .agent-selector-sparkles > span::before {
    position: absolute;
    inset-block-start: 29%;
    left: 0;
    width: 3px;
    height: 3px;
    border-radius: 50%;
    background: var(--frame-accent-foreground);
    content: '';
  }

  .agent-selector-sparkles > span:nth-child(even) {
    animation-duration: 2.6s;
  }

  .agent-selector-sparkles > span:nth-child(even)::before {
    inset-block-start: 66%;
    width: 2px;
    height: 2px;
  }

  .agent-selector-sparkles > span:nth-child(2) {
    animation-delay: -0.7s;
  }

  .agent-selector-sparkles > span:nth-child(3) {
    animation-delay: -0.9s;
  }

  .agent-selector-sparkles > span:nth-child(3)::before {
    width: 5px;
    height: 5px;
    clip-path: polygon(
      50% 0,
      62% 38%,
      100% 50%,
      62% 62%,
      50% 100%,
      38% 62%,
      0 50%,
      38% 38%
    );
  }

  .agent-selector-sparkles > span:nth-child(4) {
    animation-delay: -2s;
  }

  .agent-selector-header-actions,
  .agent-selector-endpoints {
    transition: opacity var(--frame-duration) var(--frame-ease);
  }

  .agent-selector:not(.agent-selector-dragging) .agent-selector-progress,
  .agent-selector:not(.agent-selector-dragging)
    :deep(span:has(> .agent-selector-thumb)) {
    transition:
      width var(--frame-duration) var(--frame-ease),
      right var(--frame-duration) var(--frame-ease),
      left var(--frame-duration) var(--frame-ease);
  }
}

@keyframes agent-selector-sparkle {
  0% {
    transform: translateX(100%);
    opacity: 0;
  }

  30%,
  65% {
    opacity: 0.55;
  }

  100% {
    transform: translateX(0);
    opacity: 0;
  }
}
</style>
