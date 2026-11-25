import type {AIChatController} from '../../controllers/aiChat';
import {AgentChatController} from '../../controllers/agentChatController';
import {AgentChatTurn} from './agentChatTurn';
import {AgentChatPermissions} from './agentChatPermissions';
import type {
  ChatMessage,
  ChatRequest,
  ChatResponseWriter,
} from '../../types/chatTypes';
import type {
  AgentConnection,
  AgentChatOptions,
  AgentSession,
} from '../../types/agentTypes';

/**
 * Owns an explicitly created native session and its embeddable conversation.
 * The host owns the connection and any underlying process. Disposal stops the
 * conversation and closes this session without disposing the shared connection.
 */
export class AgentChatSession {

  /** Conversation enforcing native provider history restrictions. */
  readonly chat: AIChatController;

  /** Metadata returned by the provider's explicit session/create operation. */
  readonly session: AgentSession;

  /** Caller-owned provider connection used for this session's RPC calls. */
  private readonly connection: AgentConnection;

  /** Host attachment, artifact authorization, and metadata integration. */
  private readonly options: AgentChatOptions;

  /** Guards session closure and suppresses later interaction replies. */
  private disposed = false;

  /** Provider request that can still be draining after a local Stop. */
  private pendingSend?: Promise<void>;

  /** Provider turn identities for assistant messages in this session's transcript. */
  private readonly turnIds: Map<string, string>;

  /** The saved provider session has yet to be resumed on this transport. */
  private dormant = false;

  /** Deduplicates concurrent requests to resume one provider session. */
  private resuming?: Promise<void>;

  /** Wraps an existing native session without starting requests or registering views. */
  constructor(
    connection: AgentConnection,
    session: AgentSession,
    options: AgentChatOptions,
    messages?: readonly ChatMessage[],
    source?: AgentChatSession
  ) {
    this.connection = connection;
    this.session = session;
    this.options = options;
    this.turnIds = new Map(source?.turnIds);
    this.dispose = this.dispose.bind(this);
    this.chat = new AgentChatController(
      {
        messages: messages?.slice(),
        respond: (request, writer) => this.respond(request, writer),
        permissions:
          session.permissions?.change !== 'newSession' &&
          session.permissions?.modes.some(
            (mode) => mode.id === session.permissions?.activeMode
          )
            ? new AgentChatPermissions(
                connection,
                session,
                () => !this.disposed && !this.chat.state.busy,
                () =>
                  this.dormant
                    ? this.ensureReady().then(() => this.pendingSend)
                    : this.pendingSend
              )
            : undefined,
      },
      () => this.disposed || options.canSend?.() === false
    );
  }

  /** Explicitly requests a native session, omitting host-only callbacks from its payload. */
  static async create(
    connection: AgentConnection,
    options: AgentChatOptions,
    messages?: readonly ChatMessage[],
    source?: AgentChatSession
  ): Promise<AgentChatSession> {
    const {
      resolveArtifact,
      onMetadata,
      prepareAttachments,
      canSend,
      turnConfiguration,
      ...sessionOptions
    } = options;
    const session = await connection.request<AgentSession>(
      'session/create',
      sessionOptions
    );
    if (sessionOptions.ephemeral && session.ephemeral !== true) {
      await connection.request('session/close', {sessionId: session.sessionId});
      throw new Error('The provider did not confirm an ephemeral session.');
    }
    return new AgentChatSession(
      connection,
      session,
      {
        ...sessionOptions,
        resolveArtifact,
        onMetadata,
        prepareAttachments,
        canSend,
        turnConfiguration,
      },
      messages,
      source
    );
  }

  /** Restores a transcript locally and defers native resume until needed. */
  static restore(
    connection: AgentConnection,
    session: AgentSession,
    options: AgentChatOptions,
    messages: readonly ChatMessage[],
    turnIds: readonly [string, string][]
  ): AgentChatSession {
    const restored = new AgentChatSession(
      connection,
      {...session},
      options,
      messages
    );
    restored.dormant = true;
    for (const [id, turn] of turnIds) restored.turnIds.set(id, turn);
    return restored;
  }

