import {createApp, defineComponent, h, ref} from 'vue';
import {createFrame, FrameShell} from '@frame/core';

const frame = createFrame();
const simple = defineComponent({render: () => h('div', 'Anchor content')});
for (const [id, edge] of [
  ['primary', 'left'],
  ['secondary', 'right'],
  ['panel', 'bottom'],
] as const) {
  const panel = frame.panels.register({
    id,
    label: id,
    placement: {edge},
  }).controller;
  panel.registerItem({id: `${id}.content`, label: id, component: simple});
  panel.open(`${id}.content`);
}
frame.surfaces.navigationBars.register({
  id: 'actions',
  label: 'Actions',
  placement: {edge: 'top'},
});
const sample = defineComponent({
  setup() {
    const count = ref(0),
      draft = ref('');
    return () =>
      h('div', {style: {display: 'flex', gap: '6px', alignItems: 'center'}}, [
        h('button', {onClick: () => count.value++}, `Count ${count.value}`),
        h('input', {
          'aria-label': 'Dock draft',
          value: draft.value,
          onInput: (e: Event) =>
            (draft.value = (e.target as HTMLInputElement).value),
        }),
      ]);
  },
});
function add(
  id: string,
  target: import('@frame/core').PlacementAnchor = {kind: 'workspace'},
  edge: 'top' | 'right' | 'bottom' | 'left' = 'bottom',
  placement: 'inside' | 'outside' | 'overlay' = 'outside',
  extra = {}
) {
  return frame.surfaces.docks.register({
    id,
    label: id,
    component: sample,
    placement: {mode: 'attached', target, edge, placement, order: 0},
    ...extra,
  });
}
createApp({
  render: () =>
    h(FrameShell, {frame, titleText: 'Dock fixture'}, () =>
      h(
        'div',
        {style: {height: '100%', background: 'var(--frame-canvas)'}},
        'Workspace'
      )
    ),
}).mount('#app');
Object.assign(window, {dockFixture: {frame, add}});
