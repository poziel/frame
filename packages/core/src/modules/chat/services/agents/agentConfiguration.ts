import {markRaw, shallowReactive, watch} from 'vue';
import {ChatHistoryController} from '../../controllers/aiChatHistory';
import type {SettingDefinition} from '../../../../framework/settings/setting';
import type {SettingsSection} from '../../../../framework/settings/settings';
import AgentDefaultControl from '../../components/configuration/AgentDefaultControl.vue';
import AgentSelectorSwitch from '../../components/configuration/AgentSelectorSwitch.vue';
import AgentModelVisibilityControl from '../../components/configuration/AgentModelVisibilityControl.vue';
import AgentSliderTable from '../../components/configuration/AgentSliderTable.vue';
import type {AgentConnection, AgentProvider} from '../../types/agentTypes';
import type {ChatAttachment, ChatMessage} from '../../types/chatTypes';
import {AgentChatSession} from './agentChatSession';
import {
  agentConfigurationFields,
  agentProviderLabels,
  agentSliderDefault,
  agentSliderKeepSpeed,
  type AgentConfigurationField,
  type AgentConfigurationModel,
  type AgentConfigurationOptions,
  type AgentConfigurationPreset,
  type AgentConfigurationProvider,
  type AgentConfigurationSurface,
  type AgentHistoryMode,
  type AgentSelection,
  type AgentSliderStepField,
  type SavedAgentChat,
} from '../../types/agentConfiguration';

/** One retained conversation with its current configuration. */
export interface ConfiguredAgentConversation {

  /** Presentation identity retained when an empty conversation changes its native session. */
  readonly viewId: string;

  /** Native session and its existing Frame chat controller. */
  readonly session: AgentChatSession;

  /** Configuration snapshot, updated only by a successful per-chat change. */
  selection: AgentSelection;

  /** Effective model reported for a session started with provider defaults. */
  resolvedModel?: string;

  /** Native storage environment originally chosen for this conversation. */
  readonly historyMode?: AgentHistoryMode;
}

interface ConversationFork {

  readonly source: ConfiguredAgentConversation;

  readonly prefix: ChatMessage[];

  readonly throughTurnId?: string;

  readonly prompt?: ChatMessage;

  readonly versionOf?: ChatMessage;
}

interface ReplyVariant {

  timeline: ConfiguredAgentConversation;
}

interface ReplyPosition {

  readonly versions: ReplyVariant[];

  readonly index: number;
}

/** Owns opt-in AI defaults and the configured conversations for a single host. */
export class AgentConfiguration {

  /** Shared Frame history for the native sessions opened by this configuration. */
  readonly history: ChatHistoryController;

  /** Releases subscriptions that align the native sessions with history rows. */
  private readonly stopHistoryWatch: () => void;

  /** Native sessions being closed after a history row was removed. */
  private readonly closing = new Set<Promise<void>>();

  /** Stops the automatic snapshot writer before the view is disposed. */
  private stopPersistence?: () => void;

  /** Releases the subscription for hosts with profile-specific catalogs. */
  private stopCatalogWatch?: () => void;

  /** Serializes writes so the backing file always ends at the latest snapshot. */
  private saving = Promise.resolve();

  /** Serializes provider mutations for a shared desktop history. */
  private syncing = Promise.resolve();

  /** Native timelines retained behind a single conversation history row. */
  private readonly timelines = new Map<
    string,
    Set<ConfiguredAgentConversation>
  >();

  /** Version navigation keyed by message identity on each native timeline. */
  private readonly replies = new WeakMap<
    ConfiguredAgentConversation,
    Map<string, ReplyPosition>
  >();

  /** Capabilities and approved choices received from the trusted backend. */
  private readonly catalog: AgentConfigurationProvider[];

  /** Capabilities retained for chats whose provider is outside the current catalog. */
  private readonly savedProviders = new Map<
    AgentProvider,
    AgentConfigurationProvider
  >();

  /** Reactive presentation and retained native conversations. */
  readonly state = shallowReactive({
    conversations: [] as readonly ConfiguredAgentConversation[],
    active: undefined as ConfiguredAgentConversation | undefined,
    proposal: undefined as AgentSelection | undefined,
    pending: false,
    error: '',
  });

  /** Backend shared by the application's chats. */
  private readonly connection: AgentConnection;

  /** Application-owned settings and session wiring. */
  private readonly options: AgentConfigurationOptions;

  /** Default values for hosts without a persistent settings controller. */
  private readonly localDefaults = shallowReactive<Record<string, string>>({});

  /** Releases this feature's settings registration. */
  private unregister?: () => void;

  /** Prevents late session creation from attaching to a disposed owner. */
  private disposed = false;

  /** An in-flight opening, including any native cleanup for a late session. */
  private opening?: {done: Promise<boolean>; ephemeral: boolean};

  /** Invalidates ephemeral openings when the host ends the current temporary session. */
  private ephemeralGeneration = 0;

  /** Shared completion for repeated disposal calls. */
  private disposal?: Promise<void>;

  /** Namespace used for storage and registration. */
  private readonly settingsId: string;

  /** Captures one advertised host catalog and registers its requested settings page. */
  private constructor(
    connection: AgentConnection,
    options: AgentConfigurationOptions,
    providers: readonly AgentConfigurationProvider[]
  ) {
    this.connection = connection;
    this.options = options;
    this.catalog = shallowReactive(this.normalizeCatalog(providers));
    this.settingsId = options.settingsId ?? 'ai';
    this.history = markRaw(
      new ChatHistoryController({
        applicationId: options.applicationId,
      })
    );
    const stopSelection = watch(
      this.history.activeId,
      (id) => {
        this.state.active = this.state.conversations.find(
          ({viewId}) => viewId === id
        );
        this.state.proposal = undefined;
        this.state.error = '';
      },
      {flush: 'sync'}
    );
    const stopRemoval = watch(
      this.history.conversations,
      (current, previous) => {
        const retained = new Set(current.map(({id}) => id));
        for (const {id} of previous) {
          if (!retained.has(id)) this.releaseHistorySession(id);
        }
      },
      {flush: 'sync'}
    );
    const stopArchive = watch(
      () =>
        this.history.conversations.value.map(({id, archived}) => ({
          id,
          archived,
        })),
      (current, previous) => {
        const archives = new Map(
          previous.map(({id, archived}) => [id, archived])
        );
        for (const {id, archived} of current) {
          if (archives.has(id) && archives.get(id) !== archived)
            this.syncDesktopHistory(id, archived ? 'archive' : 'unarchive');
        }
      },
      {flush: 'sync'}
    );
    this.stopHistoryWatch = () => {
      stopSelection();
      stopRemoval();
      stopArchive();
    };
    this.registerSettings();
    this.migrateSliderSettings();
    if (options.historyStorage && options.desktopHistory?.sharedOnlyProviders) {
      this.stopCatalogWatch = watch(
        () => this.shareDesktopHistory,
        (shared) => void this.refreshHistoryCatalog(shared)
      );
    }
  }

  /** Advertised providers, including models learned from a live Gemini session. */
  get providers(): readonly AgentConfigurationProvider[] {
    return this.catalog;
  }

