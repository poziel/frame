<script setup lang="ts">
import {
  computed,
  nextTick,
  onMounted,
  onBeforeUnmount,
  ref,
  shallowRef,
  watch,
} from 'vue';
import {FrameButton, FrameIconButton} from '../../../index';
import AIChat from './AIChat.vue';
import AIPrompt from './AIPrompt.vue';
import AgentChatSelector from './configuration/AgentChatSelector.vue';
import {useAgentConfigurationChoices} from './configuration/useAgentConfigurationChoices';
import type {AgentConfiguration} from '../services/agents/agentConfiguration';
import {
  agentProviderLabels,
  type AgentSelection,
} from '../types/agentConfiguration';
import type {ChatAttachment, ChatMessage} from '../types/chatTypes';

const props = withDefaults(
  defineProps<{
    /** Host-owned settings and conversation lifecycle. */
    configuration: AgentConfiguration;
    /** Whether the host has enabled file and folder attachments. */
    allowAttachments?: boolean;
    /** Shows the ephemeral mode control when the host allows opening ephemeral chats. */
    allowEphemeral?: boolean;
    /** Enables editing a prompt in a forked chat when the provider supports it. */
    allowMessageEdit?: boolean;
    /** Enables creating another conversation from a reply. */
    allowConversationFork?: boolean;
    /** Enables generating alternative replies on separate native continuations. */
    allowRegeneration?: boolean;
    /** One greeting or a list to sample once when this chat view mounts. */
    welcomeMessages?: string | readonly string[];
    /** Explains when this host ends its ephemeral session. */
    ephemeralDescription?: string;
  }>(),
  {
    allowAttachments: true,
    allowEphemeral: true,
    allowMessageEdit: true,
    allowConversationFork: true,
    allowRegeneration: true,
  }
);

