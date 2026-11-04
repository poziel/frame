import {createShellFixture} from '../shellFixture';
import {createApp, h} from 'vue';
import {FrameShell} from '@frame/core';
import '../../../packages/core/src/styles/index.scss';

const {frame, primary} = createShellFixture();
const bar = primary.bars.get('main')!;
primary.registerItem({
  id: 'manage',
  label: 'Manage',
  component: {render: () => h('p', 'Manage placement fixture')},
});
primary.open('manage');
createApp({
  setup: () => () =>
    h('div', [
      h(
        'button',
        {
          onClick: () => {
            bar.setEdge('top');
          },
        },
        'API top'
      ),
      h(
        'button',
        {
          onClick: () => {
            bar.setEdge('bottom');
          },
        },
        'API bottom'
      ),
      h(
        'button',
        {
          onClick: () => {
            frame.features.settings = !frame.features.settings;
          },
        },
        'Toggle settings'
      ),
      h(
        'button',
        {
          onClick: () => {
            frame.toolbar.setVisible('layoutControls', false);
          },
        },
        'Hide layout controls'
      ),
      ...(['default', 'top', 'bottom'] as const).map((position) =>
        h(
          'button',
          {
            onClick: () => {
              bar.setEdge(position === 'default' ? 'left' : position);
            },
          },
          `Activity ${position}`
        )
      ),
      h(
        FrameShell,
        {frame, style: 'height:650px;min-height:0'},
        {'status-actions': () => h('button', 'Notification history')}
      ),
    ]),
}).mount('#app');

Object.assign(window, {shellFixture: {frame, primary, bar}});