  /** Includes shared-only providers so the picker can explain their availability. */
  get providerChoices(): readonly AgentProvider[] {
    return [
      ...new Set([
        ...this.providers.map(({id}) => id),
        ...(this.options.desktopHistory?.sharedOnlyProviders ?? []),
      ]),
    ].filter((id) => this.isProviderEnabled(id));
  }

  /** Whether the user allows this host-approved provider in new chats. */
  isProviderEnabled(id: AgentProvider): boolean {
    return (
      this.options.settings?.get(this.settingsId + '.' + id + '.enabled')
        ?.value !== false
    );
  }

  /** Whether any enabled provider can start a new chat. */
  get hasAvailableProvider(): boolean {
    return this.providers.some(({id}) => !this.providerUnavailableReason(id));
  }

  /** Reports why a listed provider cannot start a chat in the current environment. */
  providerUnavailableReason(id: AgentProvider): string | undefined {
    if (!this.isProviderEnabled(id))
      return 'Enable ' + agentProviderLabels[id] + ' in Settings → AI';
    if (this.options.desktopHistory?.sharedOnlyProviders?.includes(id)) {
      if (!this.shareDesktopHistory)
        return 'Requires desktop sharing in Settings → AI';
      if (!this.catalog.some((provider) => provider.id === id))
        return 'Waiting for the shared provider catalog';
    }
  }

  /** Reloads native capabilities after an explicit change to desktop sharing. */
  private async refreshHistoryCatalog(shared: boolean): Promise<void> {
    const storage = this.options.historyStorage;
    if (!storage) return;
    if (this.state.error === 'Could not load providers for this history mode.')
      this.state.error = '';
    try {
      const providers = await AgentConfiguration.requestCatalog(
        storage.connection(shared ? 'shared' : 'private'),
        this.options
      );
      if (this.disposed || this.shareDesktopHistory !== shared) return;
      if (!providers.length) throw new Error('No AI providers are enabled.');
      for (const provider of this.catalog)
        this.savedProviders.set(provider.id, provider);
      this.catalog.splice(
        0,
        this.catalog.length,
        ...this.normalizeCatalog(providers)
      );
      this.unregister?.();
      this.registerSettings();
      this.migrateSliderSettings();
    } catch {
      if (!this.disposed && this.shareDesktopHistory === shared)
        this.state.error = 'Could not load providers for this history mode.';
    }
  }

  /** Presents Gemini effort variants as options on their model family. */
  private normalizeCatalog(
    providers: readonly AgentConfigurationProvider[]
  ): AgentConfigurationProvider[] {
    return providers.map((provider) =>
      provider.id === 'gemini' &&
      !provider.modelRequired &&
      provider.models.length
        ? {
            ...provider,
            models: this.groupGeminiModels(provider.models),
            effortChange: 'newSession',
          }
        : provider
    );
  }

  /** Shows the selector when the host allows a chat field and the user leaves it enabled. */
  get showChatSelector(): boolean {
    return (
      agentConfigurationFields.some((field) => this.visible(field, 'chat')) &&
      this.options.settings?.get(this.settingsId + '.showChatSelector')
        ?.value !== false
    );
  }

  /** Enables pinning when both the host and the user's settings allow it. */
  get allowHistoryPinning(): boolean {
    return (
      this.options.allowHistoryPinning !== false &&
      this.options.settings?.get(this.settingsId + '.showPinnedConversations')
        ?.value !== false
    );
  }

  /** Requests a host-approved catalog and mounts the configured settings contribution. */
  static async create(
    connection: AgentConnection,
    options: AgentConfigurationOptions
  ): Promise<AgentConfiguration> {
    const catalog = await AgentConfiguration.requestCatalog(
      connection,
      options
    );
    if (!catalog.length) throw new Error('No AI providers are enabled.');
    await options.settings?.load();
    const configuration = markRaw(
      new AgentConfiguration(connection, options, catalog)
    );
    try {
      await configuration.loadHistory();
      return configuration;
    } catch (error) {
      await configuration.dispose();
      throw error;
    }
  }

  /** Requests the provider capabilities for the supplied host connection. */
  private static requestCatalog(
    connection: AgentConnection,
    options: AgentConfigurationOptions
  ) {
    return connection.request<AgentConfigurationProvider[]>(
      'configuration/list',
      {
        applicationId: options.applicationId,
        ...(options.discoverModelsInWorkspace
          ? {catalogWorkspace: options.cwd}
          : {}),
      }
    );
  }

  /** Whether new regular chats use the desktop agent's shared environment. */
  get shareDesktopHistory(): boolean {
    const policy = this.options.desktopHistory;
    if (!this.options.historyStorage || !policy) return false;
    const setting = policy.userConfigurable
      ? this.options.settings?.get(this.settingsId + '.shareDesktopHistory')
          ?.value
      : undefined;
    return typeof setting === 'boolean'
      ? setting
      : policy.defaultShared === true;
  }

  /** Restores local transcripts and subscribes to changes in regular history. */
  private async loadHistory(): Promise<void> {
    const storage = this.options.historyStorage;
    if (!storage) return;
    for (const saved of [...(await storage.load())].reverse()) {
      if (
        !saved.timelines.length ||
        saved.timelines.some(({session}) => session.ephemeral)
      )
        continue;
      if (saved.providerConfiguration)
        this.savedProviders.set(
          saved.providerConfiguration.id,
          saved.providerConfiguration
        );
      const timelines = saved.timelines.map(
        ({session, selection, messages, turnIds}) => {
          const provider = this.findProvider(selection.provider);
          const effortModels = provider?.models.find(
            ({id}) => id === selection.model
          )?.effortModels;
          const entry: ConfiguredAgentConversation = shallowReactive({
            viewId: saved.id,
            historyMode: saved.mode,
            selection,
            resolvedModel: session.resolvedModel,
            session: markRaw(
              AgentChatSession.restore(
                storage.connection(saved.mode),
                session,
                {
                  applicationId: this.options.applicationId,
                  cwd: this.options.cwd,
                  provider: selection.provider,
                  model:
                    effortModels?.[selection.effort ?? ''] ?? selection.model,
                  effort:
                    provider?.effortChange === 'newSession' && !effortModels
                      ? selection.effort
                      : undefined,
                  permissionMode: selection.permission,
                  prepareAttachments: this.options.prepareAttachments,
                  resolveArtifact: this.options.resolveArtifact,
                  onMetadata: this.options.onMetadata,
                  canSend: () => !this.disposed && !this.state.pending,
                  turnConfiguration: () => this.turnSelection(entry),
                },
                messages,
                turnIds
              )
            ),
          });
          return entry;
        }
      );
      const groups = saved.versions.map((group) =>
        shallowReactive(group.map((index) => ({timeline: timelines[index]!})))
      );
      saved.timelines.forEach(({versions}, index) => {
        for (const [message, group, position] of versions)
          this.replyPositions(timelines[index]!).set(message, {
            versions: groups[group]!,
            index: position,
          });
      });
      const selected = timelines[saved.selected] ?? timelines[0]!;
      this.timelines.set(saved.id, new Set(timelines));
      this.state.conversations = [selected, ...this.state.conversations];
      this.history.adopt(
        saved.id,
        selected.session.chat,
        saved.title,
        this.options.applicationId,
        false,
        saved
      );
    }
    this.history.clearSelection();
    this.stopPersistence = watch(
      () => this.historySnapshot(),
      (snapshot) => {
        this.saving = this.saving
          .then(() => storage.save(snapshot))
          .catch(() => {
            this.state.error = 'Could not save AI conversation history.';
          });
      },
      {flush: 'post'}
    );
  }

