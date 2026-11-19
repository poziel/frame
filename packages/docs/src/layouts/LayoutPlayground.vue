<script setup lang="ts">
import {computed, h, onBeforeUnmount, ref} from 'vue';
import {
  createFrame,
  FrameRoot,
  FrameButton,
  FrameTextField,
  FrameSelect,
  type MenuItem,
} from '@frame/core';
import {frameMonokaiDark} from '@frame/themes';
import {playgroundOptions} from './playgroundOptions';
import DockSample from '../examples/DockSample.vue';
import DockPlayground from '../examples/DockPlayground.vue';
import type {LayoutPageId} from './navigation';
import './playground.css';

const props = defineProps<{pageId: LayoutPageId}>();
const isNavigation = props.pageId === 'navigation-bar';
const isStatus = props.pageId === 'status-bar';
const isMenu = props.pageId === 'menu-bar';
const isWorkspace = props.pageId === 'workspace';
const isDocks = props.pageId === 'docks';
const hasPanel =
  !isNavigation && !isStatus && !isMenu && !isWorkspace && !isDocks;
const edge = ref<'left' | 'right' | 'top' | 'bottom'>(
  props.pageId === 'panel'
    ? 'bottom'
    : props.pageId === 'secondary-sidebar'
      ? 'right'
      : 'left'
);
const frame = createFrame({
  theme: frameMonokaiDark,
  settings: false,
  notifications: false,
  layout: {user: {move: true, resize: true, reorder: true, moveItems: true}},
  workspace: {
    allowPaneCreation: isWorkspace,
    tabs: {
      allowCreate: true,
      allowClose: true,
      allowMove: true,
      lastTab: 'allow-empty',
    },
  },
});
frame.layout.menuBarVisible = isMenu;
frame.layout.statusBarVisible = isStatus;
const panel = hasPanel
  ? frame.panels.register({
      id: 'playground',
      label: 'Playground',
      placement: {edge: edge.value},
    }).controller
  : undefined;
const navigation = isNavigation
  ? frame.surfaces.menus.register({
      id: 'actions',
      label: 'Actions',
      placement: {edge: 'top'},
      display: 'both',
    }).controller
  : undefined;
