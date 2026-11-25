import type {Settings} from '../../../framework/settings/settings';
import type {
  AgentChatOptions,
  AgentConnection,
  AgentProvider,
  AgentSession,
} from './agentTypes';
import type {ChatPermissionMode} from './chatPermissions';
import type {ChatMessage} from './chatTypes';

/** Values managed independently by an application's placement policy. */
export type AgentConfigurationField =
  'provider' | 'model' | 'effort' | 'speed' | 'permission';

/** Controls can be presented on the settings page, beside the composer, or both. */
export type AgentConfigurationSurface = 'settings' | 'chat';

/** A backend-advertised model and its native effort choices. */
export interface AgentConfigurationModel {

  /** Stable backend model identifier. */
  id: string;

  /** Display name supplied by the backend. */
  label: string;

  /** Native effort values supported by this model. */
  efforts?: readonly string[];

  /** Requires an explicit effort when using this model. */
  effortRequired?: boolean;

  /** Model's normal selected effort, when advertised. */
  defaultEffort?: string;

  /** Native model IDs when the provider encodes effort as a model variant. */
  effortModels?: Readonly<Record<string, string>>;

  /** Standard and accelerated tiers advertised for this model. */
  speeds?: readonly AgentConfigurationSpeed[];
}

/** A backend-supported per-turn service tier. */
export interface AgentConfigurationSpeed {

  /** Native service tier identifier. */
  id: string;

  /** Display name for the tier. */
  label: string;

  /** Optional description of the tier and its usage tradeoffs. */
  description?: string;

  /** Whether the tier accelerates generation. */
  accelerated?: boolean;
}

/** One enabled backend and the configuration it can apply. */
export interface AgentConfigurationProvider {

  /** Identifier used by session/create. */
  id: AgentProvider;

  /** Models available to this host. */
  models: readonly AgentConfigurationModel[];

  /** Host requires selection of an approved model. */
  modelRequired?: boolean;

  /** Effective default model confirmed by the connector before a session starts. */
  defaultModel?: string;

  /** Whether the server accepts byte-preserving attachment uploads. */
  fileUploads?: boolean;

  /** Whether the host can open this provider without saving a session. */
  ephemeralSessions?: boolean;

  /** When a model change can take effect. */
  modelChange: 'nextTurn' | 'newSession';

  /** When an effort change can take effect. */
  effortChange: 'nextTurn' | 'newSession' | 'none';

  /** Native permission modes the host can request at session creation. */
  permissions: readonly ChatPermissionMode[];

  /** Whether a different permission policy requires another native session. */
  permissionChange?: 'idle' | 'newSession';

  /** Effective backend default after applying the host's allowlist. */
  defaultPermission?: string;

  /** Policy explanation when the backend offers no selector. */
  permissionDescription?: string;
}

/** Configuration associated with a new chat or an existing conversation. */
export interface AgentSelection {

  /** Configured backend for the conversation. */
  provider: AgentProvider;

  /** Explicit provider model, if selected. */
  model?: string;

  /** Explicit reasoning effort for the selected model. */
  effort?: string;

  /** Explicit per-turn service tier for the selected model. */
  speed?: string;

  /** Provider-native permission mode. */
  permission?: string;
}

/** One stop on a provider's Faster–Smarter slider. */
export interface AgentConfigurationPreset {

  /** Approved model identifier for this stop. */
  model: string;

  /** Native reasoning effort for this stop, or the model default if omitted. */
  effort?: string;

  /** Optional service tier override. Omit to keep the current speed where supported. */
  speed?: string;

  /** Optional short description displayed while previewing this stop. */
  label?: string;
}

/** Dimensions editable for one slider step. */
export type AgentSliderStepField = 'model' | 'effort' | 'speed';

/** Stored choice for explicitly clearing a preset's effort or speed. */
export const agentSliderDefault = '@default';

/** Stored choice for retaining the current speed at a preset step. */
export const agentSliderKeepSpeed = '@keep';

/** Whether a native conversation belongs to the app or the desktop environment. */
export type AgentHistoryMode = 'private' | 'shared';

/** A native continuation saved by the application. */
export interface SavedAgentTimeline {

  /** Provider handle used to resume this continuation after reopening. */
  session: AgentSession;

  /** Last confirmed configuration of the continuation. */
  selection: AgentSelection;

