<script setup lang="ts">
import {computed, onMounted, onBeforeUnmount, ref} from 'vue';
import {FrameButton, FrameSelect} from '../../../index';
import AIChat from './AIChat.vue';
import AgentChatSelector from './configuration/AgentChatSelector.vue';
import type {AgentConfiguration} from '../services/agents/agentConfiguration';
import {
  agentConfigurationFields,
  agentProviderLabels,
} from '../types/agentConfiguration';

const props = withDefaults(
  defineProps<{
    /** Host-owned settings and conversation lifecycle. */
    configuration: AgentConfiguration;
    /** Whether the host has enabled file and folder attachments. */
    allowAttachments?: boolean;
  }>(),
  {allowAttachments: true}
);

const state = computed(() => props.configuration.state);
const section = ref<HTMLElement>();
const compact = ref(false);
const selectorOpen = ref(false);
const advanced = ref(false);
let observer: ResizeObserver | undefined;
onMounted(() => {
  if (!section.value || typeof ResizeObserver === 'undefined') return;
  observer = new ResizeObserver(([entry]) => {
    compact.value = entry.contentRect.width < 380;
  });
  observer.observe(section.value);
});
onBeforeUnmount(() => observer?.disconnect());
const active = computed(() => state.value.active);
const permissions = computed(() => active.value?.session.chat.permissions);
const proposedPermission = computed(() => {
  const proposal = state.value.proposal;
  if (!proposal || proposal.permission === active.value?.selection.permission)
    return;
  return props.configuration
    .provider(proposal.provider)
    .permissions.find(({id}) => id === proposal.permission)?.label;
});
const disabled = computed(
  () =>
    state.value.pending ||
    active.value?.session.chat.state.busy ||
    permissions.value?.state.pending
);
const showControls = computed(() =>
  agentConfigurationFields.some((field) =>
    props.configuration.visible(field, 'chat')
  )
);
const entries = computed(() =>
  state.value.conversations.map((entry, index) => ({
    value: entry.session.session.sessionId,
    label:
      agentProviderLabels[entry.selection.provider] + ' · Chat ' + (index + 1),
  }))
);
const plusActions = computed(() =>
  compact.value && showControls.value
    ? [{id: 'chat-agent-configuration', label: 'AI configuration'}]
    : []
);
async function confirmProviderChange() {
  const previous = active.value;
  await props.configuration.confirmNewChat();
  if (active.value !== previous) selectorOpen.value = true;
}
</script>

<template>
  <section
    ref="section"
    class="configured-agent-chat"
    aria-label="Configured AI chat"
  >
    <div v-if="active" class="configured-agent-chat-history">
      <FrameButton :disabled="state.pending" @click="configuration.createChat()"
        >New chat</FrameButton
      >
      <FrameSelect
        v-if="entries.length > 1 && active"
        label="Conversation"
        :model-value="active.session.session.sessionId"
        :options="entries"
        :disabled="state.pending"
        @update:model-value="configuration.selectChat($event)"
      />
    </div>
    <div v-if="state.proposal" role="status">
      <p
        >Start a new chat with {{ agentProviderLabels[state.proposal.provider]
        }}{{ proposedPermission ? ' using ' + proposedPermission : '' }}? This
        conversation will stay available.</p
      >
      <FrameButton :disabled="state.pending" @click="confirmProviderChange()"
        >Start new chat</FrameButton
      >
      <FrameButton
        :disabled="state.pending"
        @click="configuration.cancelNewChat()"
        >Keep this chat</FrameButton
      >
    </div>
    <p v-if="state.error || permissions?.state.error" role="alert">
      {{ state.error || permissions?.state.error }}
    </p>
    <p v-if="state.pending" role="status">Opening AI chat…</p>
    <AIChat
      v-if="active"
      :key="active.viewId"
      :chat="active.session.chat"
      :allow-attachments="allowAttachments"
      :attachment-actions="plusActions"
      :allow-rewind="false"
      :allow-fork="false"
      :show-permissions="false"
      @attachment-action="selectorOpen = true"
    >
      <template #composer-actions>
        <AgentChatSelector
          v-if="showControls"
          v-model:open="selectorOpen"
          v-model:advanced="advanced"
          :compact="compact"
          :configuration="configuration"
          :selection="active.selection"
          :confirmed-permissions="active.session.session.permissions?.modes"
          :disabled="disabled"
        />
        <span v-if="permissions?.state.pending" role="status"
          >Updating permissions…</span
        >
      </template>
    </AIChat>
    <FrameButton
      v-else
      :disabled="state.pending"
      @click="configuration.createChat()"
    >
      Start AI chat
    </FrameButton>
  </section>
</template>

<style scoped lang="scss">
.configured-agent-chat {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.configured-agent-chat-history {
  display: flex;
  align-items: center;
  gap: var(--frame-gap);
}
</style>
