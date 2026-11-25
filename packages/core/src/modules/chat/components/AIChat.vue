<script setup lang="ts">
import '../styles/index.scss';
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  useId,
  watch,
} from 'vue';
import {FrameIconButton, type FrameMenuItem} from '../../../index';
import ResizeHandle from '../../../components/layout/ResizeHandle.vue';
import AIConversation from './AIConversation.vue';
import AIHistory from './AIHistory.vue';
import type {AIChatController} from '../controllers/aiChat';
import type {
  AIChatHistoryController,
  AIChatConversation,
} from '../controllers/aiChatHistory';
import type {ChatAttachment, ChatMessage} from '../types/chatTypes';

const props = withDefaults(
  defineProps<{
    /** One caller-owned conversation when history is omitted. */
    chat?: AIChatController;
    /** Adds conversation selection, creation, and responsive history navigation. Takes precedence over chat. */
    history?: AIChatHistoryController;
    /** Shows the built-in prompt for history with a synchronous chat factory. */
    showHistoryPrompt?: boolean;
    /** Shows the host's no-conversation content beside retained history. */
    showEmptyContent?: boolean;
    /** When supplied, the host controls whether the history sidebar is open. */
    historyOpen?: boolean;
    /** Allows pinned history groups and pin actions. */
    allowHistoryPinning?: boolean;
    /** Accessible name or visible label for the rendered control. */
    label?: string;
    /** Prompt shown when the input is empty. */
    placeholder?: string;
    /** Empty-conversation text; the empty slot takes precedence. */
    emptyMessage?: string;
    /** Horizontal alignment of user messages in the transcript. */
    userAlignment?: 'left' | 'right';
    /** Horizontal alignment of assistant messages in the transcript. */
    assistantAlignment?: 'left' | 'right';
    /** Additional host actions offered by the attachment menu. */
    attachmentActions?: readonly FrameMenuItem[];
    /** Shows the speech action; the host handles the emitted speech request. */
    speechEnabled?: boolean;
    /** Hide unsupported actions for native provider sessions. */
    allowRewind?: boolean;
    /** Original message being edited by the host in the active conversation. */
    editingMessage?: ChatMessage;
    /** Locks submission and cancellation while the host opens an edited continuation. */
    editPending?: boolean;
    /** Offers conversation branching controls when supported. */
    allowFork?: boolean;
    /** Shows the built-in native permission control when available. */
    showPermissions?: boolean;
    /** Offers file and folder attachment controls; files remain host-owned until submitted. */
    allowAttachments?: boolean;
    /** Adds application actions to the history row menu; emits historyAction. */
    historyActions?: (
      conversation: AIChatConversation
    ) => readonly FrameMenuItem[];
  }>(),
  {
    label: 'AI chat',
    showHistoryPrompt: true,
    historyOpen: undefined,
    allowHistoryPinning: true,
    allowRewind: true,
    allowFork: true,
    allowAttachments: true,
  }
);
const emit = defineEmits<{
  /** Requests a change to the controlled history sidebar. */
  'update:historyOpen': [open: boolean];
  /** Requests a conversation branch with its source message and preceding messages. */
  forge: [messages: ChatMessage[], source: ChatMessage];
  /** Reports selection of an application attachment-menu action. */
  attachmentAction: [item: FrameMenuItem];
  /** Requests host-managed speech input. */
  speech: [];
  /** Reports copying a transcript message. */
  copy: [message: ChatMessage];
  /** Forwards a draft for an alternate version of the active edit. */
  submitEdit: [draft: {text: string; attachments: ChatAttachment[]}];
  /** Forwards a request to cancel the active edit. */
  cancelEdit: [];
  /** Reports a host history-menu action and its conversation. */
  historyAction: [item: FrameMenuItem, conversation: AIChatConversation];
}>();
const showingHistory = ref(false);
const frameView = ref<HTMLElement>();
const historyPanel = ref<HTMLElement>();
const layoutWidth = ref(0);
const renderedHistoryWidth = ref(280);
const historyWidth = ref<number>();
const wideHistory = computed(() => layoutWidth.value >= 720);
const maximumHistoryWidth = computed(() =>
  Math.min(560, Math.floor(layoutWidth.value * 0.48))
);
let resizeObserver: ResizeObserver | undefined;
onMounted(() => {
  if (typeof ResizeObserver === 'undefined') return;
  resizeObserver = new ResizeObserver(() => {
    layoutWidth.value = frameView.value?.clientWidth ?? 0;
    renderedHistoryWidth.value = historyPanel.value?.offsetWidth ?? 280;
  });
  if (frameView.value) resizeObserver.observe(frameView.value);
  if (historyPanel.value) resizeObserver.observe(historyPanel.value);
});
watch(historyPanel, (panel, previous) => {
  if (previous) resizeObserver?.unobserve(previous);
  if (panel) resizeObserver?.observe(panel);
});
onBeforeUnmount(() => resizeObserver?.disconnect());
const historyPanelId = useId();
const managedHistory = computed(() => props.historyOpen !== undefined);
const current = computed(() =>
  props.history ? props.history.active.value?.chat : props.chat
);
const historyAvailable = computed(
  () =>
    !!props.history &&
    (managedHistory.value ||
      !props.showEmptyContent ||
      !!props.history.conversations.value.length)
);
watch(
  [current, () => props.showEmptyContent],
  ([value, empty]) => {
    showingHistory.value = !value && !empty;
  },
  {immediate: true}
);
const conversation = ref<{
  focus: () => void;
  composerElement: () => HTMLFormElement | undefined;
}>();
const historyView = ref<{focus: () => void}>();
async function openConversation() {
  if (managedHistory.value && (frameView.value?.clientWidth ?? 720) < 720)
    emit('update:historyOpen', false);
  showingHistory.value = false;
  await nextTick();
  conversation.value?.focus();
}
async function openHistory() {
  showingHistory.value = true;
  await nextTick();
  historyView.value?.focus();
}
defineExpose({
  /** Returns the active composer surface when the conversation is mounted. */
  composerElement: () => conversation.value?.composerElement(),
  /** Shows the workspace pane after a host history action on narrow layouts. */
  openConversation,
  /** Focuses the active input or terminal surface without creating or disposing its owning controller. */
  focus: () => {
    if (props.history && (showingHistory.value || !current.value))
      historyView.value?.focus();
    else conversation.value?.focus();
  },
});
defineSlots<{
  /** Host content for the workspace before a conversation has been opened. */ 'no-conversation'?(): unknown;
  /** Actions shown above the conversation history rows. */ 'history-actions'?(): unknown;
  /** New-chat control that follows the managed history sidebar. */ 'new-chat-action'?(): unknown;
  /** Floating controls on the trailing side of the chat. */ 'toolbar-actions'?(): unknown;
  /** Empty transcript content passed to the active conversation. */ empty?(): unknown;
  /** Additional actions for one active transcript message. */ 'message-actions'?(
    props: {
    message: ChatMessage;
  }
  ): unknown;
  /** Additional actions shared by conversation and new-conversation composers. */ 'composer-actions'?(): unknown;
  /** Persistent controls for navigating alternate replies. */ 'message-status'?(
    props: {
    message: ChatMessage;
  }
  ): unknown;
}>();
</script>
<template>
  <section
    ref="frameView"
    class="frame-ai-view frame-ai-chat-bundle"
    :class="{
      'show-history':
        historyAvailable && (managedHistory ? historyOpen : showingHistory),
      'has-history': historyAvailable,
      'has-toggleable-history': managedHistory && historyAvailable,
      'history-closed': managedHistory && !historyOpen,
      'has-conversation': !!current,
      'has-empty-content': showEmptyContent && !current,
    }"
    :aria-label="label"
  >
    <div class="frame-ai-view-layout">
      <aside
        v-if="history && historyAvailable"
        ref="historyPanel"
        :id="historyPanelId"
        class="frame-ai-view-history"
        :inert="managedHistory && !historyOpen"
        :style="{
          '--_frame-ai-resized-history-width':
            historyWidth === undefined ? undefined : `${historyWidth}px`,
        }"
        ><AIHistory
          ref="historyView"
          :history="history"
          :show-prompt="showHistoryPrompt"
          :allow-pinning="allowHistoryPinning"
          :placeholder="placeholder"
          :context-actions="historyActions"
          :attachment-actions="attachmentActions"
          :speech-enabled="speechEnabled"
          @select="openConversation"
          @create="openConversation"
          @action="(item, entry) => emit('historyAction', item, entry)"
          @speech="emit('speech')"
          @attachment-action="emit('attachmentAction', $event)"
          ><template v-if="managedHistory && historyOpen" #toolbar
            ><slot name="new-chat-action" /></template
          ><template v-if="$slots['history-actions']" #actions
            ><slot name="history-actions" /></template
          ><template #composer-actions
            ><slot name="composer-actions" /></template></AIHistory
      ></aside>
      <ResizeHandle
        v-if="managedHistory && historyOpen && historyAvailable && wideHistory"
        class="frame-ai-view-history-resize"
        axis="x"
        label="Resize conversation history"
        :value="
          Math.max(
            180,
            Math.min(historyWidth ?? renderedHistoryWidth, maximumHistoryWidth)
          )
        "
        :min="180"
        :max="maximumHistoryWidth"
        @change="historyWidth = $event"
        @reset="historyWidth = undefined"
      />
      <div class="frame-ai-panel-item-content">
        <div
          v-if="$slots['toolbar-actions']"
          class="frame-ai-view-toolbar-actions"
          :inert="managedHistory && historyOpen && !wideHistory"
        >
          <slot name="toolbar-actions" />
        </div>
        <div
          v-if="managedHistory && historyAvailable"
          class="frame-ai-view-history-toggle"
        >
          <FrameIconButton
            icon="layout-sidebar-left"
            :label="
              historyOpen
                ? 'Close conversation history'
                : 'Open conversation history'
            "
            :aria-expanded="historyOpen"
            :aria-controls="historyPanelId"
            @click="emit('update:historyOpen', !historyOpen)"
          />
          <slot v-if="!historyOpen" name="new-chat-action" />
        </div>
        <FrameIconButton
          v-if="
            !managedHistory &&
            historyAvailable &&
            (current || showEmptyContent) &&
            !showingHistory
          "
          class="frame-ai-view-back"
          icon="arrow-left"
          label="Back to conversation history"
          :size="26"
          @click="openHistory"
        />
        <div
          class="frame-ai-view-body"
          :inert="managedHistory && historyOpen && !wideHistory"
        >
          <AIConversation
            :empty-message="emptyMessage"
            :allow-rewind="allowRewind"
            :editing-message="editingMessage"
            :edit-pending="editPending"
            :allow-fork="allowFork"
            :show-permissions="showPermissions ?? true"
            :allow-attachments="allowAttachments"
            v-if="current"
            :class="{
              'history-hidden-conversation':
                history && !managedHistory && showingHistory,
            }"
            :key="history?.activeId.value"
            ref="conversation"
            :chat="current"
            :placeholder="placeholder"
            :user-alignment="userAlignment"
            :assistant-alignment="assistantAlignment"
            :attachment-actions="attachmentActions"
            :speech-enabled="speechEnabled"
            @forge="(messages, source) => emit('forge', messages, source)"
            @attachment-action="emit('attachmentAction', $event)"
            @speech="emit('speech')"
            @copy="emit('copy', $event)"
            @submit-edit="emit('submitEdit', $event)"
            @cancel-edit="emit('cancelEdit')"
          >
            <template v-if="$slots.empty" #empty
              ><slot name="empty"
            /></template>
            <template #message-actions="scope"
              ><slot name="message-actions" v-bind="scope"
            /></template>
            <template v-if="$slots['message-status']" #message-status="scope">
              <slot name="message-status" v-bind="scope" />
            </template>
            <template #composer-actions
              ><slot name="composer-actions"
            /></template>
          </AIConversation>
          <slot
            v-if="(!current && showEmptyContent) || managedHistory"
            name="no-conversation"
          />
          <p v-if="!history && !chat && !showEmptyContent"
            >Supply a chat or conversation history.</p
          >
        </div>
      </div>
    </div>
  </section>
