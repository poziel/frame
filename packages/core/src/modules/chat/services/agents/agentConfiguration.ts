import {markRaw, shallowReactive} from 'vue';
import type {SettingDefinition} from '../../../../framework/settings/setting';
import AgentDefaultsPage from '../../components/configuration/AgentDefaultsPage.vue';
import type {AgentConnection, AgentProvider} from '../../types/agentTypes';
import {AgentChatSession} from './agentChatSession';
import {
  agentConfigurationFields,
  type AgentConfigurationField,
  type AgentConfigurationOptions,
  type AgentConfigurationProvider,
  type AgentConfigurationSurface,
  type AgentSelection,
} from '../../types/agentConfiguration';

/** One retained conversation with its current configuration. */
export interface ConfiguredAgentConversation {

  /** Native session and its existing Frame chat controller. */
  readonly session: AgentChatSession;

  /** Configuration snapshot, updated only by a successful per-chat change. */
  selection: AgentSelection;
}

/** Owns opt-in AI defaults and the configured conversations for a single host. */
export class AgentConfiguration {

  /** Capabilities and approved choices received from the trusted backend. */
  readonly providers: readonly AgentConfigurationProvider[];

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
  private opening?: Promise<boolean>;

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
    this.providers = providers;
    this.settingsId = options.settingsId ?? 'ai';
    this.registerSettings();
  }

  /** Requests a host-approved catalog and mounts the configured settings contribution. */
  static async create(
    connection: AgentConnection,
    options: AgentConfigurationOptions
  ): Promise<AgentConfiguration> {
    const catalog = await connection.request<AgentConfigurationProvider[]>(
      'configuration/list',
      {applicationId: options.applicationId}
    );
    if (!catalog.length) throw new Error('No AI providers are enabled.');
    return markRaw(new AgentConfiguration(connection, options, catalog));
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
    const provider = this.providers.find((item) => item.id === id);
    if (!provider) throw new Error('This AI provider is unavailable.');
    return provider;
  }

  /** Finds the optional curated subset without altering the authorized model list. */
  recommended(provider: AgentProvider, surface: AgentConfigurationSurface) {
    return this.options.recommendedModels?.[surface]?.[provider];
  }

  /** Reads and validates effective defaults, including restored settings values. */
  defaults(provider?: AgentProvider): AgentSelection {
    const fallback = this.options.defaultProvider ?? this.providers[0].id;
    const selected = provider ?? this.read('provider', fallback);
    const entry =
      this.providers.find((item) => item.id === selected) ??
      this.providers.find((item) => item.id === fallback) ??
      this.providers[0];
    const initial = this.options.defaults?.[entry.id];
    return this.normalize({
      provider: entry.id,
      model: this.read(this.key(entry.id, 'model'), initial?.model),
      effort: this.read(this.key(entry.id, 'effort'), initial?.effort),
      permission: this.read(
        this.key(entry.id, 'permission'),
        initial?.permission
      ),
    });
  }

  /** Updates only the application defaults used by future conversations. */
  setDefault(field: AgentConfigurationField, value: string): void {
    const current = this.defaults();
    const next = this.change(current, field, value);
    if (!next) return;
    if (field === 'provider') {
      this.write('provider', next.provider);
      return;
    }
    this.write(this.key(next.provider, field), next[field] ?? '');
    if (field === 'model' && this.visible('effort', 'settings'))
      this.write(this.key(next.provider, 'effort'), next.effort ?? '');
  }

  /** Creates a fresh native conversation from current defaults or a verified selection. */
  async createChat(selection = this.defaults()): Promise<boolean> {
    if (this.disposed || this.state.pending) return false;
    return this.open(selection);
  }

  /** Restores a retained conversation without changing its native session. */
  selectChat(id: string): void {
    if (this.disposed || this.state.pending) return;
    const target = this.state.conversations.find(
      (entry) => entry.session.session.sessionId === id
    );
    if (target) {
      this.state.active = target;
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
    const next = this.change(entry.selection, field, value);
    if (!next || next[field] === entry.selection[field]) return;
    this.state.error = '';
    this.state.proposal = undefined;
    if (field === 'permission') {
      const permissions = entry.session.chat.permissions;
      if (!permissions || !(await permissions.select(value))) {
        this.state.error =
          permissions?.state.error ?? 'This permission cannot be applied.';
        return;
      }
      entry.selection = next;
      return;
    }

    const requiresSession =
      next.provider !== entry.selection.provider ||
      (field === 'model' &&
        (!next.model ||
          this.provider(next.provider).modelChange === 'newSession')) ||
      (field === 'effort' &&
        this.provider(next.provider).effortChange === 'newSession');
    if (!requiresSession) {
      entry.selection = next;
      return;
    }
    if (entry.session.chat.state.messages.length) {
      this.state.proposal = next;
      return;
    }
    await this.open(next, entry);
  }

  /** Starts a new conversation while retaining the source session and transcript. */
  async confirmNewChat(): Promise<void> {
    const proposal = this.state.proposal;
    if (proposal && (await this.createChat(proposal)))
      this.state.proposal = undefined;
  }

  /** Keeps the current conversation and its configuration. */
  cancelNewChat(): void {
    this.state.proposal = undefined;
  }

  /** Releases registered settings and all conversations owned by this feature. */
  dispose(): Promise<void> {
    if (this.disposal) return this.disposal;
    this.disposed = true;
    const entries = this.state.conversations;
    const pending = this.opening;
    this.disposal = Promise.resolve().then(async () => {
      const results = await Promise.allSettled([
        pending,
        ...entries.map((entry) => entry.session.dispose()),
      ]);
      const failure = results.find((result) => result.status === 'rejected');
      if (failure) throw failure.reason;
    });
    this.unregister?.();
    this.state.conversations = [];
    this.state.active = undefined;
    this.state.proposal = undefined;
    return this.disposal;
  }

  /** Tracks native creation until any replacement or shutdown cleanup has finished. */
  private open(
    selection: AgentSelection,
    previous?: ConfiguredAgentConversation
  ): Promise<boolean> {
    const opening = Promise.resolve()
      .then(() =>
        this.disposed ? false : this.openSession(selection, previous)
      )
      .finally(() => {
        this.opening = undefined;
        this.state.pending = false;
      });
    this.opening = opening;
    this.state.pending = true;
    return opening;
  }

  /** Creates a native chat and commits replacement only when the backend accepts it. */
  private async openSession(
    selection: AgentSelection,
    previous?: ConfiguredAgentConversation
  ): Promise<boolean> {
    const initial = this.normalize(selection);
    const provider = this.provider(initial.provider);
    this.state.error = '';
    let entry: ConfiguredAgentConversation | undefined;
    try {
      const session = await AgentChatSession.create(this.connection, {
        provider: initial.provider,
        model: initial.model,
        effort:
          provider.effortChange === 'newSession' ? initial.effort : undefined,
        permissionMode: initial.permission,
        applicationId: this.options.applicationId,
        cwd: this.options.cwd,
        systemPrompt: this.options.systemPrompt,
        prepareAttachments: this.options.prepareAttachments,
        resolveArtifact: this.options.resolveArtifact,
        onMetadata: this.options.onMetadata,
        canSend: () => !this.disposed && !this.state.pending,
        turnConfiguration:
          provider.modelChange === 'nextTurn'
            ? () => {
                const chosen = entry?.selection ?? initial;
                return {
                  model: chosen.model,
                  effort:
                    provider.effortChange === 'nextTurn'
                      ? chosen.effort
                      : undefined,
                };
              }
            : undefined,
      });
      if (this.disposed) {
        await session.dispose();
        return false;
      }
      entry = shallowReactive({
        session: markRaw(session),
        selection: {
          ...initial,
          permission: session.chat.permissions?.state.activeMode,
        },
      });
      const conversations = this.state.conversations;
      if (previous) {
        session.chat.state.draft = previous.session.chat.state.draft;
        session.chat.state.attachments = [
          ...previous.session.chat.state.attachments,
        ];
        this.state.conversations = conversations.map((item) =>
          item === previous ? entry! : item
        );
      } else {
        this.state.conversations = [...conversations, entry];
      }
      this.state.active = entry;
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
      this.state.error =
        error instanceof Error
          ? error.message
          : 'Could not open an AI session.';
      return false;
    }
  }

  /** Resolves a requested change against the approved provider and its choices. */
  private change(
    current: AgentSelection,
    field: AgentConfigurationField,
    value: string
  ): AgentSelection | undefined {
    if (field === 'provider') {
      const provider = this.providers.find((item) => item.id === value);
      return provider ? this.defaults(provider.id) : undefined;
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
      provider.models.find((item) => item.id === selection.model) ??
      (provider.modelRequired ? provider.models[0] : undefined);
    const efforts =
      provider.effortChange === 'none' ? undefined : model?.efforts;
    const defaultEffort = efforts?.includes(model?.defaultEffort ?? '')
      ? model?.defaultEffort
      : undefined;
    const effort = efforts?.includes(selection.effort ?? '')
      ? selection.effort
      : (defaultEffort ?? (model?.effortRequired ? efforts?.[0] : undefined));
    const permission = provider.permissions.find(
      (item) => item.id === selection.permission
    );
    return {
      provider: provider.id,
      model: model?.id,
      effort,
      permission: permission?.id,
    };
  }

  /** Opens a single settings entry with persisted fields and the shared configuration form. */
  private registerSettings(): void {
    const settings = this.options.settings;
    if (
      !settings ||
      !agentConfigurationFields.some((name) => this.visible(name, 'settings'))
    )
      return;
    const field = (key: string, value?: string): SettingDefinition => ({
      id: this.settingsId + '.' + key,
      label: key,
      type: 'text',
      default: value ?? '',
      visible: false,
    });
    const fields = this.visible('provider', 'settings')
      ? [field('provider', this.options.defaultProvider)]
      : [];
    for (const provider of this.providers) {
      const defaults = this.options.defaults?.[provider.id];
      for (const name of ['model', 'effort', 'permission'] as const)
        if (this.visible(name, 'settings'))
          fields.push(field(this.key(provider.id, name), defaults?.[name]));
    }
    this.unregister = settings.register({
      id: this.settingsId,
      title: 'AI',
      settings: fields,
      component: AgentDefaultsPage,
      props: {configuration: markRaw(this)},
    });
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