const bar = panel?.bars.get('main');
const label = ref('My item');
const kind = ref<MenuItem['type']>('action');
const entries = ref<{id: string; label: string}[]>([]);
const removers = new Map<string, () => void>();
const feedback = ref('Add a contribution to begin.');
const visible = computed(
  () =>
    panel?.visible.value ??
    navigation?.visible.value ??
    (isStatus ? frame.layout.statusBarVisible : frame.layout.menuBarVisible)
);
const edges = playgroundOptions(['left', 'right', 'top', 'bottom']);
const displays = playgroundOptions(['icons', 'text', 'both']);
const itemTypes = playgroundOptions([
  'action',
  'link',
  'dropdown',
  'separator',
]);
let sequence = 0;
/** Registers each item in the controller that owns its semantics. */
function addItem() {
  if (!label.value.trim()) return;
  const id = `playground.${++sequence}`;
  const text = label.value.trim();
  const run = () => {
    feedback.value = `${text} activated`;
  };
  let remove: (() => void) | undefined;
  if (panel) {
    remove = panel.registerItem({
      id,
      label: text,
      component: DockSample,
      props: {label: text},
    });
    panel.open(id);
  } else if (navigation) {
    const item: MenuItem =
      kind.value === 'separator'
        ? {id, type: 'separator', label: text}
        : kind.value === 'link'
          ? {id, type: 'link', label: text, href: '#example', onNavigate: run}
          : kind.value === 'dropdown'
            ? {
                id,
                type: 'dropdown',
                label: text,
                items: [
                  {
                    id: `${id}.action`,
                    type: 'action',
                    label: 'Try action',
                    run,
                  },
                ],
              }
            : {id, type: 'action', label: text, run};
    remove = navigation.registerItem(item);
  } else if (isStatus)
    remove = frame.status.register({
      id,
      kind: 'button',
      label: text,
      text,
      side: 'left',
      run,
    });
  else
    remove = frame.registerToolbarAction({
      id,
      label: text,
      icon: {render: () => h('span', '+')},
      run,
    });
  if (remove) removers.set(id, remove);
  entries.value.push({id, label: text});
}
/** Removes only the matching registration. */
function removeItem(id: string) {
  removers.get(id)?.();
  removers.delete(id);
  entries.value = entries.value.filter((item) => item.id !== id);
}
/** Uses controller visibility without changing registration or availability. */
function toggle() {
  if (panel) panel.toggle();
  else if (navigation) navigation.setVisible(!visible.value);
  else if (isStatus) frame.layout.statusBarVisible = !visible.value;
  else frame.layout.menuBarVisible = !visible.value;
}
/** Host placement remains possible when user gestures are locked. */
function move(value: string) {
  edge.value = value as typeof edge.value;
  if (panel)
    frame.placement.move({kind: 'panel', id: panel.id}, {edge: edge.value});
  else if (navigation) frame.placement.move(navigation.ref, {edge: edge.value});
}
/** Creates a document only after the user asks for it. */
function addTab() {
  const pane = frame.workspace.activePane.value;
  frame.workspace.setPaneMode(pane, 'tabs');
  void frame.workspace.requestTab(pane);
}
frame.registerCommand({
  id: 'playground.menu.action',
  label: 'Try menu action',
  run: () => {
    feedback.value = 'Menu action activated';
  },
});
const menuItems = [
  {
    id: 'playground.menu',
    label: 'Playground',
    children: [
      {
        id: 'playground.action',
        label: 'Try menu action',
        command: 'playground.menu.action',
      },
    ],
  },
];
onBeforeUnmount(() => {
  removers.forEach((remove) => remove());
  frame.dispose();
});
</script>
<template>
  <section class="layout-playground" aria-label="Layout playground">
    <div v-if="!isDocks" class="controls">
      <template v-if="isWorkspace"
        ><FrameButton @click="frame.splitWorkspace('right')"
          >Split right</FrameButton
        ><FrameButton @click="frame.splitWorkspace('down')"
          >Split down</FrameButton
        ><FrameButton @click="addTab">Add tab</FrameButton></template
      >
      <template v-else>
        <FrameButton @click="toggle"
          >{{ visible ? 'Hide' : 'Show' }} presentation</FrameButton
        >
        <form @submit.prevent="addItem"
          ><label>Label<FrameTextField v-model="label" required /></label
          ><label v-if="isNavigation"
            >Type<FrameSelect
              v-model="kind"
              :options="itemTypes"
              label="Item type" /></label
          ><FrameButton type="submit"
            >Add {{ panel ? 'view' : 'item' }}</FrameButton
          ></form
        >
        <label v-if="panel || navigation"
          >Shell edge<FrameSelect
            :model-value="edge"
            :options="edges"
            label="Shell edge"
            @update:model-value="move"
        /></label>
        <template v-if="bar"
          ><FrameButton @click="bar.setVisible(!bar.visible.value)"
            >Toggle selector</FrameButton
          ><label
            >Selector display<FrameSelect
              :model-value="bar.display.value"
              :options="displays"
              label="Selector display"
              @update:model-value="
                bar.setDisplay($event as 'icons' | 'text' | 'both')
              " /></label
        ></template>
      </template>
    </div>
    <ul v-if="entries.length" class="entries"
      ><li v-for="entry in entries" :key="entry.id"
        >{{ entry.label
        }}<FrameButton v-if="panel" @click="panel.open(entry.id)"
          >Open</FrameButton
        ><FrameButton @click="removeItem(entry.id)">Remove</FrameButton></li
      ></ul
    >
    <p v-if="!isDocks" role="status">{{ feedback }}</p>
    <div class="docs-frame-preview-label"
      >Live preview · isolated Frame instance</div
    >
    <div class="docs-frame-preview" :class="{docks: isDocks}"
      ><FrameRoot
        :frame="frame"
        title-text="Layout playground"
        :show-search="false"
        :menu-items="isMenu ? menuItems : []"
        ><DockPlayground v-if="isDocks" /><div
          v-else
          class="prepanel-item-content"
          ><h2>Workspace</h2
          ><p
            >Type into a registered view, hide or move its panel, then reopen it
            to check state retention.</p
          ></div
        ></FrameRoot
      ></div
    >
  </section>
</template>
<style scoped>
.controls,
.controls form,
.entries,
.entries li {
  display: flex;
  flex-wrap: wrap;
  gap: var(--frame-spacing-small);
  align-items: end;
}
.controls label {
  display: grid;
  gap: var(--frame-spacing-unit);
}
.entries {
  list-style: none;
  padding: 0;
}
.prepanel-item-content {
  padding: var(--frame-spacing-large);
  color: var(--frame-text);
}
</style>
