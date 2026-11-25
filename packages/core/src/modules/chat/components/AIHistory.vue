<script setup lang="ts">
import '../styles/index.scss';
import {computed, nextTick, ref, useId} from 'vue';
import {
  FrameAlertDialog,
  FrameButton,
  FrameContextMenu,
  FrameDialog,
  FrameIconButton,
  FrameTextField,
  type FrameMenuItem,
} from '../../../index';
import AIPrompt from './AIPrompt.vue';
import type {ChatAttachment} from '../types/chatTypes';
import type {
  AIChatHistoryController,
  AIChatConversation,
} from '../controllers/aiChatHistory';

// Codicon's pinned silhouette, with a cutout for the unpinned state.
const pinShape =
  'M10.059 2.445a1.5 1.5 0 0 0-2.386.353l-2.02 3.79l-2.811.938a.5.5 0 0 0-.196.828L4.793 10.5l-2.647 2.646L2 14l.854-.146L5.5 11.207l2.146 2.147a.5.5 0 0 0 .828-.196l.937-2.811l3.779-2.023a1.5 1.5 0 0 0 .354-2.38z';
const pinCutout =
  'M8.555 3.269a.5.5 0 0 1 .796-.118l3.485 3.498a.5.5 0 0 1-.118.794L8.764 9.559a.5.5 0 0 0-.238.283l-.744 2.232L3.926 8.22l2.232-.745a.5.5 0 0 0 .283-.239z';

const props = withDefaults(
  defineProps<{
    /** Caller-owned conversation store. Unmounting this list does not dispose it. */
    history: AIChatHistoryController;
    /** Includes the shared prompt for creating and sending a new conversation. */
    showPrompt?: boolean;
    /** Enables pinned grouping and pin actions. */
    allowPinning?: boolean;
    /** Prompt shown when the input is empty. */
    placeholder?: string;
    /** Adds row menu entries; selected host actions are emitted through action. */
    contextActions?: (
      conversation: AIChatConversation
    ) => readonly FrameMenuItem[];
    /** Additional host actions offered by the attachment menu. */
    attachmentActions?: readonly FrameMenuItem[];
    /** Shows the speech action; the host handles the emitted speech request. */
    speechEnabled?: boolean;
  }>(),
  {showPrompt: true, allowPinning: true, placeholder: 'Start a conversation…'}
);
const emit = defineEmits<{
  /** Requests activation of the selected registered item ID. */
  select: [id: string];
  /** Reports the newly created conversation. */
  create: [conversation: AIChatConversation];
  /** Reports a selected application history-menu action and its conversation. */
  action: [item: FrameMenuItem, conversation: AIChatConversation];
  /** Reports selection of an application attachment-menu action. */
  attachmentAction: [item: FrameMenuItem];
  /** Requests host-managed speech input. */
  speech: [];
}>();
const draft = ref(''),
  attachments = ref<ChatAttachment[]>([]),
  showArchived = ref(false);
const prompt = ref<{focus: () => void}>();
defineExpose({
  /** Focuses the active input or terminal surface without creating or disposing its owning controller. */
  focus: () => prompt.value?.focus(),
});
const renameOpen = ref(false),
  renameTitle = ref(''),
  renameId = ref<string>();
