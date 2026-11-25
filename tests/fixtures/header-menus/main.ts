import {createApp, defineComponent, h, ref, onBeforeUnmount} from 'vue';
import {createFrame, FrameRoot, FrameIcon} from '@frame/core';
import '../../../packages/core/src/styles/index.scss';
import './style.css';

const centerVisible = ref(true);
const calls = ref(0);
const mounts: Record<string, number> = {};
const unmounts: Record<string, number> = {};
const custom = defineComponent({
  props: {label: {type: String, required: true}},
  setup(props) {
    mounts[props.label] = (mounts[props.label] ?? 0) + 1;
    onBeforeUnmount(() => {
      unmounts[props.label] = (unmounts[props.label] ?? 0) + 1;
    });
    const value = ref('');
    return () =>
      h('div', {class: 'custom-group'}, [
        h('input', {
          'aria-label': props.label,
          value: value.value,
          onInput: (event: Event) => {
            value.value = (event.target as HTMLInputElement).value;
          },
          style: 'width:120px',
        }),
        h(
          'button',
          {
            class: 'custom-control',
            'aria-label': `${props.label} control`,
            onClick: () => {
              calls.value++;
            },
          },
          'C'
        ),
      ]);
  },
});
const frame = createFrame({
  shell: {
    mode:
      new URLSearchParams(location.search).get('shell') === 'desktop'
        ? 'desktop'
        : 'web',
    navigation: {
      placement: 'left',
      items: [
        {
          id: 'home',
          type: 'action',
          label: 'Home',
          icon: () => h(FrameIcon, {name: 'home'}),
          run() {},
        },
        {
          id: 'pages',
          type: 'dropdown',
          label: 'Pages',
          icon: () => h(FrameIcon, {name: 'book'}),
          items: [
            {id: 'overview', type: 'action', label: 'Overview', run() {}},
          ],
        },
      ],
    },
    headerMenus: {
      leading: [
        {id: 'heading', type: 'title', label: 'Workspace'},
        {
          id: 'run',
          type: 'action',
          label: 'Create',
          run: () => {
            calls.value++;
          },
        },
        {
          id: 'draft',
          type: 'custom',
          label: 'Leading draft',
          component: custom,
          props: {label: 'Leading draft'},
        },
        {
          id: 'tools',
          type: 'dropdown',
          label: 'Header tools',
          items: [
            {id: 'tools-title', type: 'title', label: 'Custom controls'},
            {
              id: 'editor',
              type: 'custom',
              label: 'Nested draft',
              component: custom,
              props: {label: 'Nested draft'},
            },
            {id: 'separator', type: 'separator'},
            {
              id: 'apply',
              type: 'action',
              label: 'Apply',
              run: () => {
                calls.value++;
              },
            },
          ],
        },
      ],
      trailing: [
        {id: 'help', type: 'link', label: 'Help', href: '#help'},
        {
          id: 'account',
          type: 'custom',
          label: 'Trailing draft',
          component: custom,
          props: {label: 'Trailing draft'},
        },
      ],
    },
  },
});
Object.assign(window, {
  headerMenusFixture: {frame, centerVisible, calls, mounts, unmounts, custom},
});
createApp({
  setup: () => () =>
    h(
      FrameRoot,
      {frame, appName: 'Header fixture'},
      {
        default: () => h('p', 'Workspace'),
        'header-leading': () =>
          h('button', {'aria-label': 'Legacy leading'}, 'Legacy'),
        'header-trailing': () =>
          h('input', {'aria-label': 'Legacy trailing', style: 'width:100px'}),
        'header-center': () =>
          centerVisible.value
            ? h('input', {
                'aria-label': 'Center control',
                style: 'width:100%',
              })
            : null,
      }
    ),
}).mount('#app');
document.body.style.margin = '0';
document.documentElement.style.height = '100%';
document.body.style.height = '100%';
document.getElementById('app')!.style.height = '100%';
