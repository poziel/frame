import {defineConfig} from 'vite';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const require = createRequire(
  new URL('../../packages/docs/package.json', import.meta.url)
);
const vue = require('@vitejs/plugin-vue').default;
const source = fileURLToPath(
  new URL('../../packages/core/src', import.meta.url)
);

export default defineConfig({
  root: fileURLToPath(new URL('../..', import.meta.url)),
  plugins: [vue()],
  server: {host: '127.0.0.1', port: 15903, strictPort: true},
  resolve: {
    dedupe: ['vue'],
    alias: [
      {
        find: /^@frame\/core\/modules\/(.+)$/,
        replacement: `${source}/modules/$1/index.ts`,
      },
      {find: '@frame/core', replacement: `${source}/index.ts`},
    ],
  },
});
