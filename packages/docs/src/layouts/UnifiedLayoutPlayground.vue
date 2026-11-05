<script setup lang="ts">
import {defineComponent, h, onBeforeUnmount, reactive, ref, watch} from 'vue';
import {
  createFrame,
  FrameShell,
  FrameButton,
  FrameTextArea,
  type LayoutNode,
  type LayoutDragSource,
} from '@frame/core';
import {frameMonokaiDark} from '@frame/themes';
import DockSample from '../examples/DockSample.vue';
import UnifiedWorkspaceSample from './UnifiedWorkspaceSample.vue';
import UnifiedDialogSample from './UnifiedDialogSample.vue';
import QuickMenuPlayground from './QuickMenuPlayground.vue';
import './playground.css';

const root: LayoutNode = {
  id: 'shell',
  kind: 'split',
  axis: 'y',
  children: [
    {
      node: {
        id: 'navigation',
        kind: 'surface',
        surface: {kind: 'navigationBar', id: 'actions'},
      },
      min: 36,
      size: {px: 40},
    },
    {
      node: {
        id: 'body',
        kind: 'split',
        axis: 'x',
        children: [
          {
            node: {
              id: 'tools',
              kind: 'surface',
              surface: {kind: 'dock', id: 'tools'},
            },
            min: 100,
            size: {px: 130},
          },
          {
            node: {id: 'workspace', kind: 'workspace'},
            min: 180,
            size: {weight: 1},
          },
          {
            node: {
              id: 'inspectors',
              kind: 'split',
              axis: 'y',
              children: [
                {
                  node: {
                    id: 'parameters',
                    kind: 'surface',
                    surface: {kind: 'panel', id: 'parameters'},
                  },
                  min: 100,
                  size: {weight: 1},
                },
                {
                  node: {
                    id: 'layers',
                    kind: 'surface',
                    surface: {kind: 'panel', id: 'layers'},
                  },
                  min: 100,
                  size: {weight: 1},
                },
              ],
            },
            min: 220,
            size: {px: 260},
          },
        ],
      },
      min: 220,
      size: {weight: 1},
    },
  ],
};
const frame = createFrame({
  theme: frameMonokaiDark,
  settings: false,
  notifications: false,
  workspace: {
    newPaneMode: 'tabs',
    maxPanes: 3,
    tabs: {allowMove: true, allowClose: false, showSingleTab: true},
  },
  layout: {
    root,
    user: {
      move: true,
      resize: true,
      hide: true,
      close: true,
      moveItems: true,
      reorder: true,
    },
  },
});
const movement = reactive({disabled: false});
frame.workspace.setPaneMode(frame.workspace.initialPaneId, 'tabs');
for (const tab of [
  {
    id: 'canvas',
    label: 'Canvas',
    icon: 'edit',
    items: ['Background', 'Shapes', 'Highlights'],
  },
  {id: 'notes', label: 'Notes', icon: 'note'},
  {
    id: 'assets',
    label: 'Assets',
    icon: 'files',
    items: ['Palette', 'Textures', 'Exports'],
  },
]) {
  frame.workspace.registerTab(frame.workspace.initialPaneId, {
    id: tab.id,
    title: tab.label,
    icon: tab.icon,
    component: UnifiedWorkspaceSample,
    props: {label: tab.label, items: tab.items, movement},
  });
}
frame.workspace.activateTab('canvas');
const parameters = frame.panels.register({
  id: 'parameters',
  label: 'Parameters',
  bars: [
    {id: 'main', edge: 'top', allowSizeChange: false, allowDisplayChange: true},
  ],
}).controller;
const layers = frame.panels.register({
  id: 'layers',
  label: 'Layers',
}).controller;
/** Fixed item regions are deliberately distinct from the shell Tools dock. */
function fixedCaption(label: string) {
  return defineComponent({
    setup: () => () => h('small', {class: 'unified-example-fixed'}, label),
  });
}
parameters.registerItem({
  id: 'parameters.content',
  label: 'Parameters',
  padding: false,
  maximizable: true,
  titleColor: 'var(--frame-text)',
  actions: [
    {
      id: 'parameters.inspect',
      label: 'Inspect parameters',
      run: () => {
        feedback.value = 'Item header action invoked';
      },
    },
  ],
  fixed: {
    top: {component: fixedCaption('Fixed top'), padding: true},
    bottom: {component: fixedCaption('Fixed bottom'), padding: true},
    left: {component: fixedCaption('L'), padding: true},
    right: {component: fixedCaption('R'), padding: true},
  },
  component: DockSample,
  props: {label: 'Parameters'},
});
layers.registerItem({
  id: 'layers.content',
  label: 'Layers',
  padding: false,
  maximizable: true,
  component: DockSample,
  props: {label: 'Layers'},
});
layers.registerItem({
  id: 'layers.headerless',
  label: 'Headerless',
  showHeader: false,
  padding: true,
  maximizable: true,
  component: fixedCaption('No header; fixed top content is still visible.'),
  fixed: {top: {component: fixedCaption('Fixed top without a header')}},
});
parameters.open();
layers.open();
const activeTool = ref('Brush');
const Tools = defineComponent({
  setup() {
    return () =>
      h('div', {class: 'unified-example-tools'}, [
        h('p', {class: 'unified-example-kind'}, 'Tools · Dock'),
        ...['Select', 'Brush', 'Eraser'].map((tool) =>
          h(
            FrameButton,
            {
              'aria-pressed': activeTool.value === tool,
              onClick: () => {
                activeTool.value = tool;
              },
            },
            () => tool
          )
        ),
      ]);
  },
});
frame.surfaces.docks.register({
  id: 'tools',
  label: 'Tools',
  component: Tools,
});
frame.surfaces.navigationBars.register({
  id: 'actions',
  label: 'Document actions',
  display: 'text',
  items: [
    {
      id: 'actions.save',
      type: 'action',
      label: 'Save example',
      run: () => {
        feedback.value = 'Save action invoked';
      },
    },
    {
      id: 'actions.tool',
      type: 'action',
      label: 'Current tool',
      draggable: false,
      run: () => {
        feedback.value = `${activeTool.value} selected`;
      },
    },
  ],
});
frame.captureLayoutDefaults();
const customize = ref(true);
const dragEnabled = ref(true);
const menusEnabled = ref(true);
watch(
  [customize, dragEnabled],
  ([customization, dragging]) => {
    movement.disabled = !customization || !dragging;
    frame.workspace.configure({tabs: {allowMove: !movement.disabled}});
  },
  {flush: 'sync'}
);
/** Creates a visible destination for dragging document tabs between panes. */
function splitWorkspace(): void {
  const paneId = frame.workspace.split('right');
  const label = `Reference ${frame.workspace.panes.value.length}`;
  frame.workspace.registerTab(paneId, {
    id: paneId + '.reference',
    title: label,
    icon: 'split-horizontal',
    component: UnifiedWorkspaceSample,
    props: {label, movement},
  });
  feedback.value =
    'Drag a tab into the new pane. Its draft and layer order stay with it.';
}
/** Opens one retained dialog without replacing it on repeated button clicks. */
function openDialog(): void {
  frame.openModal({
    id: 'unified.example-dialog',
    title: 'Draggable dialog',
    component: UnifiedDialogSample,
    width: 440,
    height: 280,
    draggable: true,
    resizable: true,
    maximizable: true,
  });
}
const previewMode = ref<'Default' | 'Custom' | 'Off'>('Default');
const customPreview = defineComponent({
  props: ['source'],
  setup(props) {
    return () => h('strong', `Moving ${props.source.label}`);
  },
});
/** Demonstrates the shared host extension without changing drop behavior. */
function togglePreview(): void {
  previewMode.value =
    previewMode.value === 'Default'
      ? 'Custom'
      : previewMode.value === 'Custom'
        ? 'Off'
        : 'Default';
  frame.placement.configure({
    dragPreview:
      previewMode.value === 'Default'
        ? undefined
        : (_source: Readonly<LayoutDragSource>) =>
            previewMode.value === 'Off' ? false : {component: customPreview},
  });
}
/** Demonstrates all four combinations without changing action permissions. */
function toggleInput(method: 'drag' | 'contextMenu'): void {
  if (method === 'drag') dragEnabled.value = !dragEnabled.value;
  else menusEnabled.value = !menusEnabled.value;
  frame.placement.configure({
    interactions: {drag: dragEnabled.value, contextMenu: menusEnabled.value},
  });
}
const snapshot = ref('');
const feedback = ref(
  'Right-click a panel, dock or nav bar to move it. Drag headers or empty backgrounds to move surfaces.'
);
/** Toggles all supported user actions without changing host ownership. */
function toggleCustomize() {
  customize.value = !customize.value;
  frame.placement.configure({
    user: {
      move: customize.value,
      resize: customize.value,
      hide: customize.value,
      close: customize.value,
      moveItems: customize.value,
      reorder: customize.value,
    },
  });
  feedback.value = customize.value
    ? 'Movement enabled. Drag a surface, panel item, workspace tab or layer row.'
    : 'User customization locked; host actions remain available.';
}
/** Moves the entire registered panel while its view component stays retained. */
function moveLayers() {
  const result = frame.placement.move(
    {kind: 'panel', id: 'layers'},
    {mode: 'reserved', target: {kind: 'node', id: 'workspace'}, side: 'below'}
  );
  feedback.value = result.ok
    ? 'Layers moved below workspace; its draft is retained.'
    : result.reason;
}
/** Exports plain data into a host-owned text field, without storage I/O. */
function exportSnapshot() {
  snapshot.value = JSON.stringify(frame.exportLayout(), null, 2);
  feedback.value = 'Snapshot exported to the text field.';
}
/** Parses and restores a snapshot transactionally; policies remain host-owned. */
function restoreSnapshot() {
  try {
    const result = frame.restoreLayout(JSON.parse(snapshot.value));
    feedback.value = result.ok
      ? 'Snapshot restored.'
      : (result.reason ?? 'Restore rejected');
  } catch {
    feedback.value = 'Enter a valid JSON snapshot.';
  }
}
onBeforeUnmount(() => frame.dispose());
</script>
<template>
  <section class="unified-playground">
    <div class="controls"
      ><FrameButton @click="frame.openLayoutCustomizer()"
        >Customize this example</FrameButton
      ><FrameButton
        @click="frame.commands.execute('frame.layout.zoom.out')"
        :disabled="frame.layout.zoom <= 0.8"
        >Zoom out</FrameButton
      ><FrameButton @click="frame.layout.zoom = 1"
        >{{ Math.round(frame.layout.zoom * 100) }}% · Reset zoom</FrameButton
      ><FrameButton
        @click="frame.commands.execute('frame.layout.zoom.in')"
        :disabled="frame.layout.zoom >= 1.5"
        >Zoom in</FrameButton
      ><FrameButton @click="toggleCustomize">{{
        customize ? 'Lock user layout' : 'Enable customization'
      }}</FrameButton
      ><FrameButton
        :aria-pressed="dragEnabled"
        :disabled="!customize"
        @click="toggleInput('drag')"
        >Drag and drop: {{ dragEnabled ? 'On' : 'Off' }}</FrameButton
      ><FrameButton
        :aria-pressed="menusEnabled"
        :disabled="!customize"
        @click="toggleInput('contextMenu')"
        >Movement menus: {{ menusEnabled ? 'On' : 'Off' }}</FrameButton
      ><FrameButton @click="togglePreview"
        >Drag preview: {{ previewMode }}</FrameButton
      ><FrameButton
        :disabled="frame.workspace.panes.value.length >= 3"
        @click="splitWorkspace"
        >Split workspace</FrameButton
      ><FrameButton @click="openDialog">Open draggable dialog</FrameButton
      ><FrameButton @click="moveLayers">Move Layers below workspace</FrameButton
      ><FrameButton @click="layers.toggle()">Toggle Layers</FrameButton
      ><FrameButton @click="frame.resetLayout()"
        >Reset host defaults</FrameButton
      ><FrameButton @click="exportSnapshot">Export snapshot</FrameButton
      ><FrameButton :disabled="!snapshot" @click="restoreSnapshot"
        >Restore snapshot</FrameButton
      ></div
    >
    <p role="status">{{ feedback }}</p>
    <div class="unified-example-legend" aria-label="Element types">
      <span>Nav bar: document actions across the top</span>
      <span>Dock: the Tools palette on the left</span>
      <span>Panels: Parameters and Layers with panel bars</span>
      <span>Parameters demonstrates fixed content and a locked bar size.</span>
      <span
        >Workspace: drag Canvas, Notes or Assets tabs; split to test pane
        transfers.</span
      >
      <span
        >Canvas and Assets: reorder layers, with a preview of selected
        rows.</span
      >
    </div>
    <div class="docs-frame-preview">
      <FrameShell
        :frame="frame"
        title-text="Image editor"
        :show-search="false"
      />
    </div>
    <label class="snapshot"
      >Host-owned snapshot JSON<FrameTextArea v-model="snapshot" :rows="8"
    /></label>
    <QuickMenuPlayground />
  </section>
</template>
<style scoped>
.controls {
  display: flex;
  flex-wrap: wrap;
  gap: var(--frame-spacing-small);
}
.unified-example-legend {
  display: flex;
  flex-wrap: wrap;
  gap: var(--frame-spacing-normal);
  margin-block: var(--frame-spacing-normal);
  color: var(--frame-muted);
  font-size: var(--frame-view-compact-font-size);
}
.unified-playground :deep(.unified-example-tools) {
  display: flex;
  flex-direction: column;
  gap: var(--frame-spacing-small);
  padding: var(--frame-spacing-normal);
}
.unified-playground :deep(.unified-example-kind) {
  color: var(--frame-muted);
  font-size: var(--frame-view-compact-font-size);
}
.unified-playground :deep(.unified-example-tools [aria-pressed='true']) {
  background: var(--frame-menu-hover);
  outline: 1px solid var(--frame-line);
}
.snapshot {
  display: grid;
  gap: var(--frame-spacing-small);
  margin-top: var(--frame-spacing-large);
}
</style>
