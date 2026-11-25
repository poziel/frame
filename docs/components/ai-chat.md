# Assistant

The complete chat experience: conversation, history, and their shared prompt composer.

## Features

### What it does

AIChat is the complete assistant surface. It combines AIHistory, AIConversation, and their shared AIPrompt, coordinates selection and keyboard focus, and adapts to its container.

### When to use it

Use it when you want the full experience rather than composing each piece yourself. Mount it in application content, or use createAIChatView to register that same surface in a Frame panel.

- Below 720px, a small floating back button returns to history. Wider containers show history beside the conversation.
- With history, the prompt under the list starts a new conversation. With only a chat controller, AIChat displays that conversation without history.
- View definitions do not register, open, authenticate, or start a request. The application explicitly registers and opens them.
- Removing a view preserves caller-owned conversations. Dispose the history separately when its owner is done.

### Combine conversation and history

One history store supplies the complete assistant. The same components shown on the Prompt, Conversation, and History pages are composed here.

<!-- frame:example id="ai-chat.basic" -->

```vue
<script setup lang="ts">
import { onBeforeUnmount } from 'vue';
import { AIChat, createAIChat, createAIChatHistory } from '@frame/core/modules/chat';
const history = createAIChatHistory({
  applicationId: 'pixloom',
  createChat: () => createAIChat({ respond(request, writer) { writer.message(request.prompt); } }),
});
onBeforeUnmount(() => history.dispose());
</script>
<template><AIChat :history="history" style="height: 600px" /></template>
```

### Add the assistant directly to a Frame view

Use this inside a FrameRoot descendant. createAIChatView returns the same AIChat composition as a normal PanelItemDefinition. Registration, opening, removal, and controller disposal remain explicit.

<!-- frame:example id="ai-chat.view" -->

```vue
<script setup lang="ts">
import { onBeforeUnmount } from 'vue';
import { useFrame } from '@frame/core';
import { createAIChat, createAIChatHistory, createAIChatView } from '@frame/core/modules/chat';
const frame = useFrame();
const history = createAIChatHistory({
  applicationId: 'pixloom',
  createChat: () => createAIChat({ respond(request, writer) { writer.message(request.prompt); } }),
});
const registration = frame.panels.register({
  id: 'assistant.panel', label: 'Assistant', placement: {edge: 'right'},
});
const panel = registration.controller;
const remove = panel.registerItem(createAIChatView({ id: 'pixloom.assistant', history }));
panel.open('pixloom.assistant');
onBeforeUnmount(() => {
  remove();
  registration();
  history.dispose();
});
</script>
```

## APIs

<!-- frame:generated api="ai-chat" -->

### AIChat

Source: `packages/core/src/modules/chat/components/AIChat.vue`

#### Properties

