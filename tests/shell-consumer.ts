import {createFrame} from '@frame/core';
import type {FrameShellOptions} from '@frame/core';
import {defineComponent} from 'vue';

const shell: FrameShellOptions = {
  mode: 'web',
  headerMenus: {
    trailing: [
      {
        id: 'profile',
        type: 'custom',
        label: 'Profile',
        component: defineComponent({setup: () => () => null}),
        props: {name: 'Developer'},
      },
    ],
  },
  navigation: {
    items: [{id: 'help', type: 'link', label: 'Help', href: '/help'}],
    display: 'icons',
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
const display: 'icons' | 'text' | 'both' = frame.shell.navigationDisplay.value;
const accepted: boolean = frame.shell.setNavigationDisplay('text');
const effectiveDisplay: 'icons' | 'text' | 'both' =
  frame.shell.effectiveNavigationDisplay.value;
// @ts-expect-error navigation display only accepts the shared display modes.
frame.shell.setNavigationDisplay('invalid');
// @ts-expect-error the host preference is read-only outside its guarded setter.
frame.shell.navigationDisplay.value = 'both';
void [display, accepted, effectiveDisplay];
// @ts-expect-error web shells require explicit navigation configuration.
const invalid: FrameShellOptions = {mode: 'web'};
void [mode, invalid];
// @ts-expect-error desktop headers are required, including the default shell.
const hiddenDesktop: FrameShellOptions = {header: false};
void hiddenDesktop;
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

const placed = createFrame({
  shell: {
    mode: 'web',
    header: false,
    footer: true,
    navigation: {placement: 'left', collapsed: true, items: []},
  },
});
placed.shell.setNavigationPlacement('right');
placed.shell.setHeaderVisible(true);
placed.shell.setNavigationCollapsed(false);
placed.shell.toggleNavigationCollapsed();
placed.status.setBarVisible(false);
// @ts-expect-error protected navigation cannot be placed at the footer.
placed.shell.setNavigationPlacement('bottom');
placed.dispose();

const fixed = createFrame({shell: {mode: 'web', navigation: {items: []}}});
// @ts-expect-error shell identity is fixed for the lifetime of an instance.
fixed.shell.mode.value = 'desktop';
// @ts-expect-error runtime mode switching is not a shell operation.
fixed.shell.setMode('desktop');
// @ts-expect-error switching opt-in is no longer a construction option.
createFrame({shell: {allowRuntimeSwitching: true}});
fixed.dispose();
