# Chat module

Public entry: `@frame/core/modules/chat`. The root `index.ts` preserves component,
controller, agent-adapter, and compatibility-alias exports and imports the shared
stylesheet.

- `components/`: the assistant, prompt, conversation, and history surfaces.
  `conversation/` holds turn, activity, interaction, artifact, and event rows;
  `content/` holds Markdown rendering.
- `controllers/`: conversation state, conversation history, and approval/question
  interaction lifecycle.
- `services/agents/`: agent sessions and JSON-line connections.
- `services/content/`: Markdown rendering, message snapshots, and part processing.
- `integrations/`: the explicit Frame view definition helper.
- `types/`: data-only chat and agent contracts with documented members and
  discriminated event variants.
- `styles/index.scss`: shared chat presentation.

The application owns providers, adapters, persistence, and explicit creation.
Creating a view definition does not register a sidebar or dispose caller-owned
conversation state. See the [shared module structure](../README.md#shared-module-structure)
for the root conventions used by every module.

## Class ownership

| Class                     | Responsibility                                                                              |
| ------------------------- | ------------------------------------------------------------------------------------------- |
| `ChatController`          | One conversation's reactive messages, draft, rewind preview, and active response            |
| `ChatTurn`                | One response writer, abort controller, completion promise, and generation ownership checks  |
| `ChatInteractions`        | Pending approvals/questions for one response, including resolver cleanup                    |
| `ChatHistoryController`   | Lazy in-memory conversations, selection, scope, and disposal of owned chats                 |
| `AgentChatController`     | Conversation behavior that rejects local rewrites of provider-owned history                 |
| `JsonLineAgentConnection` | Host transport subscription, bounded JSON-line framing, RPC correlation, and request timers |
| `AgentChatTurn`           | One native turn's filtered events, subscriptions, artifact jobs, and interaction replies    |
| `AgentChatSession`        | Explicit native session metadata, its conversation controller, and session closure          |

Each class lives in its own file. Properties precede the constructor, public
operations precede private helpers, and members use the shared TSDoc and spacing
standards. Components remain presentation surfaces; snapshots, metadata, and
message parts remain typed data. Pure validation, copying, rendering, grouping,
and view-definition helpers remain functions.

## Existing factories and new constructors

Public factories remain available and return the new class instances:

```ts
import {ChatController, createAIChat, createAIChatHistory} from '@frame/core/modules/chat';

const chat = new ChatController({respond: (_request, writer) => {
  writer.message('Hello');
}});
const equivalent = createAIChat({respond: (_request, writer) => {
  writer.message('Hello');
}});
const history = createAIChatHistory({applicationId: 'app', createChat: () =>
  createAIChat({respond: (_request, writer) => {writer.message('Hello');}}),
});
```

In an application, the history factory should supply a fresh owned chat on each
call. Both conversation construction forms start no request. History creates no
chat until `create()` is called. `AIChatController` and
`AIChatHistoryController` remain structural public contracts, so host-provided
implementations and existing component props do not require class inheritance.

Public conversation, history, response-writer, connection, and session cleanup
operations retain callback binding where existing consumers can pass them
independently. A responder may retain a writer, but completed or cancelled turns
reject later writes. Approval/question resolvers belong to that turn and settle
once. Pending input prevents successful completion until answered or cancelled.

`createJsonLineAgentConnection` returns `JsonLineAgentConnection`. Construction
subscribes to the supplied transport without starting a process or sending an
RPC. Disposing the adapter releases its subscription and request timers; the
host retains ownership of the transport/process.

`createAgentChatSession` delegates to `AgentChatSession.create`, which explicitly
requests a native session. The session constructor can wrap already-created
session metadata without making a request. Its chat rejects local clear/rewind
before mutating history. Disposal stops its chat and requests session closure,
while leaving a shared connection caller-owned. Host attachment preparation and
artifact authorization callbacks retain their existing responsibilities.

## AI defaults and conversation controls

Opt in by creating an `AgentConfiguration` after your host connects to a
backend implementing `configuration/list`. Pass the Frame settings controller
to register the **AI** section with Frame's standard settings rows. Its defaults
use Frame's existing storage when configured. Set `settingsParentId` to the ID
of an already registered section to nest **AI** under that section. By default,
**AI** is a top-level section. Nesting leaves the saved keys under `settingsId`
(`ai` by default). Mount `ConfiguredAIChat` wherever the application owns chat
presentation.

```ts
import {AgentConfiguration} from '@frame/core/modules/chat';

const configuration = await AgentConfiguration.create(connection, {
  applicationId: 'my-app',
  cwd: workspace,
  settings: frame.settings,
  // settingsParentId: 'tools', // Optional existing settings section
  defaultProvider: 'codex',
  placement: {
    provider: ['settings'],
    model: ['settings', 'chat'],
    effort: ['settings', 'chat'],
    speed: ['chat'],
    permission: ['settings', 'chat'],
  },
  recommendedModels: {
    settings: {codex: ['your-approved-model-id']},
    chat: {codex: ['your-approved-model-id']},
  },
  presets: {
    codex: [
      {model: 'your-approved-model-id', effort: 'low'},
      {model: 'your-approved-model-id', effort: 'high'},
    ],
  },
});
```

Pass `configuration` as the prop of `ConfiguredAIChat`. Its shared Frame
history keeps one entry per open conversation and supports rename, pin, archive,
restore, and removal. Removing an entry closes its native session. History
lives in memory by default. Supply `historyStorage` to load and save regular
chats with their branches and to route native sessions to the environment that
owns them. The host chooses where and how to persist the snapshot. Ephemeral
chats are excluded from these snapshots.

Set `desktopHistory.defaultShared` to choose the native environment for new
chats and `desktopHistory.userConfigurable` to expose a switch in the host's
Settings. A regular chat retains its environment across branches and reopen.
A connector with the Codex history-mutation operations can sync archive,
restore, and removal for chats created in the shared environment while the
switch is enabled.

For the unset model choice, Frame displays a provider's `defaultModel` from
the configuration catalog when supplied. It uses the session's
`resolvedModel` once the provider confirms which model a default-mode chat
started with. These labels leave the selected model unset.

Browser file attachments appear as tiles in the draft and transcript. Image
and video thumbnails are local previews. Opening a tile passes the original
file to the Universal Viewer. Native delivery still uses the host's
`prepareAttachments` hook. The Playground uses base64 to send unchanged bytes
to a Frame Server advertising `fileUploads`.

The **Ephemeral chat** control applies to a new conversation. It is available
when the backend advertises no-history sessions, currently Codex and Claude Code
in Frame Server. Those chats appear in their own section until the app closes
or reloads. Frame Server skips its history registry, and the connector requests
local transcript suppression from the provider. A running chat keeps its
original history mode.

Call `await configuration.clearEphemeralChats()` when the host's temporary
session ends to clear only ephemeral conversations and close their native
sessions. Set `ephemeral-description` to explain that lifetime in the chat.

Hosts can hide the ephemeral control with `allow-ephemeral` and independently
disable prompt editing, conversation forking, or regeneration with
`allow-message-edit`, `allow-conversation-fork`, and `allow-regeneration`.

Both roles offer **Copy message**. A session with native fork support also offers
**Edit message**, **Fork conversation here**, and **Regenerate response** where
the provider confirms a transcript boundary. Editing and regeneration keep
one history row and an independent native continuation for every message
version. Use the arrows below the edited message or regenerated reply to switch
between continuations.

The welcome screen centers the same composer used in active chats. It appears
when history is empty and when users choose **New chat**. Existing history
remains beside the composer on wide layouts. Set `welcome-messages` to one
greeting or an array to choose from at random when the view mounts. Sending the
first prompt opens a conversation using the welcome composer's choices.
The composer shows startup progress and moves to the bottom as the greeting
fades. The history toggle starts closed and keeps its state across sends.

**Show pinned conversations** groups pinned chats above **Recent** and enables
pin actions in the history list. Turning it off puts all unarchived chats in
**Recent** and retains their pins for when it is turned back on. Hosts can
disable pinning with `allowHistoryPinning: false`.

The chat uses a
compact control beside the attachment menu. Each placement array can also be
empty. Without a settings controller, the application can still supply
`defaultProvider` and provider-specific `defaults`. The backend owns which
choices are available. Model recommendations control the initial list, and
users can expand it to all approved models.

Set `discoverModelsInWorkspace: true` to request provider catalogs that require
a workspace connection before the first message. The backend still applies the
host's approved provider and model policy.

When an app enables chat controls and registers AI settings, **Show AI selector
in chat** controls whether the selector appears in the composer or its compact
attachment menu. It is on by default. New conversations continue to use the
saved defaults, and existing conversations retain their selections.

Under **AI**, each enabled provider has its own section. If the host makes Model
editable in chat, **Models shown in chat** lets users choose which approved
models that provider offers in the chat picker and its presets. The row's
**Reset Setting** action restores the app's recommendations.
A hidden model already in use stays visible as the current selection. The full
approved list remains available when setting defaults. Both preferences use the
same Frame settings storage as the defaults.

The composer's slider starts with the provider's ordered `presets`.
Each stop selects a model and effort together, with an optional `speed` tier
advertised by that model. Frame ignores unavailable stops and respects the
chat placement of each affected field. When a provider has no configured
presets, Frame can use the model's available effort levels. The labels
**Faster** and **Smarter** describe the host's ordering.

In the provider's settings, **Slider steps** is one settings field with an
editable table. Add or remove rows to set the stops from Faster to Smarter.
The model, effort, and speed columns use the choices permitted by the host
and supported by the selected model. With fewer than two usable rows, chat
opens the regular selectors. Use **Reset Setting** to restore the app's
slider.

The **Speed** row and lightning toggle use real service tiers when the backend
advertises them for the selected model. An explicit standard tier overrides
accelerated speed for the next turn. With **Provider default**, Frame leaves
the tier to the provider.

Changes to settings are used when creating new chats. After a conversation has
messages, its selector locks settings and slider stops that would require
a new provider session. The model selector remains available when the connector
can apply a different model to the next turn. Permission
changes are confirmed by the backend before appearing as active. Call
`await configuration.dispose()` when the host ends this feature.

The permission picker uses the backend's approved choices. For starting
policies, changing the selection replaces an empty native session. Start
a new chat to choose another starting policy once messages have been sent. The
AI settings page applies its default to future chats. Providers can describe
their fixed policy when they offer no starting choices.

## Contracts and snapshots

`types/chatTypes.ts` describes conversation data, ordered response parts,
interaction schemas/results, and the host responder/writer boundary.
`types/agentTypes.ts` describes provider capabilities, session configuration,
normalized events, host callbacks, and transport/framing contracts. Interfaces
and discriminated unions remain plain data; their lifecycle belongs to the
existing controllers and agent services rather than new type-wrapper classes.

`copyChatPart()` and `copyChatMessages()` live in `services/content/chatParts.ts`
with the presentation helpers that consume them. Snapshot copying recreates
message/attachment containers and nested question, choice, and answer arrays.
Browser File objects and artifact URLs retain their original identities and
host-owned resource lifetimes. Copying starts no request and loads no resource.
Public chat and agent contract names and their property shapes are unchanged.
