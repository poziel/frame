import {createShellFixture} from '../shellFixture';
import {createApp, defineComponent, h, ref} from 'vue';
import {FrameShell} from '@frame/core';
import '../../../packages/core/src/styles/index.scss';

const {frame, primary, secondary, bottom} = createShellFixture();
let notesMounts = 0;
secondary.close();
bottom.close();
const Notes = defineComponent({
  setup() {
    const value = ref('Initial notes'),
      instance = ++notesMounts;
    return () =>
      h('div', [
        h('label', {for: 'notes-entry'}, 'Notes entry'),
        h('input', {
          id: 'notes-entry',
          value: value.value,
          onInput: (e: Event) =>
            (value.value = (e.target as HTMLInputElement).value),
        }),
        h('output', {id: 'notes-mount'}, String(instance)),
      ]);
  },
});
const Empty = defineComponent({
  setup: () => () => h('p', 'Registered view content'),
});
primary.registerItem({id: 'notes', label: 'Notes', component: Notes});
primary.registerItem({
  id: 'locked',
  label: 'Locked',
  component: Empty,
  movable: false,
});
primary.registerItem({id: 'auxiliary', label: 'Auxiliary', component: Empty});
frame.setWorkspacePane(frame.workspace.initialPaneId, {
  label: 'Activity layout fixture',
  component: Empty,
});
frame.panels.getItemPanel('notes')?.open('notes');
(globalThis as typeof globalThis & {__viewBarTest: unknown}).__viewBarTest = {
  frame,
  get notesMounts() {
    return notesMounts;
  },
};
createApp({render: () => h(FrameShell, {frame, showSearch: false})}).mount(
  '#app'
);

Object.assign(window, {shellFixture: {frame, primary, secondary, bottom}});
