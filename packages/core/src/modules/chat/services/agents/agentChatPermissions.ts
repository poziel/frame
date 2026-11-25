import {shallowReactive} from 'vue';
import type {AgentConnection, AgentSession} from '../../types/agentTypes';
import type {
  ChatPermissionController,
  ChatPermissionMode,
  ChatPermissionState,
} from '../../types/chatPermissions';

/** Coordinates explicit mode changes with the backend that owns the policy. */
export class AgentChatPermissions implements ChatPermissionController {

  /** Immutable modes advertised for this session and authorized by the host. */
  readonly modes: readonly ChatPermissionMode[];

  /** Writable state, owned by this instance. */
  private readonly current: {value: ChatPermissionState};

  /** Connection carrying the session's policy updates. */
  private readonly request: AgentConnection['request'];

  /** Session handle scoped to the connection. */
  private readonly session: AgentSession;

  /** Checks the session's lifetime and whether a turn is running. */
  private readonly canChange: () => boolean;

  /** Tracks pending provider cleanup from a locally stopped turn. */
  private readonly waitForTurn: () => Promise<void> | undefined;

  /** Initializes the control from the backend's negotiated session policy. */
  constructor(
    connection: AgentConnection,
    session: AgentSession,
    canChange: () => boolean,
    waitForTurn: () => Promise<void> | undefined
  ) {
    const permissions = session.permissions!;
    this.modes = Object.freeze(
      permissions.modes.map((mode) => Object.freeze({...mode}))
    );
    this.current = shallowReactive({
      value: Object.freeze({
        activeMode: permissions.activeMode,
        pending: false,
      }),
    });
    this.request = connection.request.bind(connection);
    this.session = session;
    this.canChange = canChange;
    this.waitForTurn = waitForTurn;
  }

  /** Latest immutable mode state, reactive through both raw and proxied controllers. */
  get state(): ChatPermissionState {
    return this.current.value;
  }

  /** Requests a mode and exposes it to the user only after backend confirmation. */
  async select(mode: string): Promise<boolean> {
    const {activeMode, pending, error} = this.current.value;
    if (pending || error || !this.canChange()) return false;
    if (!this.modes.some((item) => item.id === mode)) return false;
    if (mode === activeMode) return true;
    this.current.value = Object.freeze({activeMode, pending: true});
    try {
      const draining = this.waitForTurn();
      if (draining) await draining;
      if (!this.canChange()) {
        this.current.value = Object.freeze({activeMode, pending: false});
        return false;
      }
      const result = await this.request<{activeMode: string}>(
        'session/setPermissionMode',
        {sessionId: this.session.sessionId, mode}
      );
      if (result?.activeMode !== mode)
        throw new Error('The backend did not confirm the selected mode.');
      this.current.value = Object.freeze({activeMode: mode, pending: false});
      return true;
    } catch {
      // A transport failure can occur after the backend applied the change.
      this.current.value = Object.freeze({
        activeMode,
        pending: false,
        error:
          'Permission change could not be confirmed. Start a new session to continue.',
      });
      return false;
    }
  }
}
