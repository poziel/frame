import {createShellFixture, resizeFixturePanel} from '../shellFixture';
import {createApp, defineComponent, h, ref} from 'vue';
import {FrameShell, FrameIcon} from '@frame/core';
import '../../../packages/core/src/styles/index.scss';

const {frame, primary, secondary, bottom} = createShellFixture();
resizeFixturePanel(frame, 'secondary', 560);
const icon = defineComponent({
  setup: () => () => h(FrameIcon, {name: 'comment-discussion', size: 16}),
});
const runs = ref(0);
const content = defineComponent({
  setup() {
    const value = ref('Draft message');
    return () =>
      h('input', {
        id: 'draft',
        value: value.value,
        'aria-label': 'Draft message',
        onInput: (event: Event) =>
          (value.value = (event.target as HTMLInputElement).value),
      });
  },
});
for (const [id, label] of [
  ['chat', 'Chat'],
  ['codex', 'Codex'],
  ['claude', 'Claude Code'],
])
  secondary.registerItem({
    id,
    label,
    icon,
    component: content,
    badge: id === 'chat' ? 3 : undefined,
    actions:
      id === 'chat'
        ? [
            {
              id: 'new',
              label: 'New Chat',
              icon,
              run() {
                runs.value++;
              },
            },
            {
              id: 'settings',
              label: 'Chat Settings',
              icon,
              run() {
                runs.value += 10;
              },
            },
            {
              id: 'disabled',
              label: 'Unavailable action',
              icon,
              disabled: true,
              run() {
                runs.value += 100;
              },
            },
          ]
        : [],
  });
secondary.open('chat');
createApp({
  setup: () => () =>
    h('div', [
      h(
        'button',
        {
          id: 'narrow',
          onClick: () => resizeFixturePanel(frame, 'secondary', 160),
        },
        'Narrow'
      ),
      h(
        'button',
        {
          id: 'medium',
          onClick: () => resizeFixturePanel(frame, 'secondary', 340),
        },
        'Medium'
      ),
      h(
        'button',
        {
          id: 'wide',
          onClick: () => resizeFixturePanel(frame, 'secondary', 560),
        },
        'Wide'
      ),
      h(
        'button',
        {id: 'open-chat', onClick: () => secondary.open('chat')},
        'Open Chat'
      ),
      h('output', {id: 'runs'}, runs.value),
      h(
        'output',
        {id: 'display-state'},
        secondary.bars.get('main')!.display.value
      ),
      h('output', {id: 'size-state'}, secondary.bars.get('main')!.size.value),
      h(
        'output',
        {id: 'side-state'},
        frame.placement.nodeFor({kind: 'panel', id: 'primary'}) ?? ''
      ),
      h(
        'output',
        {id: 'region-state'},
        frame.panels.getItemPanel('chat')?.id ?? ''
      ),
      h(FrameShell, {
        frame,
        titleText: 'Secondary views',
        style: 'height:650px;min-height:0',
      }),
    ]),
}).mount('#app');

Object.assign(window, {shellFixture: {frame, primary, secondary, bottom}});
