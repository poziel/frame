import {createApp, h} from 'vue';
import {createFrame, FrameShell} from '../../../packages/core/src/index';

const frame = createFrame({
  workspace: {
    allowPaneCreation: false,
    welcome: {commands: ['example.open', 'example.new']},
  },
  toolbar: {customize: true, layoutControls: true, commandCenter: false},
});
const panel = frame.panels.register({
  id: 'fixture.panel',
  label: 'Fixture panel',
  placement: {edge: 'left'},
  bars: [{id: 'main', edge: 'top', size: 'compact', display: 'icons'}],
}).controller;

frame.commands.register({
  id: 'example.open',
  feature: 'example',
  label: 'Open document',
  shortcut: 'Ctrl+O',
  run: () => {
    (window as any).welcomeOpened = true;
  },
});
frame.commands.register({
  id: 'example.new',
  feature: 'example',
  label: 'New document',
  run: () => {},
});
panel.registerItem({
  id: 'example',
  label: 'Example',
  component: {render: () => h('input', {'aria-label': 'Draft'})},
});
panel.open('example');
const menuItems = ['File', 'View', 'Inspect'].map((label) => ({
  id: label,
  label,
  children: [{id: label + '.action', label: label + ' action'}],
}));
createApp({
  render: () =>
    h(FrameShell, {
      frame,
      menuItems,
      showSearch: false,
      titleText: 'Responsive title',
    }),
}).mount('#app');