  /** Serializes regular history and the current continuation of every version group. */
  private historySnapshot(): SavedAgentChat[] {
    return this.history.conversations.value.flatMap((row) => {
      const active = this.state.conversations.find(
        ({viewId}) => viewId === row.id
      );
      if (row.ephemeral || !active?.historyMode) return [];
      const timelines = [...(this.timelines.get(row.id) ?? [active])];
      const groups = new Map<ReplyVariant[], number>();
      const saved = timelines.map(({session, selection}, index) => {
        const messages = session.chat.state.messages
          .filter(({status}) => status !== 'pending')
          .map((message) => ({
            ...message,
            parts: JSON.parse(
              JSON.stringify(message.parts)
            ) as ChatMessage['parts'],
            attachments: message.attachments.map((attachment) => ({
              ...attachment,
              files: attachment.files?.slice(),
            })),
          }));
        const turnIds = messages.flatMap(({id}): [string, string][] => {
          const turn = session.providerTurnId(id);
          return turn ? [[id, turn]] : [];
        });
        const versions = [...(this.replies.get(timelines[index]!) ?? [])].map(
          ([id, {versions, index: position}]): [string, number, number] => {
            if (!groups.has(versions)) groups.set(versions, groups.size);
            return [id, groups.get(versions)!, position];
          }
        );
        return {
          session: {...session.session},
          selection: {...selection},
          messages,
          turnIds,
          versions,
        };
      });
      return [
        {
          id: row.id,
          title: row.title,
          createdAt: row.createdAt,
          pinned: row.pinned,
          archived: row.archived,
          mode: active.historyMode,
          providerConfiguration: this.findProvider(active.selection.provider),
          selected: timelines.indexOf(active),
          timelines: saved,
          versions: [...groups.keys()].map((versions) =>
            versions.map(({timeline}) => timelines.indexOf(timeline))
          ),
        },
      ];
    });
  }

  /** Applies the configured selection to a provider that accepts per-turn changes. */
  private turnSelection(entry: ConfiguredAgentConversation) {
    const {selection} = entry;
    const provider = this.findProvider(selection.provider);
    return provider?.modelChange === 'nextTurn'
      ? {
          model: selection.model,
          speed: selection.speed,
          effort:
            provider.effortChange === 'nextTurn' ? selection.effort : undefined,
        }
      : {};
  }

  /** Reports visibility independently for each field and surface. */
  visible(
    field: AgentConfigurationField,
    surface: AgentConfigurationSurface
  ): boolean {
    return (
      this.options.placement?.[field]?.includes(surface) ??
      (surface === 'chat' || !!this.options.settings)
    );
  }

  /** Looks up capability information for an enabled provider. */
  provider(id: AgentProvider): AgentConfigurationProvider {
    const provider = this.findProvider(id);
    if (!provider) throw new Error('This AI provider is unavailable.');
    return provider;
  }

  /** Prefers current capabilities and keeps saved chats usable after switching profiles. */
  private findProvider(
    id: AgentProvider
  ): AgentConfigurationProvider | undefined {
    return (
      this.catalog.find((provider) => provider.id === id) ??
      this.savedProviders.get(id)
    );
  }

  /** Finds the optional curated subset without altering the authorized model list. */
  recommended(provider: AgentProvider, surface: AgentConfigurationSurface) {
    return this.options.recommendedModels?.[surface]?.[provider];
  }

  /** Returns excluded models, or undefined when the provider uses its recommended list. */
  hiddenChatModels(provider: AgentProvider): ReadonlySet<string> | undefined {
    const saved = this.read(provider + '.hiddenChatModels');
    if (!saved) return;
    try {
      const ids: unknown = JSON.parse(saved);
      if (Array.isArray(ids))
        return new Set(
          ids.filter((id): id is string => typeof id === 'string')
        );
    } catch {
      // Ignore malformed overrides from the settings file.
    }
  }

  /** Encodes checked models while retaining exclusions for temporarily unavailable models. */
  chatModelVisibilityValue(
    provider: AgentProvider,
    ids: readonly string[]
  ): string {
    const visible = new Set(ids);
    const hidden = new Set(this.hiddenChatModels(provider));
    for (const {id} of this.provider(provider).models) {
      if (visible.has(id)) hidden.delete(id);
      else hidden.add(id);
    }
    return JSON.stringify([...hidden].sort());
  }

  /** Provides the saved rows, or the app's starting ladder, for the settings table. */
  sliderSteps(provider: AgentProvider): readonly AgentConfigurationPreset[] {
    return (
      this.readSliderSteps(provider) ??
      this.basePresets(this.defaults(provider))
    );
  }

  /** Returns a table override; an empty table is a deliberate choice. */
  private readSliderSteps(
    provider: AgentProvider
  ): AgentConfigurationPreset[] | undefined {
    const raw = this.read(provider + '.slider');
    if (!raw) return;
    try {
      const rows: unknown = JSON.parse(raw);
      if (!Array.isArray(rows)) return;
      return rows.flatMap((row: unknown) => {
        if (
          !row ||
          typeof row !== 'object' ||
          !('model' in row) ||
          typeof row.model !== 'string' ||
          !row.model
        )
          return [];
        return [
          {
            model: row.model,
            effort:
              'effort' in row && typeof row.effort === 'string'
                ? row.effort
                : undefined,
            speed:
              'speed' in row && typeof row.speed === 'string'
                ? row.speed
                : undefined,
            label:
              'label' in row && typeof row.label === 'string'
                ? row.label
                : undefined,
          },
        ];
      });
    } catch {
      // Ignore malformed overrides in the settings JSON.
    }
  }

  /** Resolves one saved step against the provider catalog and app defaults. */
  private legacySliderStep(
    provider: AgentProvider,
    index: number
  ): AgentConfigurationPreset | undefined {
    const defaults = this.defaults(provider);
    const catalog = this.provider(provider);
    const initial = this.basePresets(defaults)[index];
    const savedModel = this.read(this.sliderKey(provider, index, 'model'));
    const model = [
      savedModel,
      initial?.model,
      defaults.model,
      catalog.models[0]?.id,
    ]
      .map((id) => catalog.models.find((entry) => entry.id === id))
      .find((entry) => entry !== undefined);
    if (!model) return;

    const sameModel = initial?.model === model.id;
    const effort = this.read(
      this.sliderKey(provider, index, 'effort'),
      sameModel ? initial?.effort : undefined
    );
    const speed =
      this.read(this.sliderKey(provider, index, 'speed')) ??
      (sameModel ? initial?.speed : undefined);
    return {
      model: model.id,
      effort:
        catalog.effortChange !== 'none' &&
        effort &&
        model.efforts?.includes(effort)
          ? effort
          : undefined,
      speed:
        speed === agentSliderDefault || speed === ''
          ? ''
          : speed &&
              speed !== agentSliderKeepSpeed &&
              model.speeds?.some(({id}) => id === speed)
            ? speed
            : undefined,
      label: sameModel ? initial?.label : undefined,
    };
  }

