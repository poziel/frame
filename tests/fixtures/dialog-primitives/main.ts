import {createApp, defineComponent, h, ref} from 'vue';
import {
  createFrame,
  FrameRoot,
  FrameButton,
  FrameAlertDialog,
  FrameDialog,
  FrameDrawer,
  FramePopover,
  FrameSelect,
  FrameQuickPanel,
  Tooltip,
} from '@frame/core';
import '../../../packages/core/src/styles/index.scss';

const frame = createFrame();
frame.registerSettingsSection({
  id: 'overlay-fixture',
  title: 'Overlay fixture',
  settings: [
    {
      id: 'overlay.choice',
      label: 'Settings choice',
      type: 'select',
      default: 'a',
      options: [
        {value: 'a', label: 'Alpha'},
        {value: 'b', label: 'Beta'},
      ],
    },
  ],
});
window.addEventListener('open-newer-modal', () => {
  frame.openModal({id: 'second', title: 'Second modal', component: Second});
});
window.addEventListener('close-first-modal', () => frame.closeModal('first'));
const accepted = ref('none'),
  panel = ref(false),
  confirmed = ref(0);
const DrawerActions = defineComponent({
  setup() {
    return () =>
      h('button', {type: 'button', onClick: () => frame.closeModal()}, 'Done');
  },
});
const NestedChoice = defineComponent({
  setup() {
    const choice = ref('a');
    return () => [
      h(FrameSelect, {
        label: 'Nested choice',
        modelValue: choice.value,
        options: [
          {value: 'a', label: 'Alpha'},
          {value: 'b', label: 'Beta'},
        ],
        'onUpdate:modelValue': (value: string) => (choice.value = value),
      }),
      h(Tooltip, {text: 'Nested tooltip'}, () =>
        h('button', {type: 'button'}, 'Tooltip trigger')
      ),
      h(
        'button',
        {type: 'button', 'data-tooltip': '**Nested Markdown**'},
        'Attribute trigger'
      ),
    ];
  },
});
const First = defineComponent({
  setup() {
    const value = ref('retained'),
      choice = ref('a');
    return () =>
      h('div', [
        h('input', {
          'aria-label': 'Retained input',
          value: value.value,
          onInput: (e: Event) =>
            (value.value = (e.target as HTMLInputElement).value),
        }),
        h(FrameSelect, {
          label: 'Modal choice',
          modelValue: choice.value,
          options: [
            {value: 'a', label: 'Alpha'},
            {value: 'b', label: 'Beta'},
          ],
          'onUpdate:modelValue': (v: string) => (choice.value = v),
        }),
        h(FramePopover, {triggerLabel: 'Open modal popover'}, () =>
          h(NestedChoice)
        ),
        h(
          FrameButton,
          {
            onClick: () =>
              frame.openModal({
                id: 'second',
                title: 'Second modal',
                component: Second,
              }),
          },
          () => 'Open second'
        ),
      ]);
  },
});
const Second = defineComponent({
  setup() {
    return () =>
      h(
        FrameButton,
        {
          onClick: () =>
            frame.openModal({
              id: 'first',
              title: 'First modal',
              component: First,
            }),
        },
        () => 'Raise first'
      );
  },
});
const Main = defineComponent({
  setup() {
    return () =>
      h('div', [
        h(
          'button',
          {type: 'button', onClick: frame.openSettingsInModal},
          'Open settings fixture'
        ),
        h(
          FrameButton,
          {
            onClick: () =>
              frame.openModal({
                id: 'first',
                title: 'First modal',
                component: First,
                width: 500,
                height: 300,
              }),
          },
          () => 'Open modal'
        ),
        h(
          FrameButton,
          {
            onClick: async () => {
              const result = await frame.showQuickPick(
                [
                  {id: 'disabled', label: 'Unavailable', disabled: true},
                  {id: 'one', label: 'One', detail: 'First searchable detail'},
                  {id: 'two', label: 'Two'},
                  {id: 'three', label: 'Three'},
                ],
                {title: 'Choose command', placeholder: 'Search commands'}
              );
              accepted.value = result?.id ?? 'cancelled';
            },
          },
          () => 'Open picker'
        ),
        h('output', {id: 'accepted'}, accepted.value),
        h(
          FrameButton,
          {onClick: () => (panel.value = true)},
          () => 'Open custom panel'
        ),
        h(FrameDialog, {title: 'Standalone dialog'}, () => h(NestedChoice)),
        h(
          FrameDrawer,
          {title: 'Standalone drawer', side: 'bottom', resizable: true},
          () => h(NestedChoice)
        ),
        h(
          FrameDialog,
          {
            title: 'Dialog drawer',
            presentation: 'drawer',
            drawerSide: 'left',
            drawerSize: 280,
          },
          () => h('input', {'aria-label': 'Drawer input'})
        ),
        h(FrameAlertDialog, {
          title: 'Confirm action',
          description: 'Confirm or cancel.',
          confirmLabel: 'Yes',
          onConfirm: () => confirmed.value++,
        }),
        h('output', {id: 'confirmed'}, confirmed.value),
        h(
          'button',
          {
            type: 'button',
            'data-tooltip': 'Plain text',
            'data-tooltip-placement': 'right',
            style: {display: 'block'},
          },
          'Plain attribute'
        ),
        h(
          'button',
          {
            type: 'button',
            'data-tooltip':
              '<strong>Safe HTML</strong><img src=x onerror="throw Error(1)"><script>throw Error(2)</script>',
            'aria-describedby': 'attribute-description',
          },
          'HTML attribute'
        ),
        h('span', {id: 'attribute-description'}, 'Existing description'),
        ...(['left', 'right', 'top', 'bottom'] as const).map((side) =>
          h(
            'button',
            {
              type: 'button',
              onClick: () =>
                frame.openModal({
                  id: 'drawer',
                  title: 'API drawer',
                  component: NestedChoice,
                  presentation: 'drawer',
                  drawerSide: side,
                  resizable: side !== 'bottom',
                  footer: DrawerActions,
                  footerAlign: side === 'left' ? 'left' : 'right',
                  width: 320,
                  height: 240,
                }),
            },
            'Open ' + side + ' drawer'
          )
        ),
      ]);
  },
});
frame.setWorkspacePane(frame.workspace.initialPaneId, {
  label: 'Interaction fixture',
  component: Main,
});
createApp({
  render: () =>
    h('div', [
      h(FrameRoot, {frame, showSearch: false}),
      panel.value
        ? h(
            FrameQuickPanel,
            {title: 'Custom panel', onClose: () => (panel.value = false)},
            {
              default: () => [
                h('input', {'aria-label': 'Custom entry'}),
                h('button', {}, 'Custom action'),
              ],
            }
          )
        : null,
    ]),
}).mount('#app');
