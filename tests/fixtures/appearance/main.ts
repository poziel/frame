import {createApp, defineComponent, h, ref} from 'vue';
import {
  createFrame,
  FrameShell,
  FrameButton,
  FrameTextField,
  FrameSelect,
} from '@frame/core';
import '../../../packages/core/src/styles/index.scss';

const left = createFrame({
  layout: {user: {resize: true, move: true, hide: true}, floating: true},
});
const right = createFrame();
const nested = createFrame();
const showNested = ref(false);
const bordered = ref(false);
const calls = ref(0);
const body = defineComponent({
  setup() {
    const draft = ref('Retained draft');
    const selected = ref('item-0');
    return () =>
      h('div', [
        h(FrameTextField, {
          modelValue: draft.value,
          'onUpdate:modelValue': (value: string | number) =>
            (draft.value = String(value)),
          'aria-label': 'Workspace draft',
        }),
        h(FrameSelect, {
          modelValue: selected.value,
          'onUpdate:modelValue': (value: string) => (selected.value = value),
          label: 'Choices',
          options: Array.from({length: 60}, (_, i) => ({
            value: `item-${i}`,
            label: `Choice ${i}`,
          })),
        }),
        h(
          FrameButton,
          {onClick: () => calls.value++},
          () => 'Workspace action'
        ),
      ]);
  },
});
const tools = left.panels.register({
  id: 'tools',
  label: 'Tools',
  placement: {edge: 'left'},
}).controller;
tools.registerItem({id: 'tool', label: 'Tool settings', component: body});
tools.open('tool');
left.surfaces.navigationBars.register({
  id: 'actions',
  label: 'Document actions',
  placement: {edge: 'top'},
  items: [
    {
      id: 'save',
      type: 'action',
      label: 'Save',
      run: () => {
        calls.value++;
      },
    },
    {
      id: 'options',
      type: 'dropdown',
      label: 'Options',
      items: [
        {
          id: 'child',
          type: 'action',
          label: 'Nested action',
          run: () => {
            calls.value++;
          },
        },
      ],
    },
  ],
});
function openDialog() {
  left.openModal({
    id: 'appearance-dialog',
    title: 'Appearance dialog',
    component: body,
    width: 320,
    height: 220,
    draggable: true,
    resizable: true,
  });
}
Object.assign(window, {
  appearanceFixture: {
    left,
    right,
    nested,
    showNested,
    bordered,
    calls,
    openDialog,
  },
});
createApp({
  render: () =>
    h('div', {style: 'display:flex;height:100vh;width:100vw'}, [
      h('section', {style: 'width:70%;height:100%;min-width:0'}, [
        h(
          FrameShell,
          {
            frame: left,
            titleText: 'Left frame',
            style: bordered.value ? 'border:2px solid black;padding:4px' : '',
          },
          {
            default: () =>
              h('div', [
                h(body),
                showNested.value
                  ? h(
                      FrameShell,
                      {
                        frame: nested,
                        titleText: 'Nested frame',
                        style: 'height:180px',
                      },
                      {default: () => h('p', 'Nested content')}
                    )
                  : null,
              ]),
          }
        ),
      ]),
      h('section', {style: 'width:30%;height:100%;min-width:0'}, [
        h(
          FrameShell,
          {frame: right, titleText: 'Right frame'},
          {default: () => h(body)}
        ),
      ]),
    ]),
}).mount('#app');