| Name                  | Type                                                                            | Default   | Description                                                                                           |
| --------------------- | ------------------------------------------------------------------------------- | --------- | ----------------------------------------------------------------------------------------------------- |
| `chat`                | `AIChatController \| undefined`                                                 | Omitted   | One caller-owned conversation when history is omitted.                                                |
| `history`             | `AIChatHistoryController \| undefined`                                          | Omitted   | Adds conversation selection, creation, and responsive history navigation. Takes precedence over chat. |
| `showHistoryPrompt`   | `boolean \| undefined`                                                          | true      | Shows the built-in prompt for history with a synchronous chat factory.                                |
| `showEmptyContent`    | `boolean \| undefined`                                                          | false     | Shows the host's no-conversation content beside retained history.                                     |
| `historyOpen`         | `boolean \| undefined`                                                          | Omitted   | When supplied, the host controls whether the history sidebar is open.                                 |
| `allowHistoryPinning` | `boolean \| undefined`                                                          | true      | Allows pinned history groups and pin actions.                                                         |
| `label`               | `string \| undefined`                                                           | "AI chat" | Accessible name or visible label for the rendered control.                                            |
| `placeholder`         | `string \| undefined`                                                           | Omitted   | Prompt shown when the input is empty.                                                                 |
| `emptyMessage`        | `string \| undefined`                                                           | Omitted   | Empty-conversation text; the empty slot takes precedence.                                             |
| `userAlignment`       | `"left" \| "right" \| undefined`                                                | Omitted   | Horizontal alignment of user messages in the transcript.                                              |
| `assistantAlignment`  | `"left" \| "right" \| undefined`                                                | Omitted   | Horizontal alignment of assistant messages in the transcript.                                         |
| `attachmentActions`   | `readonly FrameMenuItem[] \| undefined`                                         | Omitted   | Additional host actions offered by the attachment menu.                                               |
| `speechEnabled`       | `boolean \| undefined`                                                          | false     | Shows the speech action; the host handles the emitted speech request.                                 |
| `allowRewind`         | `boolean \| undefined`                                                          | true      | Hide unsupported actions for native provider sessions.                                                |
| `editingMessage`      | `ChatMessage \| undefined`                                                      | Omitted   | Original message being edited by the host in the active conversation.                                 |
| `editPending`         | `boolean \| undefined`                                                          | false     | Locks submission and cancellation while the host opens an edited continuation.                        |
| `allowFork`           | `boolean \| undefined`                                                          | true      | Offers conversation branching controls when supported.                                                |
| `showPermissions`     | `boolean \| undefined`                                                          | false     | Shows the built-in native permission control when available.                                          |
| `allowAttachments`    | `boolean \| undefined`                                                          | true      | Offers file and folder attachment controls; files remain host-owned until submitted.                  |
| `historyActions`      | `((conversation: AIChatConversation) => readonly FrameMenuItem[]) \| undefined` | Omitted   | Adds application actions to the history row menu; emits historyAction.                                |

#### Events

| Name                 | Parameters                                                | Return type | Description                                                                    |
| -------------------- | --------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------ |
| `copy`               | `message: ChatMessage`                                    | `void`      | Reports copying a transcript message.                                          |
| `update:historyOpen` | `open: boolean`                                           | `void`      | Requests a change to the controlled history sidebar.                           |
| `forge`              | `messages: ChatMessage[], source: ChatMessage`            | `void`      | Requests a conversation branch with its source message and preceding messages. |
| `attachmentAction`   | `item: FrameMenuItem`                                     | `void`      | Reports selection of an application attachment-menu action.                    |
| `speech`             | `None`                                                    | `void`      | Requests host-managed speech input.                                            |
| `submitEdit`         | `draft: { text: string; attachments: ChatAttachment[]; }` | `void`      | Forwards a draft for an alternate version of the active edit.                  |
| `cancelEdit`         | `None`                                                    | `void`      | Forwards a request to cancel the active edit.                                  |
| `historyAction`      | `item: FrameMenuItem, conversation: AIChatConversation`   | `void`      | Reports a host history-menu action and its conversation.                       |

#### Slots

| Name               | Parameters                  | Return type  | Description                                                               |
| ------------------ | --------------------------- | ------------ | ------------------------------------------------------------------------- |
| `no-conversation`  | `None`                      | `VNodeChild` | Host content for the workspace before a conversation has been opened.     |
| `history-actions`  | `None`                      | `VNodeChild` | Actions shown above the conversation history rows.                        |
| `new-chat-action`  | `None`                      | `VNodeChild` | New-chat control that follows the managed history sidebar.                |
| `toolbar-actions`  | `None`                      | `VNodeChild` | Floating controls on the trailing side of the chat.                       |
| `empty`            | `None`                      | `VNodeChild` | Empty transcript content passed to the active conversation.               |
| `message-actions`  | `{ message: ChatMessage; }` | `VNodeChild` | Additional actions for one active transcript message.                     |
| `composer-actions` | `None`                      | `VNodeChild` | Additional actions shared by conversation and new-conversation composers. |
| `message-status`   | `{ message: ChatMessage; }` | `VNodeChild` | Persistent controls for navigating alternate replies.                     |