const state = computed(() => props.configuration.state);
const section = ref<HTMLElement>();
const compact = ref(false);
const selectorOpen = ref(false);
const advanced = ref(false);
const draft = ref('');
const attachments = ref<ChatAttachment[]>([]);
const firstSelection = shallowRef<AgentSelection>();
const historyOpen = ref(false);
const ephemeralDraft = ref(false);
watch(
  () => props.allowEphemeral,
  (allowed) => {
    if (!allowed) ephemeralDraft.value = false;
  }
);
const openingTurn = shallowRef<AbortController>();
const welcomePrompt = ref<{focus: () => void; element?: HTMLFormElement}>();
const chatView = ref<{
  focus: () => void;
  openConversation: () => Promise<void>;
  composerElement: () => HTMLFormElement | undefined;
}>();
const greetingSample = Math.random();
const welcome = computed(() => !state.value.active);
const greeting = computed(() => {
  const messages =
    typeof props.welcomeMessages === 'string'
      ? [props.welcomeMessages]
      : (props.welcomeMessages ?? []);
  const choices = messages.map((message) => message.trim()).filter(Boolean);
  return (
    choices[Math.floor(greetingSample * choices.length)] ??
    'What should we work on today?'
  );
});
const welcomeSelection = computed(() => {
  const selection = firstSelection.value;
  return props.configuration.showChatSelector &&
    selection &&
    !props.configuration.providerUnavailableReason(selection.provider)
    ? selection
    : props.configuration.defaults();
});
let observer: ResizeObserver | undefined;
onMounted(() => {
  if (!section.value || typeof ResizeObserver === 'undefined') return;
  observer = new ResizeObserver(([entry]) => {
    compact.value = entry.contentRect.width < 380;
  });
  observer.observe(section.value);
});
onBeforeUnmount(() => {
  observer?.disconnect();
  openingTurn.value?.abort();
  cancelEdit();
});
const active = computed(() => state.value.active);
const editing = shallowRef<{
  message: ChatMessage;
  source: NonNullable<typeof active.value>;
  draft: string;
  attachments: ChatAttachment[];
}>();
watch(active, cancelEdit, {flush: 'sync'});
const historyLocked = computed(
  () => !!active.value?.session.chat.state.messages.length
);
const supportsEphemeral = computed(
  () =>
    props.configuration.hasAvailableProvider &&
    props.configuration.provider(welcomeSelection.value.provider)
      .ephemeralSessions === true
);
watch(
  supportsEphemeral,
  (supported) => {
    if (!supported) ephemeralDraft.value = false;
  },
  {flush: 'sync'}
);
const ephemeral = computed(() =>
  active.value
    ? active.value.session.session.ephemeral === true
    : ephemeralDraft.value
);
const ephemeralTooltip = computed(() =>
  active.value
    ? ephemeral.value
      ? 'This chat is ephemeral. Start a new chat to change history mode.'
      : 'Start a new chat to use ephemeral mode.'
    : ephemeral.value
      ? 'Turn off ephemeral chat'
      : supportsEphemeral.value
        ? 'Start an ephemeral chat'
        : 'Ephemeral chats are unavailable with this provider.'
);
const replyVersions = computed(() =>
  Object.fromEntries(
    (active.value?.session.chat.state.messages ?? []).map(({id}) => [
      id,
      props.configuration.replyVersion(id),
    ])
  )
);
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
const showControls = computed(() => props.configuration.showChatSelector);
watch(showControls, (show) => {
  if (!show) selectorOpen.value = false;
});
const {locked: selectorLocked} = useAgentConfigurationChoices({
  get configuration() {
    return props.configuration;
  },
  get selection() {
    return active.value?.selection ?? welcomeSelection.value;
  },
  get confirmedPermissions() {
    return active.value?.session.session.permissions?.modes;
  },
  get lockSession() {
    return historyLocked.value;
  },
  surface: 'chat',
});
const plusActions = computed(() =>
  compact.value && showControls.value
    ? [
        {
          id: 'chat-agent-configuration',
          label: selectorLocked.value
            ? 'AI configuration · Start a new chat to change'
            : 'AI configuration',
          disabled: selectorLocked.value,
        },
      ]
    : []
);
async function confirmProviderChange() {
  const previous = active.value;
  await props.configuration.confirmNewChat();
  if (showControls.value && active.value !== previous)
    selectorOpen.value = true;
}

async function beginChat() {
  props.configuration.history.clearSelection();
  props.configuration.cancelNewChat();
  selectorOpen.value = false;
  advanced.value = false;
  ephemeralDraft.value = false;
  await chatView.value?.openConversation();
  welcomePrompt.value?.focus();
}

async function beginEdit(message: ChatMessage) {
  const source = active.value;
  if (
    !source ||
    disabled.value ||
    !props.configuration.canBranch(message, 'edit')
  )
    return;
  cancelEdit();
  const chat = source.session.chat;
  editing.value = {
    message,
    source,
    draft: chat.state.draft,
    attachments: chat.state.attachments.slice(),
  };
  chat.state.draft = message.parts
    .filter((part) => part.type === 'message')
    .map(({text}) => text)
    .join('\n\n');
  chat.state.attachments = message.attachments.slice();
  await nextTick();
  chatView.value?.focus();
}

function cancelEdit() {
  const edit = editing.value;
  if (!edit) return;
  editing.value = undefined;
  edit.source.session.chat.state.draft = edit.draft;
  edit.source.session.chat.state.attachments = edit.attachments;
}

async function submitEdit(
  draft: {
  text: string;
  attachments: ChatAttachment[];
}
) {
  const edit = editing.value;
  if (!edit || edit.source !== active.value) return;
  await props.configuration.editMessage(edit.message, draft);
  chatView.value?.focus();
}

async function forkMessage(message: ChatMessage) {
  if (await props.configuration.forkMessage(message, 'fork'))
    await chatView.value?.openConversation();
}