  /** Ensures the saved provider session has a current runtime handle. */
  ensureReady(): Promise<void> {
    if (!this.dormant) return Promise.resolve();
    return (this.resuming ??= this.connection
      .request<AgentSession>('session/create', {
        applicationId: this.options.applicationId,
        cwd: this.options.cwd,
        provider: this.session.provider,
        resumeId: this.session.providerSessionId,
        model: this.options.model,
        effort: this.options.effort,
        permissionMode: this.options.permissionMode,
      })
      .then(async (session) => {
        if (this.disposed) {
          await this.connection.request('session/close', {
            sessionId: session.sessionId,
          });
          return;
        }
        Object.assign(this.session, session);
        this.dormant = false;
      })
      .finally(() => {
        this.resuming = undefined;
      }));
  }

  /** Returns the native boundary for a completed assistant message. */
  providerTurnId(messageId: string): string | undefined {
    return this.turnIds.get(messageId);
  }

  /** Releases the live handle while retaining the transcript and its resume ID. */
  async suspend(): Promise<void> {
    if (this.resuming) await this.resuming;
    if (this.dormant || this.disposed) return;
    this.chat.stop();
    await this.connection.request('session/close', {
      sessionId: this.session.sessionId,
    });
    this.dormant = true;
  }

  /** Stops local work and closes this native session once; the connection stays caller-owned. */
  async dispose(): Promise<void> {
    if (this.disposed) return;
    this.disposed = true;
    this.chat.dispose();
    if (this.dormant) {
      await this.resuming;
      return;
    }
    await this.connection.request('session/close', {
      sessionId: this.session.sessionId,
    });
  }

  /** Tracks the host acknowledgement separately from the locally settled response. */
  private sendRequest(params: Record<string, unknown>): Promise<unknown> {
    let resolve!: () => void;
    const promise = new Promise<void>((finish) => {
      resolve = finish;
    });
    this.pendingSend = promise;
    const settle = () => {
      if (this.pendingSend === promise) this.pendingSend = undefined;
      resolve();
    };
    try {
      const configuration = this.options.turnConfiguration?.();
      const sending = this.connection.request('turn/send', {
        ...params,
        ...configuration,
      });
      void sending.then(settle, settle);
      return sending;
    } catch (error) {
      settle();
      throw error;
    }
  }

  /** Creates one event-translation owner after the previous provider turn has drained. */
  private async respond(
    request: ChatRequest,
    writer: ChatResponseWriter
  ): Promise<void> {
    if (request.attachments.length && !this.options.prepareAttachments)
      throw new Error(
        'Native agent attachments require host integration; this connection currently accepts text prompts only.'
      );
    if (this.dormant) await this.ensureReady();
    const start = () => {
      if (request.signal.aborted || this.disposed) return;
      const messages = this.chat.state.messages;
      const responseId = messages[messages.length - 1]?.id;
      return new AgentChatTurn({
        connection: this.connection,
        sendRequest: (params) => this.sendRequest(params),
        session: this.session,
        request,
        writer,
        chat: this.chat,
        options: {
          ...this.options,
          onMetadata: (event) => {
            if (
              event.type === 'metadata' &&
              event.name === 'providerTurnId' &&
              typeof event.data === 'string' &&
              responseId
            )
              this.turnIds.set(responseId, event.data);
            this.options.onMetadata?.(event);
          },
        },
        isDisposed: () => this.disposed,
      }).run();
    };
    return this.pendingSend
      ? this.pendingSend.then(start)
      : (start() ?? Promise.resolve());
  }
}

/** Structural session API retained for existing native chat consumers. */
export type AgentChatSessionController = Pick<
  AgentChatSession,
  keyof AgentChatSession
>;

/** Creates one native session without registering or opening any shell contribution. */
export async function createAgentChatSession(
  connection: AgentConnection,
  options: AgentChatOptions
): Promise<AgentChatSessionController> {
  return AgentChatSession.create(connection, options);
}
