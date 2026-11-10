<script setup lang="ts">
import FrameContextMenu from '../navigation/FrameContextMenu.vue';
import {
  computed,
  h,
  ref,
  shallowReactive,
  shallowRef,
  useSlots,
  watchEffect,
  watch,
  nextTick,
  onBeforeUnmount,
} from 'vue';
import {PointerDrag} from '../../framework/layout/pointerDrag';
import {dragElementFromPoint} from '../../framework/layout/dragInteraction';
import {useDragFeedback} from './useDragFeedback';
import FrameDragPreview from '../overlays/FrameDragPreview.vue';
import DragPreviewContent from './DragPreviewContent.vue';
import FrameIcon from '../data-display/FrameIcon.vue';
import type {FrameMenuItem} from '../navigation/generalMenu';
import type {
  WorkspacePane,
  WorkspaceSplitDirection,
} from '../../framework/workspace/workspaceTypes';
import {useFrame} from '../../framework/useFrame';
import WorkspacePaneLayout from './WorkspacePaneLayout.vue';
import WorkspaceTabs from './WorkspaceTabs.vue';
import PanePlaceholder from './PanePlaceholder.vue';
import type {WorkspaceTab} from '../../framework/workspace/workspaceTypes';

const frame = useFrame();
const slots = useSlots();
const w = frame.workspace;
const {root, panes, activePane} = frame.workspace;
watchEffect(
  (onCleanup) => {
    const releases = panes.value
      .filter(
        (p) =>
          w.paneMode(p.id) === 'plain' &&
          (p.id === w.initialPaneId ? !!slots.default : !!slots.pane)
      )
      .map((p) => w.registerPaneContent(p.id));
    onCleanup(() => releases.forEach((release) => release()));
  },
  {flush: 'sync'}
);
const parking = ref<HTMLElement>();
const workspaceRoot = ref<HTMLElement>();
watch(panes, async () => {
  const focused = document.activeElement;
  const owned = !!focused && !!workspaceRoot.value?.contains(focused);
  await nextTick();
  if (
    owned &&
    focused &&
    (!focused.isConnected || document.activeElement === document.body)
  ) {
    const target = hosts
      .get(activePane.value)
      ?.querySelector<HTMLElement>('[role=tab][data-state=active]');
    (target ?? workspaceRoot.value)?.focus({preventScroll: true});
  }
});
const tabHosts = shallowReactive(new Map<string, HTMLElement>());
function tabHost(id: string, el: unknown) {
  if (el instanceof HTMLElement) tabHosts.set(id, el);
  else tabHosts.delete(id);
}
const hosts = shallowReactive(new Map<string, HTMLElement>());
const dropPane = ref<string>();
const pointerDrop = ref<{paneId: string; before: string; index: number}>();
const {feedback: dragFeedback, sourceFeedback} = useDragFeedback(
  frame.placement
);
let gesture: PointerDrag | undefined;
/** Moves document tabs through the same guarded pointer lifecycle as panels. */
function beginTabDrag(tab: WorkspaceTab, event: PointerEvent): void {
  if (
    event.button !== 0 ||
    !workspaceRoot.value ||
    !w.tabOptions(tab.paneId).allowMove ||
    tab.movable === false
  )
    return;
  if (
    (event.target as HTMLElement).closest(
      'button:not([role="tab"]),a,input,select,textarea,[data-workspace-actions]'
    )
  )
    return;
  gesture?.cancel();
  const scope = workspaceRoot.value;
  let payload: string | undefined;
  const icon =
    typeof tab.icon === 'string'
      ? {render: () => h(FrameIcon, {name: tab.icon as string})}
      : tab.icon;
  gesture = new PointerDrag(event, {
    scope,
    preview: sourceFeedback({
      kind: 'workspaceTab',
      id: tab.id,
      label: tab.title,
      paneId: tab.paneId,
      icon,
    }),
    move(point) {
      pointerDrop.value = undefined;
      dropPane.value = undefined;
      payload ??= w.tabDragData(tab.id);
      if (!payload || w.readTabDrag(payload) !== tab.id) {
        gesture?.cancel();
        return;
      }
      const hit = dragElementFromPoint(document, point.x, point.y);
      if (!(hit instanceof Element) || hit.closest('.workspace') !== scope)
        return;
      const paneId = hit.closest<HTMLElement>('[data-pane-id]')?.dataset.paneId;
      if (!paneId || !w.canMoveTab(tab.id, paneId)) return;
      const element = hit.closest<HTMLElement>(
        '.workspace-tab-item[data-tab-id]'
      );
      const targetId = element?.dataset.tabId;
      if (targetId === tab.id) return;
      const remaining = w.tabs.value.filter(
        (item) => item.paneId === paneId && item.id !== tab.id
      );
      let index = remaining.length;
      if (targetId && element) {
        const rect = element.getBoundingClientRect();
        const after =
          getComputedStyle(element).direction === 'rtl'
            ? point.x < rect.left + rect.width / 2
            : point.x > rect.left + rect.width / 2;
        const at = remaining.findIndex((item) => item.id === targetId);
        if (at >= 0) index = at + (after ? 1 : 0);
      }
      const pinned = remaining.filter((item) => item.pinned).length;
      index = tab.pinned ? Math.min(index, pinned) : Math.max(index, pinned);
      pointerDrop.value = {paneId, index, before: remaining[index]?.id ?? ''};
      dropPane.value = paneId;
    },
    drop() {
      const target = pointerDrop.value;
      if (
        !target ||
        !payload ||
        w.readTabDrag(payload) !== tab.id ||
        !w.canMoveTab(tab.id, target.paneId)
      )
        return;
      w.moveTab(tab.id, target.paneId, target.index, 'drag');
    },
    end() {
      gesture = undefined;
      pointerDrop.value = undefined;
      dropPane.value = undefined;
      w.endTabDrag();
    },
  });
}
watch(
  () => w.draggedTab.value,
  (id, previous) => {
    if (!id && previous) gesture?.cancel();
  }
);
onBeforeUnmount(() => gesture?.cancel());
watch(
  () => [
    frame.features.isAvailable('shell'),
    frame.features.isAvailable('workspace'),
  ],
  (available) => {
    if (available.some((value) => !value)) gesture?.cancel();
  },
  {flush: 'sync'}
);
function previewPane(id: string, event: DragEvent) {
  const tab = w.draggedTab.value;
  if (
    !tab ||
    !event.dataTransfer?.types.includes(w.dragMime) ||
    !w.canMoveTab(tab, id)
  )
    return;
  event.preventDefault();
  dropPane.value = id;
}
function dropTab(id: string, event: DragEvent) {
  dropPane.value = undefined;
  const tab = w.readTabDrag(event.dataTransfer?.getData(w.dragMime) ?? '');
  if (tab && w.canMoveTab(tab, id)) {
    event.preventDefault();
    w.moveTab(tab, id, undefined, 'drag');
  }
}
const menuAnchor = shallowRef<HTMLElement>();
const point = ref({x: 0, y: 0});
let menuPane = '';
const menuItems = computed<FrameMenuItem[]>(() => [
  ...(['left', 'right', 'up', 'down'] as const).map((direction) => ({
    id: direction,
    label: `Split ${direction[0]!.toUpperCase()}${direction.slice(1)}`,
    disabled: !w.canSplit(menuPane),
  })),
  {id: 'divider', type: 'separator'},
  {id: 'close', label: 'Close Pane', disabled: panes.value.length === 1},
]);
function host(id: string, target: HTMLElement | null) {
  if (target) hosts.set(id, target);
  else hosts.delete(id);
}
function openMenu(id: string, event: MouseEvent) {
  if (!w.options.allowPaneCreation && panes.value.length === 1) return;
  menuPane = id;
  menuAnchor.value = event.currentTarget as HTMLElement;
  point.value = {
    x: event.clientX || menuAnchor.value.getBoundingClientRect().left,
    y: event.clientY || menuAnchor.value.getBoundingClientRect().top,
  };
}
function choose(item: FrameMenuItem) {
  if (item.id === 'close') void w.requestClosePane(menuPane, 'menu');
  else if (w.canSplit(menuPane))
    frame.splitWorkspace(item.id as WorkspaceSplitDirection, menuPane);
}
defineSlots<{
  /** Plain content for the initial workspace pane. */
  default(props: {pane: WorkspacePane}): unknown;
  /** Plain content for additional workspace panes. */
  pane(props: {pane: WorkspacePane}): unknown;
  /** Retained document body for a registered workspace tab. */
  tab(props: {tab: WorkspaceTab; active: boolean}): unknown;
  /** Empty state for panes without document tabs. */
  empty(props: {pane: WorkspacePane}): unknown;
  /** Extra actions beside a pane's document tab strip. */
  actions(props: {pane: WorkspacePane}): unknown;
}>();
</script>
<template>
  <main
    ref="workspaceRoot"
    id="workspace"
    class="workspace workspace-panes frame-workspace-surface"
    :style="
      frame.layout.centered
        ? {
            width: `${Math.max(0.3, Math.min(1, frame.layout.centeredRatio)) * 100}%`,
            marginInline: 'auto',
          }
        : undefined
    "
    tabindex="-1"
    aria-label="Workspace"
  >
    <WorkspacePaneLayout
      :node="root"
      :panes="panes"
      :active-id="activePane"
      :multiple="panes.length > 1"
      @focus="frame.workspace.focus"
      @close="(id) => w.requestClosePane(id, 'button')"
      @resize="frame.workspace.resize"
      @host="host"
      @menu="openMenu"
    />
    <div ref="parking" hidden />
    <template v-if="parking">
      <Teleport
        v-for="pane in panes"
        :key="pane.id"
        :to="hosts.get(pane.id) ?? parking"
      >
        <div
          class="workspace-pane-content"
          :class="{
            'workspace-drop-target':
              dropPane === pane.id && !!w.draggedTab.value,
          }"
          @dragover="previewPane(pane.id, $event)"
          @dragleave="
            (event) => {
              if (
                !(event.currentTarget as HTMLElement).contains(
                  event.relatedTarget as Node
                )
              )
                dropPane = undefined;
            }
          "
          @drop="dropTab(pane.id, $event)"
        >
          <WorkspaceTabs
            v-if="w.paneMode(pane.id) === 'tabs'"
            :pane-id="pane.id"
            :pointer-before="
              pointerDrop?.paneId === pane.id ? pointerDrop.before : undefined
            "
            @tab-drag="beginTabDrag"
            ><template v-if="$slots.tab" #tab="scope"
              ><slot name="tab" v-bind="scope" /></template
            ><template #actions><slot name="actions" :pane="pane" /></template
          ></WorkspaceTabs>
          <div
            v-if="w.paneMode(pane.id) === 'tabs'"
            :ref="(el) => tabHost(pane.id, el)"
            class="workspace-tab-content-host"
          >
            <slot
              v-if="!w.tabs.value.some((t) => t.paneId === pane.id)"
              name="empty"
              :pane="pane"
              ><PanePlaceholder :active="activePane === pane.id"
            /></slot>
          </div>
          <component
            v-else-if="pane.component"
            :is="pane.component"
            v-bind="pane.props"
          />
          <slot v-else-if="pane.id === w.initialPaneId" :pane="pane"
            ><PanePlaceholder
              :active="activePane === pane.id"
              @dblclick="
                w.canCreateTab(pane.id) && w.requestTab(pane.id, 'double-click')
              "
          /></slot>
          <slot v-else name="pane" :pane="pane"
            ><PanePlaceholder
              :active="activePane === pane.id"
              @dblclick="
                w.canCreateTab(pane.id) && w.requestTab(pane.id, 'double-click')
              "
          /></slot>
        </div>
      </Teleport>
      <Teleport
        v-for="tab in w.tabs.value"
        :key="tab.id"
        :to="tabHosts.get(tab.paneId) ?? parking"
        ><div
          v-show="w.activeTabs.value[tab.paneId] === tab.id"
          :id="`${w.dragMime}-${tab.id}-panel`"
          role="tabpanel"
          :aria-labelledby="`${w.dragMime}-${tab.id}-trigger`"
          :aria-label="tab.title"
          class="workspace-tab-content"
          :data-tab-content="tab.id"
          ><div class="workspace-tab-body"
            ><component
              v-if="tab.component"
              :is="tab.component"
              v-bind="tab.props" /><PanePlaceholder
              v-else
              :active="activePane === tab.paneId" /></div></div
      ></Teleport>
    </template>
    <FrameDragPreview
      v-if="dragFeedback"
      :key="dragFeedback.key"
      class="unified-drag-preview"
      :anchor="workspaceRoot"
      :x="dragFeedback.point.x"
      :y="dragFeedback.point.y"
    >
      <DragPreviewContent
        :source="dragFeedback.source"
        :preview="dragFeedback.preview"
      />
    </FrameDragPreview>
    <FrameContextMenu
      v-if="menuAnchor"
      :anchor="menuAnchor"
      :point="point"
      :items="menuItems"
      label="Workspace pane"
      @select="choose"
      @close="menuAnchor = undefined"
    />
  </main>
</template>

<style lang="scss">
.workspace-panes.frame-workspace-surface {
  position: relative;
  display: flex;
  overflow: hidden;
  --workspace-pane-gap: 1px;
}

[data-frame-density='compact'] .workspace-panes {
  --workspace-pane-gap: 1px;
}
</style>

<style lang="scss">
.workspace-tab-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  flex: 1 0 auto;
  min-width: 0;
  min-height: 100%;
  box-sizing: border-box;
}
.workspace-tab-body > .pane-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 0;
}
</style>