  /** Returns usable slider stops for the current chat under its placement policy. */
  presets(selection: AgentSelection): readonly AgentConfigurationPreset[] {
    const provider = this.provider(selection.provider);
    const hidden = this.hiddenChatModels(provider.id);
    const presets =
      this.readSliderSteps(provider.id) ?? this.basePresets(selection);
    return presets.filter((preset) => {
      if (preset.model !== selection.model && !this.visible('model', 'chat'))
        return false;
      if (preset.model !== selection.model && hidden?.has(preset.model))
        return false;
      const chosen = provider.models.find((item) => item.id === preset.model);
      if (!chosen) return false;
      const next = this.presetSelection(selection, preset);
      if (
        (!this.visible('effort', 'chat') && next.effort !== selection.effort) ||
        (!this.visible('speed', 'chat') && next.speed !== selection.speed)
      )
        return false;
      return (
        (!preset.speed || chosen.speeds?.some(({id}) => id === preset.speed)) &&
        (!preset.effort ||
          (provider.effortChange !== 'none' &&
            chosen.efforts?.includes(preset.effort)))
      );
    });
  }

  /** Resolves the app's presets or the selected model's built-in effort ladder. */
  private basePresets(
    selection: AgentSelection
  ): readonly AgentConfigurationPreset[] {
    const provider = this.provider(selection.provider);
    const model =
      provider.models.find((item) => item.id === selection.model) ??
      provider.models.find((item) => item.efforts?.length);
    return (
      this.options.presets?.[provider.id] ??
      model?.efforts?.map((effort) => ({model: model.id, effort})) ??
      []
    );
  }

  /** Reads a bounded count while treating the reset value as automatic. */
  private savedSliderCount(provider: AgentProvider): number | undefined {
    const value = this.options.settings?.get(
      this.settingsId + '.' + provider + '.sliderSteps'
    )?.value;
    if (typeof value === 'number' && value >= 0)
      return Math.min(this.sliderLimit(provider), Math.floor(value));
  }

  /** Allows at least ten steps without limiting longer host-defined ladders. */
  private sliderLimit(provider: AgentProvider): number {
    return Math.max(
      10,
      this.options.presets?.[provider]?.length ?? 0,
      ...this.provider(provider).models.map(({efforts}) => efforts?.length ?? 0)
    );
  }

  /** Builds the persisted key for a stable step slot. */
  private sliderKey(
    provider: AgentProvider,
    index: number,
    field: AgentSliderStepField
  ): string {
    return provider + '.slider.' + (index + 1) + '.' + field;
  }

  /** Resolves the effective selection for displaying or applying a preset. */
  presetSelection(
    selection: AgentSelection,
    preset: AgentConfigurationPreset
  ): AgentSelection {
    return this.normalize({
      ...selection,
      model: preset.model,
      effort: preset.effort,
      speed: preset.speed ?? selection.speed,
    });
  }

  /** Reads and validates effective defaults, including restored settings values. */
  defaults(provider?: AgentProvider): AgentSelection {
    const fallback = this.options.defaultProvider ?? this.providers[0].id;
    const selected = provider ?? this.read('provider', fallback);
    const available = this.providers.filter(
      ({id}) => !this.providerUnavailableReason(id)
    );
    const entry =
      (provider && this.providers.find(({id}) => id === provider)) ||
      (available.find((item) => item.id === selected) ??
        available.find((item) => item.id === fallback) ??
        available[0] ??
        this.providers[0]);
    const initial = this.options.defaults?.[entry.id];
    return this.normalize({
      provider: entry.id,
      model: this.read(this.key(entry.id, 'model'), initial?.model),
      effort: this.read(this.key(entry.id, 'effort'), initial?.effort),
      speed: this.read(this.key(entry.id, 'speed'), initial?.speed),
      permission: this.read(
        this.key(entry.id, 'permission'),
        initial?.permission
      ),
    });
  }

  /** Updates only the application defaults used by future conversations. */
  setDefault(field: AgentConfigurationField, value: string): void {
    const current = this.defaults();
    const next = this.resolveSelection(current, field, value);
    if (!next) return;
    if (field === 'provider') {
      this.write('provider', next.provider);
      return;
    }
    this.write(this.key(next.provider, field), next[field] ?? '');
    if (field === 'model' && this.visible('effort', 'settings'))
      this.write(this.key(next.provider, 'effort'), next.effort ?? '');
    if (field === 'model' && this.visible('speed', 'settings'))
      this.write(this.key(next.provider, 'speed'), next.speed ?? '');
  }

  /** Creates a native conversation unless cancelled before the session is adopted. */
  async createChat(
    selection = this.defaults(),
    signal?: AbortSignal,
    ephemeral = false
  ): Promise<boolean> {
    if (this.disposed || this.state.pending || signal?.aborted) return false;
    if (ephemeral && !this.provider(selection.provider).ephemeralSessions) {
      this.state.error =
        'This provider does not support ephemeral conversations.';
      return false;
    }
    return this.open(selection, undefined, signal, ephemeral);
  }

  /** Whether a message has a safe native history boundary for the requested operation. */
  canBranch(message: ChatMessage, mode: 'fork' | 'edit' | 'retry'): boolean {
    return !!this.branchPoint(message, mode);
  }

  /** Forks a reply or opens an editable copy of a user prompt on a new history row. */
  async forkMessage(
    message: ChatMessage,
    mode: 'fork' | 'edit'
  ): Promise<boolean> {
    if (this.state.pending || this.state.active?.session.chat.state.busy)
      return false;
    const branch = this.branchPoint(message, mode);
    return (
      !!branch &&
      this.open(branch.source.selection, undefined, undefined, false, branch)
    );
  }

  /** Generates another reply on its own native timeline under the same history row. */
  async retryMessage(message: ChatMessage): Promise<void> {
    await this.sendVersion(this.branchPoint(message, 'retry'));
  }

  /** Sends an edited user prompt with its own continuation under the same history row. */
  async editMessage(
    message: ChatMessage,
    draft: {text: string; attachments: ChatAttachment[]}
  ): Promise<void> {
    const branch = this.branchPoint(message, 'edit');
    if (branch && (draft.text.trim() || draft.attachments.length))
      await this.sendVersion({...branch, versionOf: message}, draft);
  }