const renameInput = ref<{focus: () => void}>();
const renameForm = useId();
const deleteOpen = ref(false);
const pendingDelete = ref<{id: string; title: string}>();
const historyList = ref<HTMLElement>();
let anchor: HTMLElement | undefined;
const rows = computed(() =>
  showArchived.value
    ? props.history.archived.value
    : props.history.visible.value
);
const groups = computed(() => {
  if (showArchived.value) return [{label: 'Archived', entries: rows.value}];
  const recent = rows.value
    .filter((row) => !row.ephemeral && (!props.allowPinning || !row.pinned))
    .sort((a, b) => b.createdAt - a.createdAt);
  const pinned = props.allowPinning
    ? rows.value.filter((row) => row.pinned && !row.ephemeral)
    : [];
  return [
    {label: 'Pinned', entries: pinned},
    {label: 'Recent', entries: recent},
    {label: 'Ephemeral', entries: rows.value.filter((row) => row.ephemeral)},
  ];
});
function title(item: AIChatConversation) {
  if (item.title !== 'New conversation') return item.title;
  const first = item.chat.state.messages.find(
    (message) => message.role === 'user'
  );
  const text = first?.parts.find((part) => part.type === 'message')?.text;
  return text?.trim().replace(/\s+/g, ' ').slice(0, 80) || item.title;
}
function items(item: AIChatConversation): readonly FrameMenuItem[] {
  return [
    {id: 'ai-history.rename', label: 'Rename'},
    ...(props.allowPinning && !item.ephemeral
      ? [{id: 'ai-history.pin', label: item.pinned ? 'Unpin' : 'Pin'}]
      : []),
    ...(item.ephemeral
      ? []
      : [
          {
            id: 'ai-history.archive',
            label: item.archived ? 'Restore' : 'Archive',
          },
        ]),
    ...(props.contextActions?.(item) ?? []),
    {id: 'ai-history.separator', type: 'separator'},
    {id: 'ai-history.delete', label: 'Delete', destructive: true},
  ];
}
async function action(item: FrameMenuItem, conversation: AIChatConversation) {
  if (item.id === 'ai-history.rename') {
    renameId.value = conversation.id;
    renameTitle.value = title(conversation);
    renameOpen.value = true;
    await nextTick();
    renameInput.value?.focus();
  } else if (item.id === 'ai-history.pin')
    props.history.pin(conversation.id, !conversation.pinned);
  else if (item.id === 'ai-history.archive')
    props.history.archive(conversation.id, !conversation.archived);
  else if (item.id === 'ai-history.delete') {
    pendingDelete.value = {id: conversation.id, title: title(conversation)};
    deleteOpen.value = true;
  } else emit('action', item, conversation);
}
function confirmDelete() {
  if (pendingDelete.value) props.history.remove(pendingDelete.value.id);
}
function rename() {
  if (renameId.value && props.history.rename(renameId.value, renameTitle.value))
    renameOpen.value = false;
}
function select(id: string) {
  if (props.history.select(id)) emit('select', id);
}
function send(value: {text: string; attachments: ChatAttachment[]}) {
  const conversation = props.history.create(
    value.text.trim().slice(0, 80) ||
      value.attachments[0]?.name ||
      'New conversation'
  );
  conversation.chat.state.draft = value.text;
  conversation.chat.state.attachments = value.attachments;
  draft.value = '';
  attachments.value = [];
  showArchived.value = false;
  emit('create', conversation);
  void conversation.chat.send();
}
defineSlots<{
  /** Host actions such as creating a backend conversation. */ actions?(): unknown;
  /** Additional actions beside the archive toggle. */ toolbar?(): unknown;
  /** Additional actions in the new-conversation composer. */ 'composer-actions'?(): unknown;
}>();
</script>
<template>
  <section class="frame-ai-history" aria-label="AI history">
    <div class="frame-ai-history-toolbar">
      <FrameIconButton
        :icon="showArchived ? 'history' : 'archive'"
        :label="
          showArchived ? 'Back to conversations' : 'View archived conversations'
        "
        :aria-pressed="showArchived"
        :disabled="!showArchived && !history.archived.value.length"
        variant="icon"
        @click="showArchived = !showArchived"
      />
      <slot name="toolbar" />
    </div>
    <nav
      ref="historyList"
      class="frame-chat-history"
      aria-label="Conversation history"
      tabindex="-1"
    >
      <slot name="actions" />
      <div v-if="!rows.length" class="frame-chat-history-empty-state">
        <p class="frame-chat-history-empty">{{
          showArchived
            ? 'No archived conversations.'
            : showPrompt
              ? 'No conversations yet. Send a message to start one.'
              : 'No conversations yet.'
        }}</p>
      </div>
      <template v-for="group in groups" :key="group.label">
        <section v-if="group.entries.length" :aria-label="group.label">
          <h2 class="frame-chat-history-heading">{{ group.label }}</h2>
          <ul
            ><li v-for="conversation in group.entries" :key="conversation.id">
              <FrameContextMenu
                :items="items(conversation)"
                :label="`Actions for ${title(conversation)}`"
                @select="action($event, conversation)"
              >
                <template #trigger
                  ><FrameButton
                    class="frame-chat-history-row"
                    :aria-current="
                      history.activeId.value === conversation.id
                        ? 'page'
                        : undefined
                    "
                    @click="select(conversation.id)"
                    @focus="anchor = $event.currentTarget as HTMLElement"
                    @contextmenu="anchor = $event.currentTarget as HTMLElement"
                    ><span>{{ title(conversation) }}</span></FrameButton
                  ></template
                >
              </FrameContextMenu>
              <div class="frame-chat-history-quick">
                <FrameIconButton
                  v-if="
                    allowPinning &&
                    !conversation.archived &&
                    !conversation.ephemeral
                  "
                  class="frame-chat-history-pin"
                  variant="icon"
                  :label="
                    (conversation.pinned ? 'Unpin ' : 'Pin ') +
                    title(conversation)
                  "
                  :aria-pressed="conversation.pinned"
                  :size="24"
                  @click="history.pin(conversation.id, !conversation.pinned)"
                >
                  <span class="frame-icon-button-icon" aria-hidden="true">
                    <svg viewBox="0 0 16 16">
                      <path
                        fill="currentColor"
                        fill-rule="evenodd"
                        :d="
                          conversation.pinned ? pinShape : pinShape + pinCutout
                        "
                      />
                    </svg>
                  </span>
                </FrameIconButton>
                <FrameIconButton
                  v-if="!conversation.ephemeral"
                  variant="icon"
                  :icon="conversation.archived ? 'history' : 'archive'"
                  :label="
                    (conversation.archived ? 'Restore ' : 'Archive ') +
                    title(conversation)
                  "
                  :size="24"
                  @click="
                    history.archive(conversation.id, !conversation.archived)
                  "
                />
              </div> </li
          ></ul>
        </section>
      </template>
    </nav>
    <div v-if="showPrompt" class="frame-ai-history-prompt"
      ><AIPrompt
        ref="prompt"
        v-model="draft"
        v-model:attachments="attachments"
        :placeholder="placeholder"
        :attachment-actions="attachmentActions"
        :speech-enabled="speechEnabled"
        label="New conversation message"
        @submit="send"
        @speech="emit('speech')"
        @attachment-action="emit('attachmentAction', $event)"
        ><template #actions
          ><slot name="composer-actions" /></template></AIPrompt
    ></div>
    <FrameDialog
      v-model:open="renameOpen"
      title="Rename conversation"
      :footer="true"
      description="Choose a name for this conversation."
      @close-auto-focus="
        $event.preventDefault();
        anchor?.focus();
      "
    >
      <template #trigger><span hidden /></template>
      <form :id="renameForm" @submit.prevent="rename"
        ><FrameTextField
          ref="renameInput"
          v-model="renameTitle"
          aria-label="Conversation name"
      /></form>
      <template #actions
        ><FrameButton @click="renameOpen = false">Cancel</FrameButton
        ><FrameButton
          type="submit"
          variant="primary"
          :form="renameForm"
          :disabled="!renameTitle.trim()"
          >Save name</FrameButton
        ></template
      >
    </FrameDialog>
    <FrameAlertDialog
      v-model:open="deleteOpen"
      title="Delete conversation?"
      :description="
        pendingDelete
          ? `Delete “${pendingDelete.title}” from your chat history?`
          : undefined
      "
      confirm-label="Delete conversation"
      destructive
      @confirm="confirmDelete"
      @close-auto-focus="
        $event.preventDefault();
        pendingDelete = undefined;
        (anchor?.isConnected ? anchor : historyList)?.focus();
      "
    >
      <template #trigger><span hidden /></template>
    </FrameAlertDialog>
  </section>
