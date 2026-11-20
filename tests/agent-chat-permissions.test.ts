import {expect, test} from 'bun:test';
import {createAgentChatSession} from '../packages/core/src/modules/chat/services/agents/agentChatSession';
import type {
  AgentConnection,
  AgentSession,
} from '../packages/core/src/modules/chat/types/agentTypes';

const session: AgentSession = {
  sessionId: 'test',
  providerSessionId: 'live',
  provider: 'codex',
  capabilities: {
    approvals: true,
    resume: false,
    listSessions: false,
    questions: false,
    tools: true,
    artifacts: false,
  },
  permissions: {
    activeMode: 'ask',
    modes: [
      {id: 'ask', label: 'Ask'},
      {id: 'edit', label: 'Allow editing'},
    ],
  },
};

async function setup(
  advertised: AgentSession,
  update: (params: unknown) => Promise<{activeMode: string}>
) {
  const connection: AgentConnection = {
    async request<T>(method: string, params: unknown): Promise<T> {
      switch (method) {
        case 'session/create':
          return advertised as T;
        case 'session/setPermissionMode':
          return (await update(params)) as T;
        case 'session/close':
          return undefined as T;
        default:
          throw new Error('Unexpected request: ' + method);
      }
    },
    subscribe() {
      return () => {};
    },
  };
  return createAgentChatSession(connection, {
    provider: advertised.provider,
    applicationId: 'test',
    cwd: '.',
  });
}

test('permission mode updates are scoped and confirmed before more sends', async () => {
  const confirmation = Promise.withResolvers<{activeMode: string}>();
  const updates: unknown[] = [];
  const agent = await setup(session, (params) => {
    updates.push(params);
    return confirmation.promise;
  });
  const permissions = agent.chat.permissions!;
  expect(await permissions.select('unknown')).toBe(false);
  expect(updates).toEqual([]);
  const selecting = permissions.select('edit');
  expect(permissions.state).toEqual({activeMode: 'ask', pending: true});
  expect(updates).toEqual([{sessionId: 'test', mode: 'edit'}]);
  expect(await permissions.select('ask')).toBe(false);
  agent.chat.state.draft = 'on hold';
  expect(await agent.chat.send()).toBe(false);
  expect(agent.chat.state.draft).toBe('on hold');
  confirmation.resolve({activeMode: 'edit'});
  expect(await selecting).toBe(true);
  expect(permissions.state).toEqual({activeMode: 'edit', pending: false});
  await agent.dispose();
  expect(await permissions.select('ask')).toBe(false);
});

test('an unconfirmed mode blocks later turns and legacy sessions omit the selector', async () => {
  const agent = await setup(session, async () => {
    throw new Error('connection lost');
  });
  const permissions = agent.chat.permissions!;
  expect(await permissions.select('edit')).toBe(false);
  expect(permissions.state).toMatchObject({
    activeMode: 'ask',
    pending: false,
    error: expect.any(String),
  });
  agent.chat.state.draft = 'should not send';
  expect(await agent.chat.send()).toBe(false);
  await agent.dispose();

  const legacy = await setup({...session, permissions: undefined}, async () => {
    throw new Error('legacy sessions must not request a policy change');
  });
  expect(legacy.chat.permissions).toBeUndefined();
  await legacy.dispose();
});

test('starting policies report the active mode without installing a live selector', async () => {
  const agent = await setup(
    {...session, permissions: {...session.permissions!, change: 'newSession'}},
    async () => {
      throw new Error(
        'starting policies must not use the idle update endpoint'
      );
    }
  );
  expect(agent.session.permissions?.activeMode).toBe('ask');
  expect(agent.chat.permissions).toBeUndefined();
  await agent.dispose();
});
