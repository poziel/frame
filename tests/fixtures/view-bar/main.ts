import {createApp, defineComponent, h, ref} from 'vue';
import {createFrame, FrameShell} from '@frame/core';

const Counter = defineComponent({
  setup() {
    const count = ref(0);
    return () =>
      h('div', [
        h('button', {onClick: () => count.value++}, 'Increment state'),
        h('output', {class: 'counter'}, String(count.value)),
      ]);
  },
});
const frames = [createFrame(), createFrame()];
for (const frame of frames) {
  const primary = frame.panels.register({
    id: 'primary',
    label: 'Primary',
    placement: {edge: 'left'},
  }).controller;

  frame.layout.menuBarVisible = true;
  primary.registerItem({
    id: 'same',
    label: 'Explorer',
    component: Counter,
    badge: 0,
  });
  primary.registerItem({id: 'search', label: 'Search', component: Counter});
  primary.registerItem({
    id: 'hidden',
    label: 'Hidden contribution',
    component: Counter,
  });
  primary.bars.get('main')?.setItemVisible('hidden', false);
  primary.open('same');
}
(window as any).viewBarFrames = frames;
createApp({
  render: () =>
    h(
      'div',
      {style: 'display:flex;gap:8px'},
      frames.map((frame, index) =>
        h(
          'section',
          {
            id: `frame-${index}`,
            style: 'width:700px;height:500px;position:relative',
          },
          [
            h(FrameShell, {
              frame,
              titleText: `Instance ${index}`,
              showSearch: false,
            }),
          ]
        )
      )
    ),
}).mount('#app');
