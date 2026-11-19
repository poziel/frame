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

const routed = createFrame({
  shell: {
    mode: 'web',
    navigation: {
      adapter: {
        navigate: ({id, href}) => {
          void [id, href];
        },
      },
      items: [
        {
          id: 'reports',
          type: 'destination',
          label: 'Reports',
          href: '/reports',
        },
      ],
    },
  },
});
routed.shell.navigation.setItemActive('reports', true);
routed.shell.navigation.setItemAvailable('reports', false);
routed.shell.navigation.update('reports', {label: 'Analytics'});
routed.dispose();