#### Exposed API

| Name               | Parameters | Return type                    | Description                                                                                       |
| ------------------ | ---------- | ------------------------------ | ------------------------------------------------------------------------------------------------- |
| `composerElement`  | `None`     | `HTMLFormElement \| undefined` | Returns the active composer surface when the conversation is mounted.                             |
| `openConversation` | `None`     | `Promise<void>`                | Shows the workspace pane after a host history action on narrow layouts.                           |
| `focus`            | `None`     | `void`                         | Focuses the active input or terminal surface without creating or disposing its owning controller. |

### createAIChat

Source: `packages/core/src/modules/chat/controllers/aiChat.ts`

#### Properties

| Name          | Type                                    | Default  | Description                                                                   |
| ------------- | --------------------------------------- | -------- | ----------------------------------------------------------------------------- |
| `respond`     | `ChatResponder`                         | Required | Host callback that produces responses when the conversation explicitly sends. |
| `messages`    | `ChatMessage[] \| undefined`            | Omitted  | Ordered conversation snapshots supplied by the owner.                         |
| `permissions` | `ChatPermissionController \| undefined` | Omitted  | Optional permission controls provided by the conversation's backend.          |

#### Events

No declared entries.

#### Slots

No declared entries.

#### Exposed API

| Name                | Parameters                                   | Return type                             | Description                                                                         |
| ------------------- | -------------------------------------------- | --------------------------------------- | ----------------------------------------------------------------------------------- |
| `createAIChat`      | `options: ChatOptions`                       | `AIChatController`                      | Creates a class-backed conversation through the existing public factory.            |
| `clear`             | `None`                                       | `void`                                  | Stops the response and clears local history, draft, attachments, and rewind state.  |
| `state`             | `None`                                       | `ChatState`                             | Reactive conversation state shared by its visual presentations.                     |
| `permissions`       | `None`                                       | `ChatPermissionController \| undefined` | Optional permission mode control advertised by the host backend.                    |
| `cancelRewind`      | `None`                                       | `void`                                  | Restores the saved draft and attachments without changing message history.          |
| `rewind`            | `messageId: string`                          | `void`                                  | Previews replacement of a user message while retaining the prior unsent draft.      |
| `stop`              | `None`                                       | `void`                                  | Stops the active response without waiting for the host responder.                   |
| `fork`              | `messageId: string`                          | `ChatMessage[]`                         | Returns an independent conversation prefix ending at a completed assistant message. |
| `send`              | `None`                                       | `Promise<boolean>`                      | Sends the draft once and resolves when its owned response completes or stops.       |
| `resolveApproval`   | `id: string, decision: ChatApprovalDecision` | `boolean`                               | Resolves an approval only in the active generation.                                 |
| `answerQuestions`   | `id: string, answers: ChatQuestionAnswer[]`  | `boolean`                               | Submits validated answers only to the active generation.                            |
| `cancelInteraction` | `id: string`                                 | `boolean`                               | Cancels one interaction only in the active generation.                              |
| `dispose`           | `None`                                       | `void`                                  | Permanently stops this conversation while leaving host services caller-owned.       |

<!-- /frame:generated -->

## Styling

Use the shared theme variables in application content. Component-specific declarations and their defaults are listed below.

<!-- frame:generated styles="ai-chat" -->