  /** Sends an alternate prompt or reply and registers the new message for navigation. */
  private async sendVersion(
    branch: ConversationFork | undefined,
    draft?: {text: string; attachments: ChatAttachment[]}
  ): Promise<void> {
    if (this.state.pending || this.state.active?.session.chat.state.busy)
      return;
    const message = branch?.versionOf;
    if (
      !branch ||
      !message ||
      !(await this.open(
        branch.source.selection,
        undefined,
        undefined,
        false,
        branch
      ))
    )
      return;
    const target = this.state.active;
    if (!target || target === branch.source) return;
    const chat = target.session.chat;
    if (draft) {
      chat.state.draft = draft.text;
      chat.state.attachments = draft.attachments.slice();
    }
    const sending = chat.send();
    const offset = message.role === 'assistant' ? 1 : 0;
    const version = chat.state.messages[branch.prefix.length + offset];
    if (version?.role === message.role) {
      const original = this.replyPositions(branch.source);
      const positions = this.replyPositions(target);
      const prompt = chat.state.messages[branch.prefix.length];
      // Retrying a reply resends the same prompt with a new local message ID.
      if (
        message.role === 'assistant' &&
        branch.prompt &&
        prompt?.role === 'user'
      ) {
        const promptPosition = original.get(branch.prompt.id);
        if (promptPosition) {
          positions.set(prompt.id, promptPosition);
          promptPosition.versions[promptPosition.index] = {timeline: target};
        }
      }
      const position = original.get(message.id);
      const versions =
        position?.versions ??
        shallowReactive<ReplyVariant[]>([{timeline: branch.source}]);
      if (!position) original.set(message.id, {versions, index: 0});
      const next = {versions, index: versions.length};
      versions.push({timeline: target});
      positions.set(version.id, next);
    } else {
      this.activateTimeline(branch.source);
      this.timelines.get(target.viewId)?.delete(target);
      await target.session.dispose();
    }
    await sending;
  }

  /** Returns the selected message version and the number of available continuations. */
  replyVersion(messageId: string): {index: number; count: number} | undefined {
    const active = this.state.active;
    const position = active && this.replies.get(active)?.get(messageId);
    if (position)
      return {index: position.index, count: position.versions.length};
  }

  /** Restores the native continuation attached to the adjacent message version. */
  selectReplyVersion(messageId: string, index: number): void {
    const active = this.state.active;
    if (!active || this.state.pending || active.session.chat.state.busy) return;
    const target = this.replies.get(active)?.get(messageId)?.versions[
      index
    ]?.timeline;
    if (target && target !== active) this.activateTimeline(target);
  }

  /** Locates the last acknowledged turn before the requested message boundary. */
  private branchPoint(
    message: ChatMessage,
    mode: 'fork' | 'edit' | 'retry'
  ): ConversationFork | undefined {
    const source = this.state.active;
    if (!source?.session.session.canFork || source.session.session.ephemeral)
      return;
    const messages = source.session.chat.state.messages;
    const index = messages.findIndex(({id}) => id === message.id);
    if (
      index < 0 ||
      message.status !== 'complete' ||
      message.role !== (mode === 'edit' ? 'user' : 'assistant')
    )
      return;
    const prompt =
      mode === 'edit'
        ? message
        : mode === 'retry'
          ? messages[index - 1]
          : undefined;
    if (mode === 'retry' && prompt?.role !== 'user') return;
    const prefix = messages.slice(
      0,
      mode === 'fork' ? index + 1 : mode === 'edit' ? index : index - 1
    );
    const last = prefix[prefix.length - 1];
    const throughTurnId = last && source.session.providerTurnId(last.id);
    if (last && (last.status !== 'complete' || !throughTurnId)) return;
    return {
      source,
      prefix,
      throughTurnId,
      prompt,
      versionOf: mode === 'retry' ? message : undefined,
    };
  }

  /** Stores version groups independently of the active transcript shown in the UI. */
  private replyPositions(
    timeline: ConfiguredAgentConversation
  ): Map<string, ReplyPosition> {
    let positions = this.replies.get(timeline);
    if (!positions) {
      positions = shallowReactive(new Map<string, ReplyPosition>());
      this.replies.set(timeline, positions);
    }
    return positions;
  }

  /** Swaps controllers without disposing retained native continuations. */
  private activateTimeline(target: ConfiguredAgentConversation): boolean {
    if (!this.history.replaceChat(target.viewId, target.session.chat, false))
      return false;
    this.state.conversations = this.state.conversations.map((entry) =>
      entry.viewId === target.viewId ? target : entry
    );
    this.state.active = target;
    for (const {versions, index} of this.replyPositions(target).values())
      versions[index] = {timeline: target};
    return true;
  }

  /** Restores a retained conversation without changing its native session. */
  selectChat(id: string): void {
    if (this.disposed || this.state.pending) return;
    const target = this.state.conversations.find(
      (entry) => entry.session.session.sessionId === id
    );
    if (target && this.history.select(target.viewId)) {
      this.state.proposal = undefined;
      this.state.error = '';
    }
  }

  /** Applies an idle change or offers a fresh conversation when history already exists. */
  async select(field: AgentConfigurationField, value: string): Promise<void> {
    const entry = this.state.active;
    if (
      !entry ||
      this.disposed ||
      this.state.pending ||
      entry.session.chat.state.busy ||
      entry.session.chat.permissions?.state.pending
    )
      return;
    const next = this.resolveSelection(entry.selection, field, value);
    if (!next || next[field] === entry.selection[field]) return;
    this.state.error = '';
    this.state.proposal = undefined;
    if (
      field === 'permission' &&
      this.provider(next.provider).permissionChange !== 'newSession'
    ) {
      const permissions = entry.session.chat.permissions;
      if (!permissions || !(await permissions.select(value))) {
        this.state.error =
          permissions?.state.error ?? 'This permission cannot be applied.';
        return;
      }
      entry.selection = next;
      return;
    }

    await this.applySelection(entry, next);
  }

  /** Applies both values together so a slider stop can replace at most one session. */
  async selectPreset(index: number): Promise<void> {
    const entry = this.state.active;
    if (
      !entry ||
      this.disposed ||
      this.state.pending ||
      entry.session.chat.state.busy ||
      entry.session.chat.permissions?.state.pending
    )
      return;
    const preset = this.presets(entry.selection)[index];
    if (!preset) return;
    const next = this.presetSelection(entry.selection, preset);
    if (
      next.model === entry.selection.model &&
      next.effort === entry.selection.effort &&
      next.speed === entry.selection.speed
    )
      return;
    this.state.error = '';
    this.state.proposal = undefined;
    await this.applySelection(entry, next);
  }

  /** Applies a complete selection through the same session transition for both controls. */
  private async applySelection(
    entry: ConfiguredAgentConversation,
    next: AgentSelection
  ): Promise<void> {
    if (!this.requiresNewSession(entry.selection, next)) {
      entry.selection = next;
      return;
    }
    if (entry.session.chat.state.messages.length) {
      this.state.proposal = next;
      return;
    }
    await this.open(next, entry);
  }

  /** Whether a selection would replace the native session instead of editing it. */
  requiresNewSession(current: AgentSelection, next: AgentSelection): boolean {
    const provider = this.provider(next.provider);
    return (
      next.provider !== current.provider ||
      (next.permission !== current.permission &&
        provider.permissionChange === 'newSession') ||
      (next.model !== current.model &&
        (!next.model || provider.modelChange === 'newSession')) ||
      (next.effort !== current.effort && provider.effortChange === 'newSession')
    );
  }

