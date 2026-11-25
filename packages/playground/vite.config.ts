import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import vue from '@vitejs/plugin-vue';
import {defineConfig} from 'vite';
import {agentBridge} from './agentBridge.ts';

export default defineConfig({
  plugins: [vue(), agentBridge()],
  resolve: {
    alias: [
      {
        find: /^@frame\/core$/,
        replacement: fileURLToPath(
          new URL('../core/src/index.ts', import.meta.url)
        ),
      },
      ...['chat', 'viewer'].map((name) => ({
        find: `@frame/core/modules/${name}`,
        replacement: fileURLToPath(
          new URL(`../core/src/modules/${name}/index.ts`, import.meta.url)
        ),
      })),
    ],
  },
  server: {
    host: '127.0.0.1',
    port: 1422,
    strictPort: true,
    cors: false,
    fs: {
      deny: [
        '.env',
        '.env.*',
        '*.{crt,pem}',
        '**/.git/**',
        '**/.ai-workspace/**',
        ...(process.env.FRAME_PLAYGROUND_CONFIG
          ? [resolve(process.env.FRAME_PLAYGROUND_CONFIG).replaceAll('\\', '/')]
          : []),
        ...(process.env.FRAME_PLAYGROUND_HISTORY
          ? [
              resolve(process.env.FRAME_PLAYGROUND_HISTORY).replaceAll(
                '\\',
                '/'
              ) + '/**',
            ]
          : []),
      ],
    },
  },
});