</template>

<style lang="scss">
.frame-ai-view {
  --_frame-ai-chat-toolbar-height: calc(26px + var(--frame-gap) * 2);
  position: relative;
  display: flex;
  height: 100%;
  min-height: 0;
  min-width: 0;
  container-type: inline-size;
  /* Color for .frame-ai-view; text. @token --frame-text @context */
  color: var(--frame-text);
}

.frame-ai-panel-item-content {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.frame-ai-view-body {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.frame-ai-view-layout {
  position: relative;
  display: flex;
  flex: 1;
  min-width: 0;
  min-height: 0;
}

.frame-ai-view-body > .frame-ai-chat {
  flex: 1;
  min-height: 0;
}

.frame-ai-view-history {
  display: none;
  min-width: 0;
  min-height: 0;
}

.frame-ai-view-history-toggle {
  position: absolute;
  display: flex;
  gap: var(--frame-spacing-small);
  inset-block-start: var(--frame-gap);
  inset-inline-start: var(--frame-gap);
  z-index: 3;
}

.frame-ai-view-toolbar-actions {
  position: absolute;
  inset-block-start: var(--frame-gap);
  inset-inline-end: var(--frame-gap);
  z-index: 3;
  display: flex;
  gap: var(--frame-spacing-small);
}

.frame-ai-view.has-toggleable-history.has-conversation
  .frame-ai-view-body::after {
  content: '';
  position: absolute;
  inset: 0 0 auto;
  z-index: 1;
  block-size: calc(var(--_frame-ai-chat-toolbar-height) + 12px);
  background: color-mix(in srgb, var(--frame-surface) 86%, transparent);
  backdrop-filter: blur(8px);
  mask-image: linear-gradient(black 15%, transparent);
  pointer-events: none;
}

.frame-ai-view.has-toggleable-history .frame-chat-transcript {
  padding-block-start: var(--_frame-ai-chat-toolbar-height);
}

.frame-ai-view.has-toggleable-history .frame-ai-view-history {
  display: block;
  overflow: clip;
  opacity: 1;
  transition: opacity 180ms ease;
}

.frame-ai-view.has-toggleable-history.history-closed .frame-ai-view-history {
  opacity: 0;
  visibility: hidden;
}

.frame-ai-view:where(.show-history) .frame-ai-view-layout {
  flex-direction: column;
}

.frame-ai-view:where(.show-history) .frame-ai-view-history {
  display: block;
  flex: 1;
}

.frame-ai-view:where(.show-history) .frame-ai-panel-item-content {
  flex: 0 0 auto;
}

.frame-ai-view-new {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
}

.frame-ai-view .frame-ai-view-back {
  position: absolute;
  /* Top for .frame-ai-view .frame-ai-view-back; ai history back top. @token --frame-ai-history-back-top */
  --_frame-default-ai-history-back-top-34fa25c7db: 6px;
  top: var(
    --frame-ai-history-back-top,
    var(--_frame-default-ai-history-back-top-34fa25c7db)
  );
  /* Left for .frame-ai-view .frame-ai-view-back; ai history back left. @token --frame-ai-history-back-left */
  --_frame-default-ai-history-back-left-76d74611f2: 8px;
  left: var(
    --frame-ai-history-back-left,
    var(--_frame-default-ai-history-back-left-76d74611f2)
  );
  z-index: 2;
  margin: 0;
  /* Color for .frame-ai-view .frame-ai-view-back; muted. @token --frame-muted @context */
  color: var(--frame-muted);
}

.frame-ai-view.has-history:not(.has-toggleable-history)
  .frame-ai-conversation
  .frame-chat-transcript {
  /* Padding top for .frame-ai-view.has-history .frame-ai-conversation .frame-chat-transcript; ai history back clearance. @token --frame-ai-history-back-clearance */
  --_frame-default-ai-history-back-clearance-7299091111: 24px;
  padding-top: var(
    --frame-ai-history-back-clearance,
    var(--_frame-default-ai-history-back-clearance-7299091111)
  );
}

.frame-ai-view .history-hidden-conversation {
  display: none;
}

.frame-ai-view.show-history:not(.has-conversation, .has-toggleable-history)
  .frame-ai-panel-item-content {
  display: none;
}

.frame-ai-view.has-history.has-empty-content:not(.has-toggleable-history)
  .frame-ai-panel-item-content {
  /* Space for the history back button above empty content. @token --frame-ai-history-back-clearance */
  /* Space for the history back button above empty content. @token --frame-ai-history-back-clearance */
  --_frame-default-ai-history-back-clearance-padding-block-start: 24px;
  padding-block-start: var(
    --frame-ai-history-back-clearance,
    var(--_frame-default-ai-history-back-clearance-padding-block-start)
  );
}

@container (width < 720px) {
  .frame-ai-view-layout {
    --_frame-ai-history-toolbar-inset: calc(var(--frame-gap) * 2);
  }

  .frame-ai-view.has-toggleable-history.show-history
    .frame-ai-panel-item-content {
    flex: 1;
  }

  .frame-ai-view.has-toggleable-history .frame-ai-view-history {
    position: absolute;
    inset: 0;
    z-index: 2;
    background: var(--frame-surface);
    clip-path: inset(0);
    transition:
      clip-path 240ms ease,
      opacity 180ms ease;
  }

  .frame-ai-view.has-toggleable-history .frame-ai-view-history-toggle {
    transition: inset-block-start 240ms ease;
  }

  .frame-ai-view.has-toggleable-history.show-history
    .frame-ai-view-history-toggle {
    inset-block-start: var(--_frame-ai-history-toolbar-inset);
  }

  .frame-ai-view.has-toggleable-history .frame-ai-history-toolbar {
    padding-block-start: var(--_frame-ai-history-toolbar-inset);
  }

  .frame-ai-view.has-toggleable-history.show-history
    .frame-ai-view-toolbar-actions {
    visibility: hidden;
  }

  .frame-ai-view.has-toggleable-history.history-closed .frame-ai-view-history {
    clip-path: inset(0 100% 0 0);
    transition:
      clip-path 240ms ease,
      opacity 180ms ease,
      visibility 0s 240ms;
  }
}

@container (min-width: 720px) {
  .frame-ai-view .frame-ai-view-layout {
    flex-direction: row;
  }
  .frame-ai-view .frame-ai-view-history {
    display: block;
    /* Flex for .frame-ai-view .frame-ai-view-history; ai history width. @token --frame-ai-history-width */
    --_frame-default-ai-history-width-74d7da03bf: 280px;
    flex: 0 0
      var(
        --frame-ai-history-width,
        var(--_frame-default-ai-history-width-74d7da03bf)
      );
    /* Border right for .frame-ai-view .frame-ai-view-history; line. @token --frame-line @context */
    border-right: 1px solid var(--frame-line);
  }
  .frame-ai-view .frame-ai-panel-item-content {
    flex: 1;
  }
  .frame-ai-view.has-history.has-empty-content .frame-ai-panel-item-content {
    display: flex;
    padding-block-start: 0;
  }
  .frame-ai-view .frame-ai-view-back {
    display: none;
  }
  .frame-ai-view.has-history:not(.has-toggleable-history)
    .frame-ai-conversation
    .frame-chat-transcript {
    padding-top: 0;
  }
  .frame-ai-view .history-hidden-conversation {
    display: flex;
  }
  .frame-ai-view:not(.has-conversation, .has-empty-content)
    .frame-ai-view-history {
    flex: 1;
    border-right: 0;
  }

  .frame-ai-view.has-toggleable-history .frame-ai-view-history {
    /* Initial width of the resizable history pane. @token --frame-ai-history-width */
    /* Initial width of the resizable history pane. @token --frame-ai-history-width */
    --_frame-default-ai-history-width-flex: 280px;
    flex: 0 0
      clamp(
        180px,
        var(
          --_frame-ai-resized-history-width,
          var(
            --frame-ai-history-width,
            var(--_frame-default-ai-history-width-flex)
          )
        ),
        min(560px, 48cqw)
      );
    border-right: 0;
    transition:
      flex-basis 240ms cubic-bezier(0.2, 0.75, 0.25, 1),
      opacity 180ms ease;
  }

  .frame-ai-view.has-toggleable-history.history-closed .frame-ai-view-history {
    flex-basis: 0;
    transition:
      flex-basis 240ms cubic-bezier(0.2, 0.75, 0.25, 1),
      opacity 180ms ease,
      visibility 0s 240ms;
  }

  .frame-ai-view-layout:has(> .frame-ai-view-history-resize.dragging)
    .frame-ai-view-history {
    transition: none;
  }

  .frame-ai-view-layout > .frame-ai-view-history-resize {
    /* Pointer target width for the conversation history divider. @token --frame-resize-handle-vertical-width */
    --_frame-default-resize-handle-vertical-width-ai-history-resize-hit-width: 12px;
    --_frame-ai-history-resize-hit-width: var(
      --frame-resize-handle-vertical-width,
      var(
        --_frame-default-resize-handle-vertical-width-ai-history-resize-hit-width
      )
    );
    position: relative;
    flex: none;
    width: var(--_frame-ai-history-resize-hit-width);
    margin-inline: calc(var(--_frame-ai-history-resize-hit-width) / -2);
  }

  .frame-ai-view-layout > .frame-ai-view-history-resize::after {
    inset: 0;
    width: 2px;
    margin-inline: auto;
    border-radius: 0;
  }

  .frame-ai-view-history-resize:not(
      :is(:hover, :focus-visible, .dragging)
    )::after {
    width: 1px;
    /* Resting color of the shared chat and history boundary. @token --frame-line @context */
    background: var(--frame-line);
  }
}

@media (prefers-reduced-motion: reduce) {
  .frame-ai-view.has-toggleable-history .frame-ai-view-history-toggle,
  .frame-ai-view.has-toggleable-history .frame-ai-view-history,
  .frame-ai-view.has-toggleable-history.history-closed .frame-ai-view-history {
    transition: none;
  }
}
</style>
