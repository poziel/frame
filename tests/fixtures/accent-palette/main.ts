import {resizeFixturePanel} from '../shellFixture';
import {createApp, h} from 'vue';
import {createFrame, FrameShell} from '@frame/core';
import AccentPalette from '../../../packages/docs/src/examples/AccentPalette.vue';
import '../../../packages/core/src/styles/index.scss';

const frame = createFrame();
const panel = frame.panels.register({
  id: 'fixture.panel',
  label: 'Fixture panel',
  placement: {edge: 'left'},
  bars: [{id: 'main', edge: 'top', size: 'compact', display: 'icons'}],
}).controller;

panel.registerItem({
  id: 'palette',
  label: 'Accent palette',
  component: AccentPalette,
});
panel.open('palette');
resizeFixturePanel(frame, 'fixture.panel', 320);
createApp({render: () => h(FrameShell, {frame, style: 'height:800px'})}).mount(
  '#app'
);