  /** Transcript for this continuation. */
  messages: ChatMessage[];

  /** Native reply boundaries keyed by local message ID. */
  turnIds: [string, string][];

  /** Version group and selected index at each branch point. */
  versions: [string, number, number][];
}

/** One retained regular chat and all of its continuations. */
export interface SavedAgentChat {

  /** Stable identifier of the application history row. */
  id: string;

  /** Name shown in the history list. */
  title: string;

  /** Time the history row was created, in milliseconds since the Unix epoch. */
  createdAt: number;

  /** Whether the chat appears in pinned history. */
  pinned: boolean;

  /** Whether the chat appears in archived history. */
  archived: boolean;

  /** Environment used by the chat and its continuations. */
  mode: AgentHistoryMode;

  /** Last known capabilities for displaying the chat after a profile change. */
  providerConfiguration?: AgentConfigurationProvider;

  /** Index of the continuation displayed when the chat is opened. */
  selected: number;

  /** All retained continuations of this chat. */
  timelines: SavedAgentTimeline[];

  /** Each group lists the currently selected continuation for every version. */
  versions: number[][];
}

/** Host-owned storage and environment routing for configured chats. */
export interface AgentHistoryStorage {

  /** Reads the app's stored chats. */
  load(): Promise<readonly SavedAgentChat[]>;

  /** Replaces the app's stored regular chats. */
  save(chats: readonly SavedAgentChat[]): Promise<void>;

  /** Connects to the environment that owns a chat's native continuation. */
  connection(mode: AgentHistoryMode): AgentConnection;
}

/** Host inputs used to mount settings and create configured sessions. */
export interface AgentConfigurationOptions extends Omit<
  AgentChatOptions,
  | 'provider'
  | 'model'
  | 'effort'
  | 'resumeId'
  | 'permissionMode'
  | 'turnConfiguration'
  | 'canSend'
> {

  /** Requests the provider catalogs that need a workspace connection before the first prompt. */
  discoverModelsInWorkspace?: boolean;

  /** Optional durable application history and native environment routing. */
  historyStorage?: AgentHistoryStorage;

  /** New-chat default and whether Settings lets users override it. */
  desktopHistory?: {
    defaultShared?: boolean;
    userConfigurable?: boolean;
    /** Lets the host disable mutations of desktop history while using desktop profiles. */
    syncDesktopChanges?: boolean;
    /** Host-enabled providers that require the shared environment. */
    sharedOnlyProviders?: readonly AgentProvider[];
  };

  /** Opt into a section of an existing Frame settings controller. */
  settings?: Settings;

  /** Optional id of an existing settings section that will contain AI. */
  settingsParentId?: string;

  /** Registration id and persistence namespace, defaulting to ai. */
  settingsId?: string;

  /** Lets users pin conversations unless the host disables it. */
  allowHistoryPinning?: boolean;

  /** Choose the visible surfaces per field. Omitted fields follow the enabled surfaces. */
  placement?: Partial<
    Record<AgentConfigurationField, readonly AgentConfigurationSurface[]>
  >;

  /** Optional initial provider, before persisted overrides. */
  defaultProvider?: AgentProvider;

  /** Optional initial selections before persisted overrides. */
  defaults?: Partial<Record<AgentProvider, Omit<AgentSelection, 'provider'>>>;

  /** Presentation-only model subsets. The full approved list remains available. */
  recommendedModels?: Partial<
    Record<
      AgentConfigurationSurface,
      Partial<Record<AgentProvider, readonly string[]>>
    >
  >;

  /** Provider-specific Faster–Smarter stops, ordered from left to right. */
  presets?: Partial<Record<AgentProvider, readonly AgentConfigurationPreset[]>>;
}

export const agentConfigurationFields = [
  'provider',
  'model',
  'effort',
  'speed',
  'permission',
] as const;

export const agentProviderLabels: Record<AgentProvider, string> = {
  codex: 'Codex',
  claude: 'Claude Code',
  gemini: 'Antigravity',
  copilot: 'GitHub Copilot',
  opencode: 'OpenCode',
};

/** Formats the provider's effort ID for display without changing the wire value. */
export function formatAgentEffort(effort: string): string {
  if (effort === 'xhigh') return 'XHigh';
  return effort.charAt(0).toUpperCase() + effort.slice(1).toLowerCase();
}
