import {createShellFixture} from '../shellFixture';
import {createApp, defineComponent, h, ref} from 'vue';
import {FrameShell, FrameIcon} from '@frame/core';
import '../../../packages/core/src/styles/index.scss';

const {frame, primary, secondary, bottom} = createShellFixture();
const content = defineComponent({
  setup() {
    const value = ref('Original draft');
    return () =>
      h('input', {
        'aria-label': 'Panel draft',
        value: value.value,
        onInput: (event: Event) =>
          (value.value = (event.target as HTMLInputElement).value),
      });
  },
});
const blank = {render: () => h('p', 'Sidebar content')};
const icon = defineComponent({
  setup: () => () => h(FrameIcon, {name: 'terminal', size: 16}),
});
primary.registerItem({id: 'primary', label: 'Primary', component: blank});
secondary.registerItem({id: 'secondary', label: 'Secondary', component: blank});
bottom.registerItem({
  id: 'terminal',
  label: 'Terminal',
  badge: 3,
  icon,
  component: content,
});
bottom.registerItem({id: 'output', label: 'Output', icon, component: blank});
primary.open('primary');
secondary.open('secondary');
bottom.open('terminal');
Object.assign(window, {panelFixture: frame});
createApp({
  setup: () => () =>
    h(FrameShell, {
      frame,
      titleText: 'Panel controls fixture',
      style: 'height:760px;min-height:0',
    }),
}).mount('#app');

Object.assign(window, {shellFixture: {frame, primary, secondary, bottom}});