| CSS variable                           | Theme path                           | Default expression                        | Purpose                                                                                                              | Context                                                                                                              |
| -------------------------------------- | ------------------------------------ | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `--frame-text`                         | `frame.text`                         | No declared default; supplied by context. | Color for .frame-ai-view; text.                                                                                      | `.frame-ai-view`                                                                                                     |
| `--frame-spacing-small`                | `frame.spacing.small`                | `var(--frame-spacing-unit)`               | Compact shared spacing step used by menu insets, view rails, and dense content groups.                               | `.frame-ai-view-history-toggle`                                                                                      |
| `--frame-gap`                          | `frame.gap`                          | `calc(var(--frame-spacing-unit) * 1.5)`   | Standard space between related content items and control children.                                                   | `.frame-ai-view-history-toggle`                                                                                      |
| `--frame-gap`                          | `frame.gap`                          | `calc(var(--frame-spacing-unit) * 1.5)`   | Standard space between related content items and control children.                                                   | `.frame-ai-view-toolbar-actions`                                                                                     |
| `--frame-spacing-small`                | `frame.spacing.small`                | `var(--frame-spacing-unit)`               | Compact shared spacing step used by menu insets, view rails, and dense content groups.                               | `.frame-ai-view-toolbar-actions`                                                                                     |
| `--frame-surface`                      | `frame.surface`                      | `#181818`                                 | Neutral raised surface behind grouped content and control compositions.                                              | `.frame-ai-view.has-toggleable-history.has-conversation .frame-ai-view-body::after`                                  |
| `--frame-ai-history-back-top`          | `frame.ai.history.back.top`          | `6px`                                     | Top for .frame-ai-view .frame-ai-view-back; ai history back top.                                                     | `.frame-ai-view .frame-ai-view-back`                                                                                 |
| `--frame-ai-history-back-left`         | `frame.ai.history.back.left`         | `8px`                                     | Left for .frame-ai-view .frame-ai-view-back; ai history back left.                                                   | `.frame-ai-view .frame-ai-view-back`                                                                                 |
| `--frame-muted`                        | `frame.muted`                        | No declared default; supplied by context. | Color for .frame-ai-view .frame-ai-view-back; muted.                                                                 | `.frame-ai-view .frame-ai-view-back`                                                                                 |
| `--frame-ai-history-back-clearance`    | `frame.ai.history.back.clearance`    | `24px`                                    | Padding top for .frame-ai-view.has-history .frame-ai-conversation .frame-chat-transcript; ai history back clearance. | `.frame-ai-view.has-history:not(.has-toggleable-history) .frame-ai-conversation .frame-chat-transcript`              |
| `--frame-ai-history-back-clearance`    | `frame.ai.history.back.clearance`    | `24px`                                    | Space for the history back button above empty content.                                                               | `.frame-ai-view.has-history.has-empty-content:not(.has-toggleable-history) .frame-ai-panel-item-content`             |
| `--frame-surface`                      | `frame.surface`                      | `#181818`                                 | Neutral raised surface behind grouped content and control compositions.                                              | `@container (width < 720px) { .frame-ai-view.has-toggleable-history .frame-ai-view-history }`                        |
| `--frame-ai-history-width`             | `frame.ai.history.width`             | `280px`                                   | Flex for .frame-ai-view .frame-ai-view-history; ai history width.                                                    | `@container (min-width: 720px) { .frame-ai-view .frame-ai-view-history }`                                            |
| `--frame-line`                         | `frame.line`                         | No declared default; supplied by context. | Border right for .frame-ai-view .frame-ai-view-history; line.                                                        | `@container (min-width: 720px) { .frame-ai-view .frame-ai-view-history }`                                            |
| `--frame-ai-history-width`             | `frame.ai.history.width`             | `280px`                                   | Initial width of the resizable history pane.                                                                         | `@container (min-width: 720px) { .frame-ai-view.has-toggleable-history .frame-ai-view-history }`                     |
| `--frame-resize-handle-vertical-width` | `frame.resize.handle.vertical.width` | `12px`                                    | Pointer target width for the conversation history divider.                                                           | `@container (min-width: 720px) { .frame-ai-view-layout > .frame-ai-view-history-resize }`                            |
| `--frame-line`                         | `frame.line`                         | No declared default; supplied by context. | Resting color of the shared chat and history boundary.                                                               | `@container (min-width: 720px) { .frame-ai-view-history-resize:not(:is(:hover, :focus-visible, .dragging))::after }` |

Expressions are preserved as written; their computed values depend on the active theme and component state.

<!-- /frame:generated -->
