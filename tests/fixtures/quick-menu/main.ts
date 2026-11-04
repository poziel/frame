import {createApp, h, reactive} from 'vue';
import {
  FrameQuickMenu,
  type QuickMenuItem,
} from '../../../packages/core/src/index';

const state = reactive({searchable: false, accepted: 0, actions: 0, resets: 0});
const items: QuickMenuItem[] = [
  {
    id: 'alpha',
    label: 'Alpha',
    icon: 'layout',
    selected: true,
    shortcut: 'Ctrl+K',
    sectionLabel: 'Visibility',
    actions: [
      {
        id: 'eye',
        label: 'Toggle Alpha visibility',
        icon: 'eye',
        visibility: 'active',
        run: () => {
          state.actions++;
        },
      },
    ],
  },
  {
    id: 'beta',
    label: 'Beta',
    icon: 'list-flat',
    detail: 'Secondary information',
    separatorBefore: true,
    sectionLabel: 'Options',
  },
];
Object.assign(window, {quickMenuFixture: state});
createApp({
  render: () =>
    h(FrameQuickMenu, {
      title: 'Reusable menu',
      items,
      searchable: state.searchable,
      headerActions: [
        {
          id: 'reset',
          label: 'Reset choices',
          icon: 'refresh',
          run: () => {
            state.resets++;
          },
        },
      ],
      onAccept: () => {
        state.accepted++;
      },
    }),
}).mount('#app');
