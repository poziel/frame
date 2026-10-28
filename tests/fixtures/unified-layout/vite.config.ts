import {defineConfig} from 'vite';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const require = createRequire(
  new URL('../../../packages/docs/package.json', import.meta.url)
);
const vue = require('@vitejs/plugin-vue').default;

export default defineConfig({
  root: fileURLToPath(new URL('../../..', import.meta.url)),
  plugins: [vue()],
  server: {port: 1489, strictPort: true},
  resolve: {dedupe: ['vue']},
  optimizeDeps: {
    entries: ['tests/fixtures/unified-layout/index.html'],
    include: ['vue', 'reka-ui'],
  },
});