  /** Starts a new conversation while retaining the source session and transcript. */
  async confirmNewChat(): Promise<void> {
    const proposal = this.state.proposal;
    if (
      proposal &&
      (await this.createChat(
        proposal,
        undefined,
        this.state.active?.session.session.ephemeral
      ))
    )
      this.state.proposal = undefined;
  }

  /** Keeps the current conversation and its configuration. */
  cancelNewChat(): void {
    this.state.proposal = undefined;
  }

  /** Ends the host's ephemeral session and waits for its native conversations to close. */
  async clearEphemeralChats(): Promise<void> {
    ++this.ephemeralGeneration;
    const opening = this.opening?.ephemeral ? this.opening.done : undefined;
    for (const {viewId, session} of this.state.conversations) {
      if (session.session.ephemeral) this.history.remove(viewId);
    }
    await Promise.all([opening, ...this.closing]);
  }

  /** Releases registered settings and all conversations owned by this feature. */
  dispose(): Promise<void> {
    if (this.disposal) return this.disposal;
    this.disposed = true;
    this.stopHistoryWatch();
    this.stopPersistence?.();
    this.stopCatalogWatch?.();
    const entries = new Set([
      ...this.state.conversations,
      ...[...this.timelines.values()].flatMap((items) => [...items]),
    ]);
    this.timelines.clear();
    const pending = this.opening?.done;
    this.disposal = Promise.resolve().then(async () => {
      const results = await Promise.allSettled([
        pending,
        this.saving,
        this.syncing,
        ...this.closing,
        ...Array.from(entries, (entry) => entry.session.dispose()),
      ]);
      const failure = results.find((result) => result.status === 'rejected');
      if (failure) throw failure.reason;
    });
    this.unregister?.();
    this.history.dispose();
    this.state.conversations = [];
    this.state.active = undefined;
    this.state.proposal = undefined;
    return this.disposal;
  }

  /** Queues a provider action for the Codex continuations originally opened in shared mode. */
  private syncDesktopHistory(
    id: string,
    action: 'archive' | 'unarchive' | 'delete'
  ): void {
    const storage = this.options.historyStorage;
    const entry = this.state.conversations.find(({viewId}) => viewId === id);
    if (
      !storage ||
      !this.shareDesktopHistory ||
      this.options.desktopHistory?.syncDesktopChanges === false ||
      entry?.historyMode !== 'shared'
    )
      return;
    const sessions = [...(this.timelines.get(id) ?? [entry])]
      .map(({session}) => session)
      .filter(
        ({session}) => session.provider === 'codex' && !session.ephemeral
      );
    if (!sessions.length) return;
    this.syncing = this.syncing
      .then(async () => {
        const connection = storage.connection('shared');
        for (const session of sessions) {
          if (action !== 'unarchive') await session.suspend();
          await connection.request('session/' + action, {
            applicationId: this.options.applicationId,
            provider: 'codex',
            providerSessionId: session.session.providerSessionId,
          });
        }
      })
      .catch(() => {
        this.state.error =
          'Could not sync this history change to Codex Desktop.';
      });
  }

  /** Closes the provider session when the shared history removes its local row. */
  private releaseHistorySession(id: string): void {
    const entry = this.state.conversations.find(({viewId}) => viewId === id);
    if (!entry) return;
    this.syncDesktopHistory(id, 'delete');
    this.state.conversations = this.state.conversations.filter(
      (item) => item !== entry
    );
    const timelines = this.timelines.get(id) ?? new Set([entry]);
    this.timelines.delete(id);
    const closing = this.syncing
      .then(() =>
        Promise.allSettled(
          Array.from(timelines, ({session}) => session.dispose())
        )
      )
      .then((results) => {
        if (!this.disposed && results.some(({status}) => status === 'rejected'))
          this.state.error = 'A removed AI session could not be closed.';
      })
      .finally(() => this.closing.delete(closing));
    this.closing.add(closing);
  }

  /** Tracks native creation until any replacement or shutdown cleanup has finished. */
  private open(
    selection: AgentSelection,
    previous?: ConfiguredAgentConversation,
    signal?: AbortSignal,
    ephemeral = previous?.session.session.ephemeral ?? false,
    branch?: ConversationFork
  ): Promise<boolean> {
    const generation = this.ephemeralGeneration;
    const isCurrent = () =>
      !this.disposed &&
      !signal?.aborted &&
      (!ephemeral || generation === this.ephemeralGeneration);
    const opening = Promise.resolve()
      .then(() =>
        isCurrent()
          ? this.openSession(selection, previous, isCurrent, ephemeral, branch)
          : false
      )
      .finally(() => {
        this.opening = undefined;
        this.state.pending = false;
      });
    this.opening = {done: opening, ephemeral};
    this.state.pending = true;
    return opening;
  }

