import {createFrame} from '@frame/core';
import type {FrameShellOptions} from '@frame/core';

const shell: FrameShellOptions = {
  mode: 'web',
  navigation: {
    items: [{id: 'help', type: 'link', label: 'Help', href: '/help'}],
  },
};
const frame = createFrame({shell});
frame.shell.navigation.register({
  id: 'run',
  type: 'action',
  label: 'Run',
  run() {},
});
const mode: 'desktop' | 'web' = frame.shell.mode.value;
// @ts-expect-error web shells require explicit navigation configuration.
const invalid: FrameShellOptions = {mode: 'web'};
void [mode, invalid];
frame.dispose();
