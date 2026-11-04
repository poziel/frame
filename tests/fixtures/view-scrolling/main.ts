import {createShellFixture} from '../shellFixture';
import {createApp, defineComponent, h} from 'vue';
import {FrameShell} from '@frame/core';
import '../../../packages/core/src/styles/index.scss';

const {frame, primary, secondary, bottom} = createShellFixture();
const content = defineComponent({
  setup: () => () =>
    h('div', [
      h('input', {'aria-label': 'Retained draft'}),
      ...Array.from({length: 80}, (_, i) => h('p', `Row ${i}`)),
    ]),
});
primary.registerItem({id: 'leaf', label: 'Leaf', component: content});
primary.registerItem({
  id: 'groups',
  label: 'Groups',
  children: [
    {id: 'one', label: 'One', component: content},
    {
      id: 'nested',
      label: 'Nested',
      children: [{id: 'two', label: 'Two', component: content}],
    },
  ],
});
primary.open('leaf');
Object.assign(window, {fixtureFrame: frame});
createApp({render: () => h(FrameShell, {frame})}).mount('#app');

Object.assign(window, {shellFixture: {frame, primary, secondary, bottom}});
