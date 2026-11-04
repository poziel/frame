import {createShellFixture} from '../shellFixture';
import {createApp, defineComponent, h, ref} from 'vue';
import {FrameShell} from '@frame/core';

const {frame, primary, secondary, bottom} = createShellFixture();
const {frame: second, primary: secondPrimary} = createShellFixture();
const panel = defineComponent({render: () => h('p', 'Sidebar content')});
primary.registerItem({id: 'sample', label: 'Sample', component: panel});
secondPrimary.registerItem({id: 'sample', label: 'Sample', component: panel});
primary.open('sample');
secondPrimary.open('sample');
const runs = ref(0),
  mounted = ref(true);
frame.registerToolbarAction({
  id: 'refresh',
  label: 'Refresh fixture',
  visible: true,
  run() {
    runs.value++;
  },
});
frame.status.register({
  id: 'resolution',
  label: 'Resolution',
  kind: 'text',
  text: '32 × 32',
  order: 10,
});
createApp({
  render: () =>
    h('div', [
      h(
        'div',
        {id: 'first'},
        mounted.value
          ? [
              h(FrameShell, {
                frame,
                titleText: 'First',
                style: {height: '340px'},
              }),
            ]
          : []
      ),
      h('div', {id: 'second'}, [
        h(FrameShell, {
          frame: second,
          titleText: 'Second',
          style: {height: '340px'},
        }),
      ]),
      h('output', {id: 'runs'}, String(runs.value)),
    ]),
}).mount('#app');
Object.assign(window, {
  placementFixture: {
    frame,
    second,
    remount() {
      mounted.value = !mounted.value;
    },
  },
});

Object.assign(window, {shellFixture: {frame, primary, secondary, bottom}});
