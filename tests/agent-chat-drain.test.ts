import {expect, test} from 'bun:test';
import {createAgentChatSession} from '../packages/core/src/modules/chat/services/agents/agentChatSession';
import type {
  AgentConnection,
  AgentEventEnvelope,
} from '../packages/core/src/modules/chat/types/agentTypes';

test('stopping locally does not overlap turns on the provider session', async () => {
  const priorTurn = Promise.withResolvers<void>();
  const sent: string[] = [];
  let listener: ((event: AgentEventEnvelope) => void) | undefined;
  const connection: AgentConnection = {
    async request<T>(method: string, params: unknown): Promise<T> {
      if (method === 'session/create') {
        return {sessionId: 'live', provider: 'copilot'} as T;
      }
      if (method === 'turn/send') {
        const {turnId, text} = params as {turnId: string; text: string};
        sent.push(text);
        if (text === 'first') {
          await priorTurn.promise;
        } else {
          listener?.({
            type: 'completed',
            status: 'complete',
            sessionId: 'live',
            turnId,
          });
        }
      }
      return undefined as T;
    },
    subscribe(next) {
      listener = next;
      return () => {
        listener = undefined;
      };
    },
  };
  const {chat, dispose} = await createAgentChatSession(connection, {
    provider: 'copilot',
    applicationId: 'test',
    cwd: '.',
  });
  try {
    chat.state.draft = 'first';
    const first = chat.send();
    chat.stop();
    expect(await first).toBe(true);
    expect(chat.state.messages.at(-1)?.status).toBe('stopped');

    chat.state.draft = 'cancel queued prompt';
    const queued = chat.send();
    expect(sent).toEqual(['first']);
    chat.stop();
    expect(await queued).toBe(true);

    chat.state.draft = 'follow-up';
    const next = chat.send();
    expect(sent).toEqual(['first']);
    priorTurn.resolve();
    expect(await next).toBe(true);
    expect(sent).toEqual(['first', 'follow-up']);
    expect(chat.state.messages.at(-1)?.status).toBe('complete');
  } finally {
    await dispose();
  }
});
