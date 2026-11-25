<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, ref, shallowRef} from 'vue';
import {FrameButton, useFrame} from '@frame/core';
import {
  AgentConfiguration,
  ConfiguredAIChat,
  createJsonLineAgentConnection,
  type AgentConnection,
  type AgentHistoryMode,
  type SavedAgentChat,
} from '@frame/core/modules/chat';

const frame = useFrame();
const welcomeMessages = [
  'What should we look into today?',
  'What should we build today?',
];
const configuration = shallowRef<AgentConfiguration>();
const connecting = ref(false);
const error = ref('');
const host = shallowRef<PlaygroundAgentHost>();
let shutdown: (() => void) | undefined;

/** Local connection details supplied by the development bridge. */
interface PlaygroundAgentHost {

  /** Identity authorized for this Frame Server instance. */
  applicationId: string;

  /** Workspace used by the provider. */
  cwd: string;

  /** Homes used for isolated provider sign-in and session state. */
  privateProfiles?: Record<'codex' | 'claude', string>;

  /** Whether the host uses PowerShell sign-in instructions. */
  windows?: boolean;
}

const signIn = computed(() => {
  const active = configuration.value?.state.active;
  const profile = host.value;
  const provider = active?.selection.provider;
  if (
    active?.historyMode !== 'private' ||
    !profile?.privateProfiles ||
    (provider !== 'codex' && provider !== 'claude')
  )
    return;
  const {messages} = active.session.chat.state;
  const response = messages[messages.length - 1];
  if (
    response?.role !== 'assistant' ||
    !response.error ||
    !/\b401\b|not logged in|missing bearer|authentication required/i.test(
      response.error
    )
  )
    return;
  const environment = provider === 'codex' ? 'CODEX_HOME' : 'CLAUDE_CONFIG_DIR';
  const login = provider === 'codex' ? 'codex login' : 'claude auth login';
  const path = profile.privateProfiles[provider];
  const command = profile.windows
    ? '$env:' + environment + " = '" + path.replace(/'/g, "''") + "'\n" + login
    : environment + "='" + path.replace(/'/g, "'\\''") + "' " + login;
  return {command, name: provider === 'codex' ? 'Codex' : 'Claude Code'};
});

const encodedFiles = new WeakMap<File, Promise<string>>();
function encode(file: File): Promise<string> {
  let encoded = encodedFiles.get(file);
  if (!encoded) {
    encoded = file.arrayBuffer().then((buffer) => {
      const bytes = new Uint8Array(buffer);
      const chunks: string[] = [];
      for (let offset = 0; offset < bytes.length; offset += 32768)
        chunks.push(
          String.fromCharCode(...bytes.subarray(offset, offset + 32768))
        );
      return btoa(chunks.join(''));
    });
    encodedFiles.set(file, encoded);
  }
  return encoded;
}

interface SavedFile {

  name: string;

  type: string;

  lastModified: number;

  data: string;
}

function attachments(chats: readonly SavedAgentChat[]) {
  return chats.flatMap(({timelines}) =>
    timelines.flatMap(({messages}) =>
      messages.flatMap((message) => message.attachments)
    )
  );
}

async function connect() {
  if (connecting.value || configuration.value) return;
  const token = document.querySelector<HTMLMetaElement>(
    'meta[name="frame-playground-token"]'
  )?.content;
  if (!token) {
    error.value =
      'Start the playground development server to connect to Frame Server.';
    return;
  }
  connecting.value = true;
  error.value = '';
  const client =
    sessionStorage.getItem('frame-playground-agent-client') ??
    crypto.randomUUID();
  sessionStorage.setItem('frame-playground-agent-client', client);
  const params = new URLSearchParams({token, client});
  const endpoint = '/api/agent?' + params;
  const links = new Map<AgentHistoryMode, ReturnType<typeof open>>();
  const historyEndpoint = endpoint + '&history=1';
  let closed = false;

  function close() {
    if (shutdown !== close) return;
    shutdown = undefined;
    const current = configuration.value;
    configuration.value = undefined;
    const disconnect = () => {
      closed = true;
      for (const {dispose} of links.values()) dispose();
      links.clear();
    };
    if (current)
      void current
        .dispose()
        .catch(() => {})
        .finally(disconnect);
    else disconnect();
  }
  shutdown = close;

  function disconnected(message: string) {
    if (shutdown !== close) return;
    error.value = message;
    connecting.value = false;
    close();
  }

  function open(mode: AgentHistoryMode) {
    const url = endpoint + '&mode=' + mode;
    const events = new EventSource(url);
    const listeners = new Set<(line: string) => void>();
    const transport = createJsonLineAgentConnection(
      {
        async write(line) {
          const response = await fetch(url, {method: 'POST', body: line});
          if (!response.ok)
            throw new Error('Could not send the request to Frame Server.');
        },
        subscribe(listener) {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
      },
      {timeoutMs: 70000, turnTimeoutMs: 120000}
    );
    let rejectReady!: (error: Error) => void;
    const ready = new Promise<PlaygroundAgentHost>((resolve, reject) => {
      rejectReady = reject;
      events.addEventListener(
        'ready',
        (event) => resolve(JSON.parse(event.data)),
        {once: true}
      );
    });
    const dispose = () => {
      events.close();
      transport.dispose();
      rejectReady(new Error('Frame Server disconnected.'));
    };
    events.addEventListener('line', (event) => {
      const line = JSON.parse(event.data);
      for (const listener of listeners) listener(line);
    });
    const fail = (message: string) => {
      if (links.get(mode)?.dispose === dispose) links.delete(mode);
      dispose();
      if (mode === initialMode) disconnected(message);
    };
    events.addEventListener('closed', (event) => fail(JSON.parse(event.data)));
    events.onerror = () => fail('Could not connect to Frame Server.');
    return {ready, transport, dispose};
  }

  function getLink(mode: AgentHistoryMode) {
    if (closed) throw new Error('Frame Server disconnected.');
    let link = links.get(mode);
    if (!link) {
      link = open(mode);
      links.set(mode, link);
    }
    return link;
  }

  const initialMode = 'shared';
  function connection(mode: AgentHistoryMode): AgentConnection {
    return {
      async request<T>(method: string, request: unknown): Promise<T> {
        const link = getLink(mode);
        await link.ready;
        return link.transport.request<T>(method, request);
      },
      subscribe(listener) {
        return getLink(mode).transport.subscribe(listener);
      },
    };
  }

  try {
    await frame.settings.load();
    if (closed) return;
    const details = await getLink(initialMode).ready;
    const {applicationId, cwd} = details;
    const current = await AgentConfiguration.create(connection(initialMode), {
      applicationId,
      cwd,
      settings: frame.settings,
      discoverModelsInWorkspace: true,
      desktopHistory: {
        defaultShared: true,
        syncDesktopChanges: false,
      },
      historyStorage: {
        connection,
        async load() {
          const response = await fetch(historyEndpoint);
          if (!response.ok)
            throw new Error('Could not load Playground chat history.');
          const saved = (await response.json()) as {
            version: number;
            chats: SavedAgentChat[];
            files?: Record<string, SavedFile[]>;
          };
          if (saved.version !== 1 || !Array.isArray(saved.chats))
            throw new Error('Playground chat history has an unknown format.');
          const decoded = new Map<string, File[]>();
          for (const attachment of attachments(saved.chats)) {
            const entries = saved.files?.[attachment.id];
            if (!entries) continue;
            let files = decoded.get(attachment.id);
            if (!files) {
              files = entries.map(
                ({data, name, type, lastModified}) =>
                  new File(
                    [
                      Uint8Array.from(atob(data), (value) =>
                        value.charCodeAt(0)
                      ),
                    ],
                    name,
                    {type, lastModified}
                  )
              );
              decoded.set(attachment.id, files);
            }
            attachment.files = files;
          }
          return saved.chats;
        },
        async save(chats) {
          const unique = new Map<string, File[]>();
          for (const {id, files} of attachments(chats))
            if (files?.length) unique.set(id, files);
          const files = Object.fromEntries(
            await Promise.all(
              [...unique].map(async ([id, files]) => [
                id,
                await Promise.all(
                  files.map(async (file): Promise<SavedFile> => ({
                    name: file.name,
                    type: file.type,
                    lastModified: file.lastModified,
                    data: await encode(file),
                  }))
                ),
              ])
            )
          );
          const payload = JSON.stringify(
            {version: 1, chats, files},
            (name, value) =>
              name === 'files' && Array.isArray(value) ? undefined : value
          );
          const response = await fetch(historyEndpoint, {
            method: 'PUT',
            body: payload,
            keepalive: new Blob([payload]).size < 60 * 1024,
          });
          if (!response.ok)
            throw new Error('Could not save Playground chat history.');
        },
      },
      async prepareAttachments(attachments, signal) {
        const files = attachments.flatMap((attachment) => {
          if (!attachment.files?.length)
            throw new Error(
              `No file contents are available for ${attachment.name}.`
            );
          return attachment.files;
        });
        if (
          files.length > 32 ||
          files.reduce((total, file) => total + file.size, 0) > 7 * 1024 * 1024
        )
          throw new Error(
            'A message can attach up to 32 files totaling 7 MiB.'
          );
        return Promise.all(
          files.map(async (file) => {
            signal.throwIfAborted();
            const data = await encode(file);
            signal.throwIfAborted();
            return {name: file.name, data, encoding: 'base64'};
          })
        );
      },
    });
    if (shutdown !== close) await current.dispose();
    else {
      host.value = details;
      configuration.value = current;
    }
  } catch (reason) {
    disconnected(reason instanceof Error ? reason.message : String(reason));
  } finally {
    if (shutdown === close) connecting.value = false;
  }
}

onMounted(connect);
onBeforeUnmount(() => shutdown?.());
</script>
<template>
  <main class="playground-chat">
    <details v-if="signIn" class="playground-agent-sign-in" :key="signIn.name">
      <summary>Sign in to {{ signIn.name }} for Playground-only chats</summary>
      <p
        >Run this in a separate terminal, complete sign-in, then refresh
        Playground.</p
      >
      <pre><code>{{ signIn.command }}</code></pre>
    </details>
    <ConfiguredAIChat
      v-if="configuration"
      :configuration="configuration"
      :welcome-messages="welcomeMessages"
      ephemeral-description="This chat stays out of app and provider conversation history. You can return to it until you refresh or close this page."
    />
    <section
      v-else
      class="playground-chat-empty"
      aria-label="Frame Server connection"
    >
      <p v-if="error" role="alert">{{ error }}</p>
      <p v-if="connecting" role="status">Connecting to Frame Server…</p>
      <FrameButton v-if="error && !connecting" @click="connect">
        Retry connection
      </FrameButton>
    </section>
  </main>
</template>

<style scoped lang="scss">
.playground-chat {
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  /* The workspace tab sizes this view. The chat owns its internal scrollers. */
  contain: size;
}

.playground-chat-empty {
  display: grid;
  flex: 1;
  align-content: center;
  justify-items: center;
  gap: var(--frame-gap);
  padding: var(--frame-gap);
  text-align: center;
}

.playground-agent-sign-in {
  padding: var(--frame-gap);
}

.playground-agent-sign-in pre {
  overflow: auto;
}
</style>