  /** Creates a native chat and commits replacement only when the backend accepts it. */
  private async openSession(
    selection: AgentSelection,
    previous: ConfiguredAgentConversation | undefined,
    isCurrent: () => boolean,
    ephemeral = false,
    branch?: ConversationFork
  ): Promise<boolean> {
    const unavailable = this.providerUnavailableReason(selection.provider);
    if (!previous && !branch && unavailable) {
      this.state.error = unavailable + '.';
      return false;
    }
    const initial = this.normalize(selection);
    const provider = this.provider(initial.provider);
    const effortModels = provider.models.find(
      ({id}) => id === initial.model
    )?.effortModels;
    this.state.error = '';
    let entry: ConfiguredAgentConversation | undefined;
    try {
      const mode =
        this.options.historyStorage &&
        ((branch?.source ?? previous)?.historyMode ??
          (this.shareDesktopHistory ? 'shared' : 'private'));
      const connection = mode
        ? this.options.historyStorage!.connection(mode)
        : this.connection;
      if (branch?.throughTurnId) await branch.source.session.ensureReady();
      if (!isCurrent()) return false;
      const session = await AgentChatSession.create(
        connection,
        {
          provider: initial.provider,
          model: effortModels?.[initial.effort ?? ''] ?? initial.model,
          effort:
            provider.effortChange === 'newSession' && !effortModels
              ? initial.effort
              : undefined,
          permissionMode: initial.permission,
          applicationId: this.options.applicationId,
          cwd: this.options.cwd,
          systemPrompt: this.options.systemPrompt,
          ...(ephemeral ? {ephemeral: true} : {}),
          ...(branch?.throughTurnId
            ? {
                fork: {
                  sessionId: branch.source.session.session.sessionId,
                  throughTurnId: branch.throughTurnId,
                },
              }
            : {}),
          prepareAttachments: this.options.prepareAttachments,
          resolveArtifact: this.options.resolveArtifact,
          onMetadata: (event) => {
            const details = event.type === 'metadata' ? event.data : undefined;
            if (
              entry &&
              !initial.model &&
              provider.id === 'claude' &&
              event.type === 'metadata' &&
              event.name === 'init' &&
              details &&
              typeof details === 'object' &&
              'model' in details &&
              typeof details.model === 'string' &&
              details.model !== 'default'
            ) {
              entry.resolvedModel = details.model;
            }
            this.options.onMetadata?.(event);
          },
          canSend: () => !this.disposed && !this.state.pending,
          turnConfiguration:
            provider.modelChange === 'nextTurn'
              ? () => {
                  const chosen = entry?.selection ?? initial;
                  return {
                    model: chosen.model,
                    speed: chosen.speed,
                    effort:
                      provider.effortChange === 'nextTurn'
                        ? chosen.effort
                        : undefined,
                  };
                }
              : undefined,
        },
        branch?.prefix,
        branch?.source.session
      );
      if (
        isCurrent() &&
        provider.id === 'gemini' &&
        !provider.modelRequired &&
        !provider.models.length
      ) {
        const models = await connection
          .request<AgentConfigurationModel[]>('models/list', {
            sessionId: session.session.sessionId,
          })
          .catch(() => []);
        if (isCurrent() && models.length) {
          const index = this.catalog.indexOf(provider);
          if (index >= 0) {
            this.catalog[index] = {
              ...provider,
              models: this.groupGeminiModels(models),
              effortChange: 'newSession',
            };
            this.migrateSliderSettings();
          }
        }
      }
      if (!isCurrent() || (branch && this.state.active !== branch.source)) {
        await session.dispose();
        return false;
      }
      entry = shallowReactive({
        viewId:
          previous?.viewId ??
          (branch?.versionOf && branch.source.viewId) ??
          session.session.sessionId,
        session: markRaw(session),
        historyMode: mode || undefined,
        resolvedModel: initial.model
          ? undefined
          : session.session.resolvedModel,
        selection: {
          ...initial,
          permission: session.session.permissions?.activeMode,
        },
      });
      const conversations = this.state.conversations;
      if (branch?.prompt) {
        session.chat.state.draft = branch.prompt.parts
          .filter((part) => part.type === 'message')
          .map(({text}) => text)
          .join('\n\n');
        session.chat.state.attachments = branch.prompt.attachments.slice();
      }
      if (branch?.versionOf) {
        const retained =
          this.timelines.get(entry.viewId) ?? new Set([branch.source]);
        for (const message of branch.prefix) {
          const position = this.replies.get(branch.source)?.get(message.id);
          if (position) this.replyPositions(entry).set(message.id, position);
        }
        if (!this.activateTimeline(entry)) {
          await session.dispose();
          return false;
        }
        retained.add(entry);
        this.timelines.set(entry.viewId, retained);
      } else if (previous) {
        if (!this.history.replaceChat(previous.viewId, session.chat)) {
          await session.dispose();
          return false;
        }
        session.chat.state.draft = previous.session.chat.state.draft;
        session.chat.state.attachments = [
          ...previous.session.chat.state.attachments,
        ];
        this.state.conversations = conversations.map((item) =>
          item === previous ? entry! : item
        );
        if (this.history.activeId.value === previous.viewId)
          this.state.active = entry;
      } else {
        this.state.conversations = [...conversations, entry];
        this.history.adopt(
          entry.viewId,
          session.chat,
          branch && !branch.prompt ? 'Forked conversation' : undefined,
          undefined,
          ephemeral
        );
      }
      this.state.proposal = undefined;
      if (previous) {
        try {
          await previous.session.dispose();
        } catch {
          this.state.error = 'The previous AI session could not be closed.';
        }
      }
      return true;
    } catch (error) {
      if (this.disposed) throw error;
      if (!isCurrent()) return false;
      this.state.error =
        error instanceof Error
          ? error.message
          : 'Could not open an AI session.';
      return false;
    }
  }

  /** Resolves a choice from the approved catalog without opening or changing a session. */
  resolveSelection(
    current: AgentSelection,
    field: AgentConfigurationField,
    value: string
  ): AgentSelection | undefined {
    if (field === 'provider') {
      const provider = this.providers.find((item) => item.id === value);
      return provider && !this.providerUnavailableReason(provider.id)
        ? this.defaults(provider.id)
        : undefined;
    }
    const provider = this.provider(current.provider);
    if (
      field === 'model' &&
      (value || provider.modelRequired) &&
      !provider.models.some((item) => item.id === value)
    )
      return;
    if (
      field === 'permission' &&
      !provider.permissions.some((item) => item.id === value)
    )
      return;
    const model = provider.models.find((item) => item.id === current.model);
    if (
      field === 'speed' &&
      value &&
      !model?.speeds?.some(({id}) => id === value)
    )
      return;
    if (
      field === 'effort' &&
      (value || model?.effortRequired) &&
      !model?.efforts?.includes(value)
    )
      return;
    return this.normalize({...current, [field]: value || undefined});
  }

  /** Drops stale persisted choices and resolves required model and effort values. */
  private normalize(selection: AgentSelection): AgentSelection {
    const provider = this.provider(selection.provider);
    const model =
      provider.models.find(
        (item) =>
          item.id === selection.model ||
          Object.values(item.effortModels ?? {}).includes(selection.model ?? '')
      ) ?? (provider.modelRequired ? provider.models[0] : undefined);
    const efforts =
      provider.effortChange === 'none' ? undefined : model?.efforts;
    const defaultEffort = efforts?.includes(model?.defaultEffort ?? '')
      ? model?.defaultEffort
      : undefined;
    const variantEffort = Object.entries(model?.effortModels ?? {}).find(
      ([, id]) => id === selection.model
    )?.[0];
    const chosenEffort = selection.effort ?? variantEffort;
    const effort = efforts?.includes(chosenEffort ?? '')
      ? chosenEffort
      : (defaultEffort ?? (model?.effortRequired ? efforts?.[0] : undefined));
    const permission = provider.permissions.find(
      (item) => item.id === selection.permission
    );
    return {
      provider: provider.id,
      model: model?.id,
      effort,
      speed:
        provider.modelChange === 'nextTurn'
          ? model?.speeds?.find(({id}) => id === selection.speed)?.id
          : undefined,
      permission: permission?.id ?? provider.defaultPermission ?? undefined,
    };
  }

  /** Groups Gemini ACP variants with recognized ID and label suffixes. */
  private groupGeminiModels(
    models: readonly AgentConfigurationModel[]
  ): AgentConfigurationModel[] {
    const families = new Map<string, AgentConfigurationModel>();
    const order = ['low', 'medium', 'high', 'xhigh'];
    for (const model of models) {
      const suffix = /-(low|medium|high|xhigh)$/.exec(model.id);
      const label = /^(.*) \((Low|Medium|High|XHigh)\)$/i.exec(model.label);
      if (!suffix || !label || suffix[1] !== label[2].toLowerCase()) {
        families.set(model.id, model);
        continue;
      }
      const id = model.id.slice(0, -suffix[0].length);
      const effortModels = {
        ...families.get(id)?.effortModels,
        [suffix[1]]: model.id,
      };
      const efforts = order.filter((effort) => effortModels[effort]);
      families.set(id, {
        id,
        label: label[1],
        effortModels,
        efforts,
        effortRequired: true,
        defaultEffort: effortModels.medium ? 'medium' : efforts[0],
      });
    }
    return [...families.values()];
  }

