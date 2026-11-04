import {createShellFixture} from '../shellFixture';
import {createApp, h, ref, onMounted} from 'vue';
import {FrameShell} from '@frame/core';
import '../../../packages/core/src/styles/index.scss';

const {frame, primary, secondary, bottom} = createShellFixture();
const navigation = frame.surfaces.navigationBars.register({
  id: 'main',
  label: 'Navigation bar',
  display: 'both',
  placement: {edge: 'top'},
}).controller;
const selected = ref('Alpha'),
  calls = ref(0);
let mounts = 0;
for (const label of ['Alpha', 'Beta', 'Disabled'])
  navigation.registerItem({
    id: label,
    type: 'action',
    label,
    icon:
      label === 'Alpha'
        ? {
            render: () =>
              h('svg', {'data-test-icon': 'alpha', viewBox: '0 0 16 16'}, [
                h('path', {d: 'M2 2h12v12H2z'}),
              ]),
          }
        : undefined,
    badge: 4,
    disabled: label === 'Disabled',
    active: () => selected.value === label,
    run: () => {
      selected.value = label;
      calls.value++;
    },
  });
navigation.registerItem({
  id: 'separator',
  type: 'separator',
  label: 'Divider',
});
navigation.registerItem({
  id: 'link',
  type: 'link',
  label: 'Go home',
  href: '#home',
  onNavigate: () => {
    calls.value++;
  },
});
navigation.registerItem({
  id: 'native',
  type: 'link',
  label: 'Native link',
  href: '#native',
});
navigation.registerItem({
  id: 'menu',
  type: 'dropdown',
  label: 'Options',
  items: [
    {
      id: 'nested',
      type: 'dropdown',
      label: 'Nested',
      items: [
        {
          id: 'nested-action',
          type: 'action',
          label: 'Run nested',
          run: () => {
            calls.value++;
          },
        },
      ],
    },
    {
      id: 'nested-link',
      type: 'link',
      label: 'Menu link',
      href: '#menu-link',
      onNavigate: () => {
        calls.value++;
      },
    },
  ],
});
const content = {
  setup() {
    onMounted(() => {
      mounts++;
    });
    return () =>
      h('input', {'aria-label': 'Retained input', defaultValue: 'draft'});
  },
};
primary.registerItem({
  id: 'view',
  label: 'Sidebar content',
  component: content,
});
frame.panels.getItemPanel('view')?.open('view');
secondary.registerItem({
  id: 'secondary',
  label: 'Secondary content',
  component: content,
});
frame.panels.getItemPanel('secondary')?.open('secondary');
bottom.registerItem({id: 'panel', label: 'Panel content', component: content});
frame.panels.getItemPanel('panel')?.open('panel');
frame.setWorkspacePane(frame.workspace.activePane.value, {
  label: 'Workspace draft',
  component: content,
});
(globalThis as any).__navFrame = frame;
(globalThis as any).__navMounts = () => mounts;
createApp({
  setup: () => () =>
    h('div', [
      h('output', `Calls ${calls.value}`),
      ...(['top', 'bottom', 'left', 'right'] as const).map((position) =>
        h(
          'button',
          {
            onClick: () =>
              frame.placement.place(navigation.ref, {edge: position}),
          },
          `Dock ${position}`
        )
      ),
      h(
        'button',
        {
          onClick: () => navigation.setVisible(!navigation.visible.value),
        },
        'Toggle navigation'
      ),
      h(
        'button',
        {onClick: () => navigation.setSize('compact')},
        'Compact API'
      ),
      h('button', {onClick: () => navigation.setDisplay('text')}, 'Text API'),
      h(
        'button',
        {
          onClick: () => {
            for (let i = 0; i < 60; i++)
              navigation.registerItem({
                id: `extra-${i}`,
                type: 'action',
                label: `Extra ${i}`,
                run() {},
              });
          },
        },
        'Add overflow'
      ),
      h(FrameShell, {frame, style: 'height:650px;min-height:0'}),
    ]),
}).mount('#app');

Object.assign(window, {
  shellFixture: {frame, primary, secondary, bottom, navigation},
});
