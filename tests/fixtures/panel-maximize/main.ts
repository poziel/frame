import {createShellFixture} from '../shellFixture';
import {createApp, h} from 'vue';
import {FrameShell} from '@frame/core';
import '../../../packages/core/src/styles/index.scss';

const {frame, primary, secondary, bottom} = createShellFixture();
const content = {
  render: () => h('input', {'aria-label': 'Retained input', value: 'Original'}),
};
primary.registerItem({
  id: 'primary',
  label: 'Primary',
  component: content,
  maximizable: true,
});
secondary.registerItem({
  id: 'secondary',
  label: 'Secondary',
  component: content,
  maximizable: true,
  actions: [{id: 'extra', label: 'Extra action', run() {}}],
});
bottom.registerItem({
  id: 'bottom',
  label: 'Bottom',
  component: content,
  maximizable: true,
  actions: [{id: 'extra', label: 'Extra action', run() {}}],
});
bottom.registerItem({
  id: 'empty',
  label: 'No actions',
  component: content,
  maximizable: true,
});
primary.open('primary');
secondary.open('secondary');
bottom.open('bottom');
Object.assign(window, {fixtureFrame: frame});
createApp({render: () => h(FrameShell, {frame})}).mount('#app');

Object.assign(window, {shellFixture: {frame, primary, secondary, bottom}});
