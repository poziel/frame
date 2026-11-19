<script setup lang="ts">
import {computed} from 'vue';
import {FrameButton, FramePopover, FrameSelect} from '../../../index';
import AIChat from './AIChat.vue';
import AgentConfigurationFields from './configuration/AgentConfigurationFields.vue';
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
const active = computed(() => state.value.active);
const permissions = computed(() => active.value?.session.chat.permissions);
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
const summary = computed(() => {
  const selection = active.value?.selection;
  if (!selection) return 'AI configuration';
  const model = props.configuration
    .provider(selection.provider)
    .models.find((item) => item.id === selection.model);
  const permission = permissions.value?.modes.find(
    (item) => item.id === selection.permission
  )?.label;
  return [
    agentProviderLabels[selection.provider],
    model?.label,
    selection.effort,
    permission,
  ]
    .filter(Boolean)
    .join(' · ');
});
</script>

<template>
  <section class="configured-agent-chat" aria-label="Configured AI chat">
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
        >Start a new chat with
        {{ agentProviderLabels[state.proposal.provider] }}? This conversation
        will stay available.</p
      >
      <FrameButton
        :disabled="state.pending"
        @click="configuration.confirmNewChat()"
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
      :key="active.session.session.sessionId"
      :chat="active.session.chat"
      :allow-attachments="allowAttachments"
      :allow-rewind="false"
      :allow-fork="false"
      :show-permissions="false"
    >
      <template #composer-actions>
        <FramePopover
          v-if="showControls"
          :trigger-label="summary"
          aria-label="AI configuration"
          :content-props="{side: 'top', align: 'start'}"
        >
          <AgentConfigurationFields
            :configuration="configuration"
            :selection="active.selection"
            :confirmed-permissions="permissions?.modes"
            :disabled="disabled"
            surface="chat"
            @select="(field, value) => configuration.select(field, value)"
          />
        </FramePopover>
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