</template>

<style lang="scss">
.frame-chat-history {
  /* Padding for .frame-chat-history; ai history padding. @token --frame-ai-history-padding */
  --_frame-default-ai-history-padding-5e5582b299: 12px;
  padding: var(
    --frame-ai-history-padding,
    var(--_frame-default-ai-history-padding-5e5582b299)
  );
  /* Font size for .frame-chat-history; font size. @token --frame-font-size */
  --_frame-default-font-size-7873e21aaa: 13px;
  font-size: var(--frame-font-size, var(--_frame-default-font-size-7873e21aaa));
}

.frame-chat-history ul {
  list-style: none;
  padding: 0;
  margin: 12px 0;
}

.frame-chat-history li {
  position: relative;
  display: flex;
  align-items: center;
  min-width: 0;
}

.frame-chat-history-heading {
  margin: var(--frame-gap) 0 0;
  color: var(--frame-muted);
  font-size: inherit;
  font-weight: 600;
}

.frame-chat-history li:is(:hover, :focus-within) {
  border-radius: var(--frame-radius-medium);
  background: var(--frame-list-selection-background);
}

.frame-chat-history-quick {
  position: absolute;
  inset-inline-end: var(--frame-spacing-small);
  display: flex;
  opacity: 0;
  pointer-events: none;
}

