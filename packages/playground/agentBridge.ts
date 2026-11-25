import {spawn, type ChildProcessWithoutNullStreams} from 'node:child_process';
import {createHash, randomUUID} from 'node:crypto';
import {once} from 'node:events';
import {mkdir, readFile, rename, rm, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {createInterface} from 'node:readline';
import type {Plugin} from 'vite';

/** Serves the local playground's explicit Frame Server connection. */
export function agentBridge(): Plugin {
  const token = randomUUID();
  const clients = new Map<
    string,
    {owner: string; child: ChildProcessWithoutNullStreams}
  >();
  const opening = new Map<string, string>();
  const ownedByAnotherClient = (client: string) =>
    [
      ...opening.values(),
      ...Array.from(clients.values(), ({owner}) => owner),
    ].some((owner) => owner !== client);
  return {
    name: 'frame-playground-agent',
    apply: 'serve',
    transformIndexHtml: () => [
      {tag: 'meta', attrs: {name: 'frame-playground-token', content: token}},
    ],
    configureServer(server) {
      server.httpServer?.once('close', () => {
        for (const {child} of clients.values()) child.kill();
      });
      server.middlewares.use('/api/agent', async (request, response) => {
        const host = request.headers.host ?? '';
        if (
          !/^127\.0\.0\.1:\d+$/.test(host) ||
          (request.headers.origin &&
            request.headers.origin !== 'http://' + host)
        ) {
          response.writeHead(403).end();
          return;
        }
        const url = new URL(request.url ?? '/', 'http://' + host);
        const client = url.searchParams.get('client');
        if (
          url.searchParams.get('token') !== token ||
          !client ||
          !/^[\da-f-]{36}$/.test(client)
        ) {
          response.writeHead(403).end();
          return;
        }
        const mode = url.searchParams.get('mode') ?? 'shared';
        if (mode !== 'private' && mode !== 'shared') {
          response.writeHead(403).end();
          return;
        }
        const executable = process.env.FRAME_PLAYGROUND_SERVER;
        const config = process.env.FRAME_PLAYGROUND_CONFIG;
        const workspace = process.env.FRAME_PLAYGROUND_WORKSPACE;
        if (url.searchParams.has('history')) {
          if (!config || !workspace) {
            response.writeHead(503).end();
            return;
          }
          try {
            const {dir} = await playgroundState(
              server.config.root,
              config,
              workspace
            );
            const file = join(dir, 'conversations.json');
            if (request.method === 'GET') {
              const saved = await readFile(file).catch((error) => {
                if (error.code === 'ENOENT')
                  return Buffer.from('{"version":1,"chats":[]}');
                throw error;
              });
              response
                .writeHead(200, {
                  'Content-Type': 'application/json',
                  'Cache-Control': 'no-store',
                })
                .end(saved);
            } else if (request.method === 'PUT') {
              if (ownedByAnotherClient(client)) {
                response.writeHead(409).end();
                return;
              }
              const chunks: Buffer[] = [];
              let size = 0;
              for await (const chunk of request) {
                size += chunk.length;
                if (size > 128 * 1024 * 1024) {
                  response.writeHead(413).end();
                  return;
                }
                chunks.push(chunk);
              }
              const saved = JSON.parse(Buffer.concat(chunks).toString('utf8'));
              if (
                saved?.version !== 1 ||
                !Array.isArray(saved.chats) ||
                saved.chats.some(
                  (chat: {timelines?: {session?: {ephemeral?: boolean}}[]}) =>
                    !Array.isArray(chat?.timelines) ||
                    chat.timelines.some(
                      ({session}) => session?.ephemeral === true
                    )
                )
              ) {
                response.writeHead(400).end();
                return;
              }
              await writeJson(file, saved);
              response.writeHead(204).end();
            } else response.writeHead(405).end();
          } catch {
            response.writeHead(500).end();
          }
          return;
        }
        if (request.method === 'POST') {
          const entry = clients.get(mode);
          if (!entry || entry.owner !== client || !entry.child.stdin.writable) {
            response.writeHead(409).end();
            return;
          }
          const chunks: Buffer[] = [];
          let size = 0;
          for await (const chunk of request) {
            size += chunk.length;
            if (size > 10 * 1024 * 1024) {
              response.writeHead(413).end();
              return;
            }
            chunks.push(chunk);
          }
          entry.child.stdin.write(Buffer.concat(chunks));
          response.writeHead(204).end();
          return;
        }
        const previous = clients.get(mode);
        if (request.method === 'GET' && previous?.owner === client) {
          // A refreshed tab can reconnect after its previous runtime has drained.
          await once(previous.child, 'close', {
            signal: AbortSignal.timeout(15000),
          }).catch(() => {});
        }
        if (response.destroyed) return;
        if (
          request.method !== 'GET' ||
          clients.has(mode) ||
          opening.has(mode) ||
          ownedByAnotherClient(client)
        ) {
          response.writeHead(409).end();
          return;
        }
        response.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-store',
        });
        function send(event: string, data: unknown) {
          if (!response.destroyed && !response.writableEnded)
            response.write(
              'event: ' + event + '\ndata: ' + JSON.stringify(data) + '\n\n'
            );
        }
        if (!executable || !config || !workspace) {
          send(
            'closed',
            'Set the Frame Server executable, configuration and workspace before starting the playground.'
          );
          response.end();
          return;
        }
        opening.set(mode, client);
        let configurationFile: string | undefined;
        try {
          const {settings, dir, applicationId} = await playgroundState(
            server.config.root,
            config,
            workspace
          );
          const isolated = mode === 'private';
          const codexDir = join(dir, 'codex');
          const claudeDir = join(dir, 'claude');
          const sharedOnlyProviders = Object.keys(
            settings.agentConfiguration ?? {}
          ).filter((provider) => provider !== 'codex' && provider !== 'claude');
          if (isolated) {
            await Promise.all([
              mkdir(codexDir, {recursive: true, mode: 0o700}),
              mkdir(claudeDir, {recursive: true, mode: 0o700}),
            ]);
            settings.connectors ??= {};
            for (const [provider, names] of [
              ['codex', {CODEX_HOME: codexDir, CODEX_SQLITE_HOME: codexDir}],
              ['claude', {CLAUDE_CONFIG_DIR: claudeDir}],
            ] as const) {
              const connector = settings.connectors[provider];
              settings.connectors[provider] = {
                ...connector,
                env: {...connector?.env, ...names},
              };
            }
            settings.agentConfiguration ??= {};
            for (const provider of sharedOnlyProviders)
              delete settings.agentConfiguration[provider];
          }
          const file = join(dir, mode + '-' + randomUUID() + '-host.json');
          configurationFile = file;
          await writeJson(file, {
            ...settings,
            historyPath: join(dir, mode + '-sessions.json'),
            allowAllHistory: false,
            allowDesktopHistorySync: false,
          });
          if (response.destroyed) return;
          const cwd = resolve(workspace);
          const child = spawn(resolve(executable), ['--config', file], {
            cwd,
            windowsHide: true,
            stdio: 'pipe',
          });
          clients.set(mode, {owner: client, child});
          child.stdin.on('error', () => {});
          child.stderr.resume();
          const lines = createInterface({input: child.stdout});
          lines.on('line', (line) => send('line', line + '\n'));
          child.once('spawn', () =>
            send('ready', {
              applicationId,
              cwd,
              privateProfiles: {codex: codexDir, claude: claudeDir},
              windows: process.platform === 'win32',
            })
          );
          child.once('error', () =>
            send('closed', 'Frame Server could not start.')
          );
          child.once('close', () => {
            void rm(file, {force: true}).catch(() => {});
            if (clients.get(mode)?.child === child) clients.delete(mode);
            lines.close();
            send('closed', 'Frame Server disconnected.');
            response.end();
          });
          configurationFile = undefined;
          response.on('close', () => child.stdin.end());
        } catch {
          send('closed', 'Could not read the Frame Server configuration.');
          response.end();
        } finally {
          opening.delete(mode);
          if (configurationFile)
            await rm(configurationFile, {force: true}).catch(() => {});
        }
      });
    },
  };
}

/** Resolves history paths from trusted host configuration and workspace identity. */
async function playgroundState(root: string, config: string, workspace: string) {
  const settings = JSON.parse(
    (await readFile(resolve(config), 'utf8')).replace(/^\uFEFF/, '')
  );
  const {applicationId} = settings;
  if (typeof applicationId !== 'string' || !applicationId)
    throw new Error('Frame Server configuration needs an applicationId.');
  const key = createHash('sha256')
    .update(JSON.stringify([applicationId, resolve(workspace)]))
    .digest('hex')
    .slice(0, 16);
  const dir = join(
    resolve(
      process.env.FRAME_PLAYGROUND_HISTORY ??
        resolve(root, '../../.ai-workspace/playground/history')
    ),
    key
  );
  await mkdir(dir, {recursive: true, mode: 0o700});
  return {settings, applicationId, dir};
}

/** Replaces a complete JSON file without exposing a partially written snapshot. */
async function writeJson(file: string, value: unknown) {
  const temporary = file + '.' + randomUUID() + '.tmp';
  try {
    await writeFile(temporary, JSON.stringify(value), {mode: 0o600});
    await rename(temporary, file);
  } finally {
    await rm(temporary, {force: true});
  }
}