  /** Contributes standard rows while retaining the existing per-provider storage keys. */
  private registerSettings(): void {
    const settings = this.options.settings;
    if (
      !settings ||
      !agentConfigurationFields.some((name) => this.visible(name, 'settings'))
    )
      return;
    const metadata = {
      provider: ['Provider', 'Choose the AI provider for new chats.'],
      model: ['Model', 'Choose the default model for new chats.'],
      effort: ['Effort', 'Choose how much reasoning the model uses.'],
      speed: ['Speed', 'Choose a service tier when the model supports one.'],
      permission: [
        'Permissions',
        'Choose how the agent handles tool approvals in new chats.',
      ],
    } as const;
    const configuration = markRaw(this);
    const field = (
      name: AgentConfigurationField,
      key: string,
      value?: string,
      provider?: AgentProvider
    ): SettingDefinition => ({
      id: this.settingsId + '.' + key,
      label: metadata[name][0],
      description: metadata[name][1],
      // Keep scalar storage independent of the currently loaded model catalog.
      type: 'text',
      default: value ?? '',
      get visible() {
        return !provider || provider === configuration.defaults().provider;
      },
      component: AgentDefaultControl,
      props: {configuration, field: name},
    });
    const fields = this.visible('provider', 'settings')
      ? [field('provider', 'provider', this.options.defaultProvider)]
      : [];
    if (
      this.options.historyStorage &&
      this.options.desktopHistory?.userConfigurable
    ) {
      fields.unshift({
        id: this.settingsId + '.shareDesktopHistory',
        label: 'Share history with desktop agents',
        description:
          'Use the desktop agent environment for new chats. Codex archive and delete sync while sharing is enabled.',
        type: 'checkbox',
        default: this.options.desktopHistory.defaultShared === true,
        component: AgentSelectorSwitch,
      });
    }
    if (this.options.allowHistoryPinning !== false) {
      fields.unshift({
        id: this.settingsId + '.showPinnedConversations',
        label: 'Show pinned conversations',
        description:
          'Group pinned chats above recent conversations and show pin actions.',
        type: 'checkbox',
        default: true,
        component: AgentSelectorSwitch,
      });
    }
    if (agentConfigurationFields.some((name) => this.visible(name, 'chat'))) {
      fields.unshift({
        id: this.settingsId + '.showChatSelector',
        label: 'Show AI selector in chat',
        description:
          'Show the selector in the message composer so you can adjust AI settings for a conversation.',
        type: 'checkbox',
        default: true,
        component: AgentSelectorSwitch,
      });
    }
    for (const provider of this.providers) {
      const defaults = this.options.defaults?.[provider.id];
      for (const name of ['model', 'effort', 'speed', 'permission'] as const)
        if (this.visible(name, 'settings'))
          fields.push(
            field(
              name,
              this.key(provider.id, name),
              defaults?.[name],
              provider.id
            )
          );
    }
    this.unregister = settings.register(
      {
        id: this.settingsId,
        title: 'AI',
        description:
          'Configure the defaults that apply when you start a new chat.',
        settings: fields,
        children: this.providers.map(({id}) =>
          this.providerSettingsSection(id)
        ),
      },
      this.options.settingsParentId
    );
  }

  /** Adds the approved provider's model and slider rows to the AI settings tree. */
  private providerSettingsSection(provider: AgentProvider): SettingsSection {
    const configuration = this;
    const fields: SettingDefinition[] = [
      {
        id: this.settingsId + '.' + provider + '.enabled',
        label: 'Enable ' + agentProviderLabels[provider],
        description: 'Include this provider when starting new chats.',
        type: 'checkbox',
        default: true,
        component: AgentSelectorSwitch,
      },
    ];
    if (this.visible('model', 'chat')) {
      fields.push({
        id: this.settingsId + '.' + provider + '.hiddenChatModels',
        label: 'Models shown in chat',
        description:
          'Choose which approved models appear in the chat selector.',
        type: 'text',
        default: '',
        component: AgentModelVisibilityControl,
        props: {configuration, provider},
      });
    }
    const names = (['model', 'effort', 'speed'] as const).filter((field) =>
      this.visible(field, 'chat')
    );
    if (names.length) {
      fields.push({
        id: this.settingsId + '.' + provider + '.slider',
        label: 'Slider steps',
        description: 'Add steps in order from Faster to Smarter.',
        type: 'text',
        default: '',
        component: AgentSliderTable,
        props: {configuration, provider},
      });
      // Register the previous keys invisibly so storage can hydrate and retire them.
      const max = this.sliderLimit(provider);
      fields.push({
        id: this.settingsId + '.' + provider + '.sliderSteps',
        label: 'Previous slider count',
        type: 'number',
        default: -1,
        min: -1,
        max,
        visible: false,
      });
      for (let index = 0; index < max; index++) {
        for (const field of names) {
          fields.push({
            id: this.settingsId + '.' + this.sliderKey(provider, index, field),
            label: 'Previous slider step',
            type: 'text',
            default: '',
            visible: false,
          });
        }
      }
    }
    return {
      id: this.settingsId + '.' + provider,
      title: agentProviderLabels[provider],
      description: fields.length
        ? 'Customize the chat selector for ' +
          agentProviderLabels[provider] +
          '.'
        : 'This app manages the chat selector for ' +
          agentProviderLabels[provider] +
          '.',
      settings: fields,
    };
  }

  /** Migrates saved step fields into one resettable ordered table. */
  private migrateSliderSettings(): void {
    const settings = this.options.settings;
    if (!settings) return;

    for (const {id} of this.providers) {
      const prefix = this.settingsId + '.' + id;
      const table = settings.get(prefix + '.slider');
      if (!table) continue;
      const handles = [settings.get(prefix + '.sliderSteps')];
      for (let index = 0; index < this.sliderLimit(id); index++) {
        for (const field of ['model', 'effort', 'speed'] as const)
          handles.push(
            settings.get(
              this.settingsId + '.' + this.sliderKey(id, index, field)
            )
          );
      }
      const edited = handles.filter((entry) => entry?.modified);
      if (!edited.length) continue;
      const count =
        this.savedSliderCount(id) ?? this.basePresets(this.defaults(id)).length;
      const rows = Array.from({length: count}, (_, index) =>
        this.legacySliderStep(id, index)
      ).filter((row) => row !== undefined);
      // A dynamic catalog may still be empty. Keep the old values until it is available.
      if (!table.modified && count && !rows.length) continue;
      if (!table.modified && !table.set(JSON.stringify(rows))) continue;
      for (const entry of edited) entry?.reset();
    }
  }

  /** Reads one namespaced value through the existing Frame settings lifecycle. */
  private read(key: string, fallback?: string): string | undefined {
    const value =
      this.options.settings?.get(this.settingsId + '.' + key)?.value ??
      this.localDefaults[key] ??
      fallback;
    return typeof value === 'string' && value ? value : undefined;
  }

  /** Persists a changed value through the host settings controller when provided. */
  private write(key: string, value: string): void {
    const setting = this.options.settings?.get(this.settingsId + '.' + key);
    if (setting) setting.set(value);
    else this.localDefaults[key] = value;
  }

  /** Builds a stable key for provider-specific defaults. */
  private key(
    provider: AgentProvider,
    field: Exclude<AgentConfigurationField, 'provider'>
  ): string {
    return provider + '.' + field;
  }
}
