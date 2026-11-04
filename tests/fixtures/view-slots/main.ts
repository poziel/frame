import {createApp, defineComponent, h} from 'vue';
import {createFrame, FrameShell} from '../../../packages/core/src/index';

const frame = createFrame();
const panel = frame.panels.register({
  id: 'fixture.panel',
  label: 'Fixture panel',
  placement: {edge: 'left'},
  bars: [{id: 'main', edge: 'top', size: 'compact', display: 'icons'}],
}).controller;

const content = defineComponent(
  () => () =>
    h(
      'div',
      Array.from({length: 80}, (_, i) => h('p', 'Frame ' + i))
    )
);
const top = defineComponent(
  () => () => h('input', {'aria-label': 'Top draft'})
);
const bottom = defineComponent(() => () => h('button', 'Fixed bottom'));
panel.registerItem({
  id: 'slots',
  label: 'Slots',
  component: content,
  fixed: {top: {component: top, padding: false}, bottom: {component: bottom}},
});
panel.open('slots');
Object.assign(window, {fixtureFrame: frame});
createApp({render: () => h(FrameShell, {frame})}).mount('#app');
