import {createApp, defineComponent, h, ref, onBeforeUnmount} from 'vue';
import {createFrame, FrameRoot, FrameIcon} from '@frame/core';
import '../../../packages/core/src/styles/index.scss';

const calls = ref(0);
const route = ref(new URLSearchParams(location.search).get('page') ?? 'home');
const routes: string[] = [];
const syncRoute = () => {
  route.value = new URLSearchParams(location.search).get('page') ?? 'home';
};
window.addEventListener('popstate', syncRoute);
const web = createFrame({
  shell: {
    mode: 'web',
    allowRuntimeSwitching: true,
    navigation: {
      adapter: {
        navigate(destination) {
          routes.push(destination.id);
          history.pushState(null, '', destination.href);
          route.value = destination.id;
        },
      },
      items: [
        {
          id: 'home',
          type: 'destination',
          label: 'Home',
          icon: () => h(FrameIcon, {name: 'home'}),
          href: '?page=home',
          active: () => route.value === 'home',
        },
        {
          id: 'reports',
          type: 'destination',
          label: 'Reports',
          icon: () => h(FrameIcon, {name: 'graph'}),
          href: '?page=reports',
          active: () => route.value === 'reports',
        },
        {
          id: 'new-tab',
          type: 'destination',
          label: 'New tab',
          href: '?page=reports',
          target: '_blank',
          rel: 'noopener',
        },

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
          icon: () => h(FrameIcon, {name: 'tools'}),
          items: [
            {
              id: 'settings',
              type: 'destination',
              label: 'Settings page',
              icon: () => h(FrameIcon, {name: 'settings-gear'}),
              href: '?page=settings',
              active: () => route.value === 'settings',
            },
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
const headerInput = input('Header draft');
const snapshot = web.exportLayout();
Object.assign(window, {
  shellsFixture: {web, desktop, panel, snapshot, route, routes},
});
createApp({
  setup: () => {
    onBeforeUnmount(() => window.removeEventListener('popstate', syncRoute));
    return () =>
      h('div', {class: 'shell-fixture'}, [
        h('section', {'aria-label': 'Web application'}, [
          h(
            FrameRoot,
            {
              frame: web,
              appName: 'Fixture app',
              appIcon: () =>
                h(FrameIcon, {name: 'beaker', 'data-fixture-app-icon': 'true'}),
              menuItems: [{id: 'desktop-only', label: 'Desktop only'}],
            },
            {
              default: () => h(workspace),
              'header-leading': () =>
                h('button', {'aria-label': 'Header breadcrumb'}, 'Breadcrumbs'),
              'header-center': () => h(headerInput),
              'header-trailing': () =>
                h('button', {'aria-label': 'Account'}, 'User'),
            }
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
      ]);
  },
}).mount('#app');
