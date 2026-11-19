import {createApp, h, reactive} from 'vue';
import {
  createAIChat,
  type AIChatController,
  type ChatResponseWriter,
} from '../../../packages/core/src/modules/chat/controllers/aiChat';
import AIChat from '../../../packages/core/src/modules/chat/components/AIChat.vue';
import {createAgentChatSession} from '../../../packages/core/src/modules/chat/services/agents/agentChatSession';
import type {
  AgentConnection,
  AgentSession,
} from '../../../packages/core/src/modules/chat/types/agentTypes';
import '../../../packages/core/src/styles/index.scss';

const fixture: {
  chat?: AIChatController;
  writer?: ChatResponseWriter;
  confirmMode?: () => void;
} = {};
fixture.chat = createAIChat({
  respond(_request, writer) {
    fixture.writer = writer;
    return new Promise<void>(() => {});
  },
});
if (new URLSearchParams(location.search).has('permissions')) {
  const connection: AgentConnection = {
    async request<T>(method: string, params: unknown): Promise<T> {
      if (method === 'session/create') {
        return {
          sessionId: 'fixture',
          provider: 'codex',
          permissions: {
            activeMode: 'ask',
            modes: [
              {id: 'ask', label: 'Ask'},
              {id: 'edit', label: 'Allow editing'},
            ],
          },
        } satisfies Partial<AgentSession> as T;
      }
      if (method === 'session/setPermissionMode') {
        const {sessionId, mode} = params as {sessionId: string; mode: string};
        if (sessionId === 'fixture' && mode === 'edit')
          return new Promise((resolve) => {
            fixture.confirmMode = () => resolve({activeMode: mode} as T);
          });
      }
      throw new Error('Unexpected fixture request: ' + method);
    },
    subscribe() {
      return () => {};
    },
  };
  const session = await createAgentChatSession(connection, {
    provider: 'codex',
    applicationId: 'fixture',
    cwd: '.',
  });
  fixture.chat = reactive(session).chat;
}
(window as unknown as {richChatFixture: typeof fixture}).richChatFixture =
  fixture;
createApp({
  render: () =>
    h(
      'div',
      {style: 'height: 90vh; width: 340px'},
      h(AIChat, {chat: fixture.chat!})
    ),
}).mount('#app');
