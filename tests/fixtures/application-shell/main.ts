import {createApp, defineComponent, h, ref} from 'vue';
import {createFrame, FrameRoot} from '@frame/core';
import '../../../packages/core/src/styles/index.scss';

const calls = ref(0);
const web = createFrame({
  shell: {
    mode: 'web',
    navigation: {
      items: [
        {
          id: 'run',
          type: 'action',
          label: 'Run',
          badge: 3,
          run: () => {
            calls.value++;
          },
        },
        {id: 'help', type: 'link', label: 'Help', href: '#help'},
        {
          id: 'tools',
          type: 'dropdown',
          label: 'Tools',
          items: [
            {
              id: 'nested',
              type: 'action',
              label: 'Nested action',
              run: () => {
                calls.value++;
              },
            },
          ],
        },
      ],
    },
  },
});
const desktop = createFrame();
const input = (label: string) =>
  defineComponent({
    setup() {
      const value = ref('');
      return () =>
        h('input', {
          'aria-label': label,
          value: value.value,
          onInput: (event: Event) => {
            value.value = (event.target as HTMLInputElement).value;
          },
        });
    },
  });
const panel = web.panels.register({
  id: 'inspector',
  label: 'Inspector',
  placement: {edge: 'right'},
}).controller;
panel.registerItem({
  id: 'properties',
  label: 'Properties',
  component: input('Panel draft'),
  maximizable: true,
});
panel.open();
const workspace = input('Workspace draft');
const snapshot = web.exportLayout();
Object.assign(window, {shellsFixture: {web, desktop, panel, snapshot}});
createApp({
  setup: () => () =>
    h('div', {class: 'shell-fixture'}, [
      h('section', {'aria-label': 'Web application'}, [
        h(
          FrameRoot,
          {
            frame: web,
            menuItems: [{id: 'desktop-only', label: 'Desktop only'}],
          },
          {default: () => h(workspace)}
        ),
        h('output', String(calls.value)),
      ]),
      h('section', {'aria-label': 'Desktop application'}, [
        h(
          FrameRoot,
          {frame: desktop},
          {default: () => h('p', 'Desktop content')}
        ),
      ]),
    ]),
}).mount('#app');