async function sendNewChat(
  message: {
  text: string;
  attachments: ChatAttachment[];
}
) {
  if (openingTurn.value) return;
  const from = welcomePrompt.value?.element?.getBoundingClientRect();
  const configuration = props.configuration;
  const opening = new AbortController();
  openingTurn.value = opening;
  try {
    if (
      !(await configuration.createChat(
        welcomeSelection.value,
        opening.signal,
        ephemeralDraft.value
      ))
    )
      return;
  } finally {
    openingTurn.value = undefined;
  }
  const chat = configuration.state.active?.session.chat;
  if (!chat) return;
  chat.state.draft = message.text;
  chat.state.attachments = message.attachments;
  draft.value = '';
  attachments.value = [];
  firstSelection.value = undefined;
  selectorOpen.value = false;
  await nextTick();
  const composer = chatView.value?.composerElement();
  if (
    from &&
    composer &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    const to = composer.getBoundingClientRect();
    if (to.width > 0) {
      composer.animate(
        [
          {
            transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scaleX(${from.width / to.width})`,
            transformOrigin: 'top left',
          },
          {transform: 'none', transformOrigin: 'top left'},
        ],
        {duration: 320, easing: 'cubic-bezier(.2,.75,.25,1)'}
      );
    }
  }
  chatView.value?.focus();
  void chat.send();
}
</script>

<template>
  <section
    ref="section"
    class="configured-agent-chat"
    aria-label="Configured AI chat"
  >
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
    <AIChat
      ref="chatView"
      v-model:history-open="historyOpen"
      :show-empty-content="welcome"
      :allow-history-pinning="configuration.allowHistoryPinning"
      :history="configuration.history"
      :show-history-prompt="false"
      :allow-attachments="allowAttachments"
      :attachment-actions="plusActions"
      :allow-rewind="false"
      :editing-message="editing?.message"
      :edit-pending="!!editing && state.pending"
      :allow-fork="false"
      :show-permissions="false"
      @attachment-action="selectorOpen = true"
      @submit-edit="submitEdit"
      @cancel-edit="
        cancelEdit();
        chatView?.focus();
      "
    >
      <template #toolbar-actions>
        <FrameIconButton
          v-if="allowEphemeral"
          :icon="ephemeral ? 'eye-closed' : 'eye'"
          label="Ephemeral chat"
          :tooltip="ephemeralTooltip"
          :aria-pressed="ephemeral"
          :disabled="state.pending || !!active || !supportsEphemeral"
          :variant="ephemeral ? 'ghost' : 'icon'"
          @click="ephemeralDraft = !ephemeralDraft"
        />
      </template>
      <template #message-actions="{message}">
        <FrameIconButton
          v-if="allowMessageEdit && configuration.canBranch(message, 'edit')"
          label="Edit message"
          icon="edit"
          :disabled="disabled"
          @click="beginEdit(message)"
        />
        <FrameIconButton
          v-if="
            allowConversationFork && configuration.canBranch(message, 'fork')
          "
          label="Fork conversation here"
          icon="repo-forked"
          :disabled="disabled"
          @click="forkMessage(message)"
        />
        <FrameIconButton
          v-if="allowRegeneration && configuration.canBranch(message, 'retry')"
          label="Regenerate response"
          icon="refresh"
          :disabled="disabled"
          @click="configuration.retryMessage(message)"
        />
      </template>
      <template #message-status="{message}">
        <div
          v-if="replyVersions[message.id]"
          class="configured-chat-versions"
          :aria-label="
            message.role === 'user' ? 'Message versions' : 'Response versions'
          "
        >
          <FrameIconButton
            :label="
              message.role === 'user'
                ? 'Previous message version'
                : 'Previous response version'
            "
            icon="chevron-left"
            variant="icon"
            :size="22"
            :disabled="disabled || replyVersions[message.id]!.index === 0"
            @click="
              configuration.selectReplyVersion(
                message.id,
                replyVersions[message.id]!.index - 1
              )
            "
          />
          <span
            >{{ replyVersions[message.id]!.index + 1 }} /
            {{ replyVersions[message.id]!.count }}</span
          >
          <FrameIconButton
            :label="
              message.role === 'user'
                ? 'Next message version'
                : 'Next response version'
            "
            icon="chevron-right"
            variant="icon"
            :size="22"
            :disabled="
              disabled ||
              replyVersions[message.id]!.index + 1 ===
                replyVersions[message.id]!.count
            "
            @click="
              configuration.selectReplyVersion(
                message.id,
                replyVersions[message.id]!.index + 1
              )
            "
          />
        </div>
      </template>
      <template #no-conversation>
        <Transition name="chat-welcome">
          <div
            v-if="welcome"
            class="configured-chat-welcome"
            :class="{'is-ephemeral': ephemeralDraft}"
          >
            <div class="configured-chat-welcome-content">
              <div class="configured-chat-welcome-heading">
                <div
                  class="configured-chat-welcome-mode"
                  :class="{'is-visible': !ephemeralDraft}"
                  :aria-hidden="ephemeralDraft"
                  ><h1>{{ greeting }}</h1></div
                >
                <div
                  class="configured-chat-welcome-mode"
                  :class="{'is-visible': ephemeralDraft}"
                  :aria-hidden="!ephemeralDraft"
                >
                  <h1>Ephemeral</h1>
                </div>
              </div>
              <AIPrompt
                ref="welcomePrompt"
                v-model="draft"
                v-model:attachments="attachments"
                :disabled="state.pending || !configuration.hasAvailableProvider"
                :opening="state.pending"
                :busy="!!openingTurn"
                :allow-attachments="allowAttachments"
                :attachment-actions="plusActions"
                @attachment-action="selectorOpen = true"
                @submit="sendNewChat"
                @stop="openingTurn?.abort()"
              >
                <template #actions>
                  <AgentChatSelector
                    v-if="showControls && configuration.hasAvailableProvider"
                    v-model:open="selectorOpen"
                    v-model:advanced="advanced"
                    :compact="compact"
                    :configuration="configuration"
                    :selection="welcomeSelection"
                    :confirmed-permissions="
                      configuration.provider(welcomeSelection.provider)
                        .permissions
                    "
                    :disabled="state.pending"
                    draft
                    @update-selection="firstSelection = $event"
                  />
                </template>
              </AIPrompt>
              <p
                v-if="!configuration.hasAvailableProvider"
                class="configured-chat-provider-empty"
              >
                Enable a provider in Settings to start a chat.
              </p>
              <p
                class="configured-chat-ephemeral-description"
                :class="{'is-visible': ephemeralDraft}"
                :aria-hidden="!ephemeralDraft"
                >{{
                  ephemeralDescription ??
                  'This chat stays out of app and provider conversation history. You can return to it until this session ends.'
                }}</p
              >
            </div>
          </div>
        </Transition>
      </template>
      <template #new-chat-action>
        <FrameIconButton
          label="New chat"
          variant="icon"
          :disabled="state.pending"
          @click="beginChat"
        >
          <span class="frame-icon-button-icon" aria-hidden="true">
            <svg
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path
                d="M7 3H4a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V9"
              />
              <path
                d="m10.5 3.5 2 2L8 10l-2.5.5L6 8l4.5-4.5 1-1a1.4 1.4 0 0 1 2 2l-1 1"
              />
            </svg>
          </span>
        </FrameIconButton>
      </template>
      <template #composer-actions>
        <AgentChatSelector
          v-if="active && showControls"
          v-model:open="selectorOpen"
          v-model:advanced="advanced"
          :compact="compact"
          :configuration="configuration"
          :selection="active.selection"
          :resolved-model="active.resolvedModel"
          :lock-session="historyLocked"
          :confirmed-permissions="active.session.session.permissions?.modes"
          :disabled="disabled"
        />
        <span v-if="permissions?.state.pending" role="status"
          >Updating permissions…</span
        >
      </template>
    </AIChat>
  </section>
</template>

<style scoped lang="scss">
.configured-chat-versions {
  display: inline-flex;
  align-items: center;
  white-space: nowrap;
  color: var(--frame-muted);
}

@media (hover: hover) {
  :global(
    .frame-chat-message:not(:hover, :focus-within) .configured-chat-versions
  ) {
    opacity: 0;
    pointer-events: none;
  }
}

.configured-agent-chat {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.configured-chat-welcome {
  position: relative;
  isolation: isolate;
  display: grid;
  flex: 1;
  min-height: 0;
  grid-template-rows: minmax(min-content, 1fr);
  justify-items: center;
  padding: var(--frame-gap);
  padding-block-start: calc(var(--frame-gap) + min(3vh, 1.5rem));
  overflow: auto;
}

.configured-chat-welcome::before,
.configured-chat-welcome::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  background: radial-gradient(
    ellipse at 50% 58%,
    var(--_frame-chat-welcome-glow),
    transparent 65%
  );
  transition: opacity var(--frame-duration) var(--frame-ease);
}

.configured-chat-welcome::before {
  --_frame-chat-welcome-glow: color-mix(
    in srgb,
    var(--frame-accent) 15%,
    transparent
  );
}

.configured-chat-welcome::after {
  opacity: 0;
  --_frame-chat-welcome-glow: color-mix(in srgb, gray 20%, transparent);

  @supports (color: oklch(from white l 0 h / 0.15)) {
    /* An achromatic tint based on the active theme's foreground. @token --frame-text @context */
    --_frame-chat-welcome-glow: oklch(from var(--frame-text) l 0 h / 0.15);
  }
}

.configured-chat-welcome.is-ephemeral::before {
  opacity: 0;
}

.configured-chat-welcome.is-ephemeral::after {
  opacity: 1;
}

.configured-chat-welcome-content {
  display: grid;
  grid-template-rows: minmax(min-content, 1fr) auto minmax(min-content, 1fr);
  width: min(100%, 42rem);
  min-width: 0;
}

.configured-chat-welcome-heading {
  display: grid;
  align-self: end;
  margin-block-end: calc(var(--frame-gap) * 3);
  text-align: center;
}

/* Both headings share a row so wrapping never shifts the composer on toggle. */
.configured-chat-welcome-mode {
  grid-area: 1 / 1;
  min-width: 0;
}

.configured-chat-welcome-mode,
.configured-chat-ephemeral-description {
  opacity: 0;
  visibility: hidden;
  transition:
    opacity var(--frame-duration) var(--frame-ease),
    visibility 0s var(--frame-duration);
}

.configured-chat-welcome-mode.is-visible,
.configured-chat-ephemeral-description.is-visible {
  opacity: 1;
  visibility: visible;
  transition-delay: 0s;
}

.configured-chat-welcome-content h1 {
  margin: 0;
  font-size: clamp(1.4rem, 4vw, 2.25rem);
  font-weight: 500;
  text-align: center;
  text-wrap: balance;
}

.configured-chat-ephemeral-description,
.configured-chat-provider-empty {
  grid-area: 3 / 1;
  align-self: start;
  margin: calc(var(--frame-gap) * 2) 0 0;
  /* Secondary foreground describing the ephemeral session. @token --frame-muted @context */
  color: var(--frame-muted);
  text-align: center;
  overflow-wrap: anywhere;
}

.chat-welcome-leave-active {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  transition: opacity 320ms ease;
}

.chat-welcome-leave-active :deep(.frame-chat-composer) {
  visibility: hidden;
}

.chat-welcome-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .configured-chat-welcome::before,
  .configured-chat-welcome::after,
  .configured-chat-welcome-mode,
  .configured-chat-ephemeral-description,
  .chat-welcome-leave-active {
    transition: none;
  }
}
</style>
