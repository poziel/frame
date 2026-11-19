/** A permission mode the session backend can enforce. */
export interface ChatPermissionMode {

  /** Stable identifier scoped to the current session. */
  readonly id: string;

  /** Display name supplied by the backend. */
  readonly label: string;

  /** Optional description of the access this mode grants. */
  readonly description?: string;
}

/** Mode advertised by the backend and the progress of an explicit change. */
export interface ChatPermissionState {

  /** Active policy last confirmed by the backend. */
  readonly activeMode: string;

  /** True while waiting for the backend to confirm a change. */
  readonly pending: boolean;

  /** Reports an unconfirmed result that requires reconnecting. */
  readonly error?: string;
}

/** Optional permission controls owned by one conversation's backend. */
export interface ChatPermissionController {

  /** Modes supported and authorized for this session. */
  readonly modes: readonly ChatPermissionMode[];

  /** Reactive state updated when the backend confirms a mode. */
  readonly state: ChatPermissionState;

  /** Requests an advertised mode while the conversation is idle. */
  select(mode: string): Promise<boolean>;
}
