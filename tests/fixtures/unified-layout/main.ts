import {
  createApp,
  defineComponent,
  h,
  onMounted,
  onUnmounted,
  reactive,
  ref,
} from 'vue';
import {Frame, FrameRoot, useFrame} from '../../../packages/core/src/index';

const mounts = reactive<Record<string, number>>({});
const actions = reactive({count: 0, previewUnmounts: 0});

/** Stateful controls make unintended remounts visible to browser assertions. */
function content(id: string) {
  return defineComponent({
    setup() {
      const count = ref(0);
      onMounted(() => {
        mounts[id] = (mounts[id] ?? 0) + 1;
      });
      return () =>
        h(
          'div',
          {
            style: id.startsWith('fixed-')
              ? 'padding: 2px; width: 48px'
              : 'padding: 8px',
          },
          [
            h('label', [
              id.startsWith('fixed-') ? id.slice(6) : `${id} draft`,
              h('input', {
                'aria-label': `${id} draft`,
                style: id.startsWith('fixed-') ? 'width: 42px' : undefined,
              }),
            ]),
            h(
              'button',
              {
                type: 'button',
                'aria-label': `${id} counter`,
                onClick: () => count.value++,
              },
              `Count ${count.value}`
            ),
          ]
        );
    },
  });
}

const frame = new Frame({
  layout: {
    regionClass: (region) => `fixture-${region.kind}`,
    floating: true,
    user: {
      move: true,
      resize: true,
      float: true,
      hide: true,
      moveItems: true,
      reorder: true,
    },
    root: {
      id: 'shell',
      kind: 'split',
      axis: 'y',
      children: [
        {
          size: {px: 42},
          min: 32,
          node: {
            id: 'navigation',
            kind: 'surface',
            surface: {kind: 'navigationBar', id: 'main-nav'},
          },
        },
        {
          size: {weight: 1},
          min: 260,
          node: {
            id: 'body',
            kind: 'split',
            axis: 'x',
            children: [
              {
                size: {px: 180},
                min: 100,
                node: {
                  id: 'tools-node',
                  kind: 'surface',
                  surface: {kind: 'dock', id: 'tools'},
                },
              },
              {
                size: {weight: 1},
                min: 180,
                node: {id: 'workspace', kind: 'workspace'},
              },
              {
                size: {px: 260},
                min: 140,
                node: {
                  id: 'inspectors',
                  kind: 'split',
                  axis: 'y',
                  children: [
                    {
                      size: {weight: 1},
                      min: 100,
                      node: {
                        id: 'parameters-node',
                        kind: 'surface',
                        surface: {kind: 'panel', id: 'parameters'},
                      },
                    },
                    {
                      size: {weight: 1},
                      min: 100,
                      node: {
                        id: 'layers-node',
                        kind: 'surface',
                        surface: {kind: 'panel', id: 'layers'},
                      },
                    },
                  ],
                },
              },
            ],
          },
        },
      ],
    },
  },
});
frame.surfaces.docks.register({
  id: 'tools',
  label: 'Tools',
  component: content('tools'),
});
const parameters = frame.panels.register({
  id: 'parameters',
  label: 'Parameters',
}).controller;
const layers = frame.panels.register({
  id: 'layers',
  label: 'Layers',
  bars: [{id: 'main'}, {id: 'mirror', edge: 'bottom'}],
}).controller;
parameters.registerItem({
  id: 'parameters-view',
  label: 'Parameters',
  maximizable: true,
  padding: false,
  titleColor: 'rgb(80, 180, 240)',
  iconColor: 'rgb(240, 140, 80)',
  actions: [
    {
      id: 'fixture.header',
      label: 'Header action',
      run: () => {
        actions.count++;
      },
    },
  ],
  fixed: {
    top: {component: content('fixed-top'), padding: false},
    bottom: {component: content('fixed-bottom'), padding: false},
    left: {component: content('fixed-left'), padding: false},
    right: {component: content('fixed-right'), padding: false},
  },
  component: content('parameters'),
});
layers.registerItem({
  id: 'layers-view',
  label: 'Layers',
  component: content('layers'),
});
layers.registerItem({
  id: 'history-view',
  label: 'History',
  component: content('history'),
});
parameters.open();
layers.open();
frame.surfaces.menus.register({
  id: 'main-nav',
  label: 'Main navigation',
  items: [
    {
      id: 'action',
      type: 'action',
      label: 'Run action',
      run: () => {
        actions.count++;
      },
    },
    {id: 'docs', type: 'link', label: 'Documentation', href: '#documentation'},
    {
      id: 'options',
      type: 'dropdown',
      label: 'Options',
      items: [
        {
          id: 'nested',
          type: 'action',
          label: 'Nested action',
          run: () => {
            actions.count++;
          },
        },
      ],
    },
  ],
});
frame.surfaces.docks.register({
  id: 'attached-tools',
  label: 'Layer controls',
  component: content('attachment'),
  placement: {
    mode: 'attached',
    target: {kind: 'panel', id: 'layers'},
    edge: 'bottom',
    placement: 'inside',
  },
});
frame.placement.setDefault(frame.placement.exportSnapshot());
const second = new Frame();
const isolated = second.panels.register({
  id: 'layers',
  label: 'Isolated layers',
}).controller;
isolated.registerItem({
  id: 'layers-view',
  label: 'Isolated',
  component: content('isolated'),
});
const previewComponent = defineComponent({
  props: ['source', 'caption'],
  setup(props) {
    const owner = useFrame();
    onUnmounted(() => actions.previewUnmounts++);
    return () =>
      h(
        'div',
        {class: 'custom-drag-feedback'},
        `${props.caption} ${props.source.kind} ${props.source.label} ${owner === frame ? 'owned' : 'wrong owner'}`
      );
  },
});
Object.assign(window, {
  unifiedFixture: {frame, second, mounts, actions, previewComponent},
});
const WorkspaceContent = content('workspace');
createApp({
  render: () =>
    h('div', {style: 'height:100vh; display:flex'}, [
      h(
        FrameRoot,
        {frame, titleText: 'Unified layout fixture'},
        {default: () => h(WorkspaceContent)}
      ),
    ]),
}).mount('#app');
