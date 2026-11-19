import {realpath} from 'node:fs/promises';
import {createInterface} from 'node:readline';
import {stripVTControlCharacters} from 'node:util';
import {watch} from 'vue';
import {createAgentChatSession} from '../../../core/src/modules/chat/services/agents/agentChatSession';
import {createJsonLineAgentConnection} from '../../../core/src/modules/chat/services/agents/jsonLineAgentConnection';
import type {AgentProvider} from '../../../core/src/modules/chat/types/agentTypes';

/** Retains line breaks and tabs while preventing terminal control sequences. */
function terminalText(text: string): string {
  return stripVTControlCharacters(text).replace(
    /[\x00-\x08\x0b-\x1f\x7f-\x9f]/g,
    ''
  );
}

/** Reports a local or provider error without terminal control characters. */
function reportError(error: unknown): void {
  console.error(
    terminalText(error instanceof Error ? error.message : String(error))
  );
}

const providers: readonly string[] = [
  'codex',
  'claude',
  'gemini',
  'copilot',
  'opencode',
];
const [executable, config, provider, directory, applicationId, model] =
  Bun.argv.slice(2);
if (
  !executable ||
  !config ||
  !provider ||
  !providers.includes(provider) ||
  !directory ||
  !applicationId
) {
  throw new Error(
    'Usage: bun packages/docs/examples/agent-chat/main.ts <server> <config> <provider> <cwd> <application-id> [model]'
  );
}

const cwd = await realpath(directory);
const server = Bun.spawn([executable, '--config', config], {
  stdin: 'pipe',
  stdout: 'pipe',
  stderr: 'inherit',
});
const decoder = new TextDecoder();
const subscribers = new Set<(chunk: string) => void>();
const connection = createJsonLineAgentConnection(
  {
    write(line) {
      server.stdin.write(line);
      server.stdin.flush();
    },
    subscribe(listener) {
      subscribers.add(listener);
      return () => {
        subscribers.delete(listener);
      };
    },
  },
  {turnTimeoutMs: 120000}
);
const readOutput = (async () => {
  try {
    for await (const chunk of server.stdout) {
      const text = decoder.decode(chunk, {stream: true});
      for (const subscriber of subscribers) subscriber(text);
    }
    connection.dispose(new Error('Frame agent server closed its output.'));
  } catch (error) {
    connection.dispose(
      error instanceof Error ? error : new Error(String(error))
    );
  }
})();

try {
  const agent = await createAgentChatSession(connection, {
    provider: provider as AgentProvider,
    applicationId,
    cwd,
    model,
  });
  const {chat} = agent;
  const input = createInterface({input: process.stdin});
  const printed = new Map<string, string>();
  let approvalId: string | undefined;
  const stopWatching = watch(
    () => chat.state.messages.at(-1),
    (message) => {
      if (message?.role !== 'assistant') return;
      for (const part of message.parts) {
        if (part.type !== 'message' || part.phase === 'intermediate') continue;
        const previous = printed.get(part.id) ?? '';
        if (part.text === previous) continue;
        const next = part.text.startsWith(previous)
          ? part.text.slice(previous.length)
          : '\nUpdated reply: ' + part.text;
        process.stdout.write(terminalText(next));
        printed.set(part.id, part.text);
      }
      const approval = message.parts.find(
        (part) => part.type === 'approval' && part.status === 'pending'
      );
      if (approval && approval.id !== approvalId) {
        console.log(
          '\nApproval requested: ' +
            terminalText(approval.text) +
            (approval.detail ? '\n' + terminalText(approval.detail) : '') +
            '\nEnter /allow or /deny.'
        );
      }
      approvalId = approval?.id;
    },
    {deep: true, flush: 'sync'}
  );
  console.log(
    'Connected: ' + agent.session.provider,
    agent.session.capabilities
  );
  console.log(
    'Enter a prompt, /models to list models, /stop to cancel, or /quit to close.'
  );
  input.on('SIGINT', () => input.close());
  try {
    const inputClosed = new Promise<void>((resolve) => {
      input.once('close', resolve);
      input.on('line', (line) => {
        if (line === '/quit') return input.close();
        if (line === '/stop') return chat.stop();
        if (line === '/models') {
          void connection
            .request('models/list', {sessionId: agent.session.sessionId})
            .then(
              (models) =>
                console.log('Available models:', JSON.stringify(models)),
              reportError
            );
          return;
        }
        if (line === '/allow' || line === '/deny') {
          if (
            !approvalId ||
            !chat.resolveApproval(
              approvalId,
              line === '/allow' ? 'allow' : 'deny'
            )
          )
            console.log('There is no pending approval.');
          return;
        }
        if (!line.trim() || chat.state.busy) return;
        chat.state.draft = line;
        printed.clear();
        void chat
          .send()
          .then(() => {
            const reply = chat.state.messages.at(-1);
            console.log(
              '\nTurn ' +
                reply?.status +
                (reply?.error ? ': ' + terminalText(reply.error) : '')
            );
          })
          .catch(reportError);
      });
    });
    await Promise.race([inputClosed, readOutput]);
  } finally {
    input.close();
    stopWatching();
    await agent.dispose();
  }
} catch (error) {
  reportError(error);
  process.exitCode = 1;
} finally {
  try {
    await connection.request('shutdown', {});
  } catch {
    server.kill();
  } finally {
    connection.dispose();
    server.stdin.end();
    await server.exited;
    await readOutput;
  }
}