.frame-chat-history li:is(:hover, :focus-within) .frame-chat-history-quick {
  opacity: 1;
  pointer-events: auto;
}

.frame-chat-history-quick
  .frame-icon-button.frame-chat-history-pin[aria-pressed='true'] {
  /* Foreground for the filled pin. @token --frame-text @context */
  color: var(--frame-text);
}

.frame-chat-history li:is(:hover, :focus-within) .frame-chat-history-row {
  padding-inline-end: 54px;
}

@media (hover: none) {
  .frame-chat-history-quick {
    opacity: 1;
    pointer-events: auto;
  }

  .frame-chat-history li .frame-chat-history-row {
    padding-inline-end: 54px;
  }
}

.frame-chat-history li > .frame-button {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  justify-content: flex-start;
}

.frame-chat-history-empty {
  margin: 0;
  text-align: center;
  /* Color for .frame-chat-history-empty; muted. @token --frame-muted @context */
  color: var(--frame-muted);
  line-height: 1.6;
}

.frame-chat-history-empty-state {
  display: grid;
  flex: 1;
  place-items: center;
}

.frame-chat-history:has(> .frame-chat-history-empty-state) {
  display: flex;
  flex-direction: column;
}

.frame-ai-history {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  min-width: 0;
}

.frame-ai-history > .frame-chat-history {
  flex: 1;
  overflow: auto;
  overscroll-behavior: contain;
  min-height: 0;
}

.frame-ai-history-prompt {
  flex: none;
  min-width: 0;
  /* Padding for .frame-ai-history-prompt; ai history prompt padding. @token --frame-ai-history-prompt-padding */
  --_frame-default-ai-history-prompt-padding-0b4f45061a: 12px;
  padding: var(
    --frame-ai-history-prompt-padding,
    var(--_frame-default-ai-history-prompt-padding-0b4f45061a)
  );
}

.frame-ai-history-toolbar {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: var(--frame-spacing-small);
  flex: none;
  /* Padding for the history toolbar. @token --frame-ai-history-footer-padding */
  --_frame-default-ai-history-footer-padding-75840b621c: 0 12px;
  padding: var(
    --frame-ai-history-footer-padding,
    var(--_frame-default-ai-history-footer-padding-75840b621c)
  );
  padding-block-start: var(--frame-gap);
}

.frame-chat-history li > .frame-general-anchor {
  display: block;
  min-width: 0;
  width: 100%;
}

.frame-chat-history .frame-chat-history-row {
  display: flex;
  align-items: center;
  /* Gap for .frame-chat-history .frame-chat-history-row; ai history row gap. @token --frame-ai-history-row-gap */
  --_frame-default-ai-history-row-gap-bb84d03d10: 6px;
  gap: var(
    --frame-ai-history-row-gap,
    var(--_frame-default-ai-history-row-gap-bb84d03d10)
  );
  width: 100%;
  min-width: 0;
  text-align: left;
  justify-content: flex-start;
}

.frame-chat-history-row > span {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.frame-chat-history-row[aria-current='page'] {
  /* Background for .frame-chat-history-row[aria-current='page']; list selection background. @token --frame-list-selection-background */
  --_frame-default-list-selection-background-057ac04bb5: #ffffff12;
  background: var(
    --frame-list-selection-background,
    var(--_frame-default-list-selection-background-057ac04bb5)
  );
}
</style>
