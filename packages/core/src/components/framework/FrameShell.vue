<script setup lang="ts">
import {
  computed,
  inject,
  markRaw,
  onBeforeUnmount,
  onMounted,
  provide,
  ref,
  watch,
  useId,
} from 'vue';
import type {Component} from 'vue';
import type {Frame} from '../../framework/frame';
import {PointerDrag} from '../../framework/layout/pointerDrag';
import type {FrameMenuItem} from '../navigation/generalMenu';
import type {
  WorkspacePane,
  WorkspaceTab,
} from '../../framework/workspace/workspaceTypes';
import type {OverlayBounds} from '../overlays/overlays';
import {frameKey} from '../../framework/useFrame';
import {useWindowControls} from '../../framework/configuration/useWindowControls';
import {ShellShortcutRouter} from '../../framework/shortcuts/shellShortcutRouter';
import {matchesShortcut} from '../../framework/shortcuts/shortcuts';
import {PreferencesPresentation} from '../../framework/preferences/preferencesPresentation';
import {provideOverlayBoundary} from '../overlays/overlays';
import TitleBar from './TitleBar.vue';
import StatusBar from './StatusBar.vue';
import UnifiedLayout from './UnifiedLayout.vue';
import LayoutSettings from './LayoutSettings.vue';
import WorkspacePanes from './WorkspacePanes.vue';
import FrameModal from './FrameModal.vue';
import FrameQuickMenu from './FrameQuickMenu.vue';
import FrameNotifications from '../feedback/FrameNotifications.vue';
import OverlayScrollbars from '../layout/OverlayScrollbars.vue';
import WorkspaceUnsavedDialog from './WorkspaceUnsavedDialog.vue';
import WorkspaceUnsavedActions from './WorkspaceUnsavedActions.vue';
import PreferencesHeaderActions from './PreferencesHeaderActions.vue';
import '../../styles/index.scss';
import {uiScaleKey} from '../overlays/uiScale';
// Preserve standalone canvas classes in the distributed shell stylesheet.
import './WorkspaceCanvas.vue?vue&type=style&index=0&lang.scss';

const props = withDefaults(
  defineProps<{
    /** Stable owning application instance. */
    frame: Frame;
    /** Title displayed in the application chrome. */
    titleText?: string;
    /** Host branding component. */
    appIcon?: Component;
    /** Accessible host application name. */
    appName?: string;
    /** Whether the command search affordance is displayed. */
    showSearch?: boolean;
    /** Host menu contributions, resolved through the command service. */
    menuItems?: readonly FrameMenuItem[];
  }>(),
  {titleText: 'Frame (Workspace)', showSearch: true}
);
const frame = props.frame;
const parentScale = inject(
  uiScaleKey,
  computed(() => 1)
);
const uiScale = computed(() => parentScale.value * frame.layout.zoom);
provide(uiScaleKey, uiScale);
const densityFactor = computed(() =>
  frame.layout.density === 'comfortable' ? 1.5 : 1
);
defineSlots<{
  /** Plain content for the initial workspace pane. */
  default?(props: {pane: WorkspacePane}): unknown;
  /** Plain content for additional workspace panes. */
  'workspace-pane'?(props: {pane: WorkspacePane}): unknown;
  /** Retained content for a document tab. */
  'workspace-tab'?(props: {tab: WorkspaceTab; active: boolean}): unknown;
  /** Empty state for a tabbed pane without documents. */
  'workspace-tab-empty'?(props: {pane: WorkspacePane}): unknown;
  /** Extra actions beside a pane's document tab strip. */
  'workspace-tab-actions'?(props: {pane: WorkspacePane}): unknown;
  /** Host controls preceding built-in status content. */
  'status-leading-actions'?(): unknown;
  /** Host controls following built-in status content. */
  'status-actions'?(): unknown;
  /** Host overlays rendered in the shell's retained portal boundary. */
  overlays?(
    props: {
    bounds: OverlayBounds;
    target: HTMLElement | undefined;
  }
  ): unknown;
}>();
provide(frameKey, frame);
const root = ref<HTMLElement>();
watch(
  () => frame.modals.length,
  (count) => {
    if (count && root.value) PointerDrag.cancelFor(root.value);
  },
  {flush: 'sync'}
);
const body = ref<HTMLElement>();
const overlayBoundary = ref<HTMLElement>();
const overlayHost = ref<HTMLElement>();
const overlayId = `frame-overlays-${useId()}`;
watch(
  () => [frame.layout.zoom, frame.layout.density],
  () => {
    if (root.value) PointerDrag.cancelFor(root.value);
    if (overlayHost.value) PointerDrag.cancelFor(overlayHost.value);
  },
  {flush: 'sync'}
);
const windowControls = useWindowControls(frame);
const {bounds, style: overlayStyle} = provideOverlayBoundary(
  overlayBoundary,
  overlayHost
);
const {quickInput, quickInputItems} = frame;
const menuItems = computed(() =>
  frame.resolveMenuItems(
    props.menuItems ?? [
      {
        id: 'view',
        label: 'View',
        children: [
          {id: 'commands', label: 'Commands…', command: 'frame.commands'},
          ...frame.panels.allItems.value.map((view) => ({
            id: view.id,
            label: view.label,
            command: frame.panels.getItemCommand(view.id),
          })),
        ],
      },
      {
        id: 'layout',
        label: 'Layout',
        children: [
          {
            id: 'customize',
            label: 'Customize layout…',
            command: 'frame.layout.customize',
          },
          {id: 'reset', label: 'Reset layout', command: 'frame.layout.reset'},
          {id: 'fullscreen', label: 'Full screen', command: 'frame.fullscreen'},
        ],
      },
    ]
  )
);
watch(
  [root, overlayHost],
  ([shell, overlay], _, cleanup) => {
    const releases = [shell, overlay]
      .filter((element): element is HTMLElement => !!element)
      .map((element) => frame.theme.attach(element));
    cleanup(() => releases.forEach((release) => release()));
  },
  {flush: 'post'}
);
watch(
  () => frame.workspace.closeConfirmation.value,
  (request) => {
    if (!request) {
      frame.closeModal('frame.workspace.unsaved');
      return;
    }
    frame.openModal({
      id: 'frame.workspace.unsaved',
      title: 'Unsaved changes',
      draggable: false,
      resizable: false,
      maximizable: false,
      showCloseButton: false,
      component: markRaw(WorkspaceUnsavedDialog),
      props: {
        titles: request.tabs.map((tab) => tab.title),
        respond: request.respond,
      },
      footer: markRaw(WorkspaceUnsavedActions),
      footerProps: {respond: request.respond},
      width: 440,
      height: 220,
    });
  },
  {flush: 'sync', immediate: true}
);
onBeforeUnmount(new PreferencesPresentation(frame).dispose);
let releaseShortcuts: (() => void) | undefined;
/** Routes only this Frame's keyboard commands, including its portal surfaces. */
function onKey(event: KeyboardEvent): void {
  if (event.defaultPrevented || event.isComposing) return;
  const element = event.target instanceof Element ? event.target : undefined;
  if (element?.closest('[data-frame-shortcut-capture]')) return;
  const kind =
    frame.modals[frame.modals.length - 1]?.id === 'frame.keybindings' ||
    element?.closest('[data-frame-keybindings-surface]')
      ? 'keybindings'
      : frame.modals[frame.modals.length - 1]?.id === 'frame.settings' ||
          element?.closest('[data-frame-settings-surface]')
        ? 'settings'
        : undefined;
  if (
    kind &&
    !quickInput.value &&
    frame[kind].mode.value === 'json' &&
    matchesShortcut(event, 'Ctrl+S')
  ) {
    event.preventDefault();
    void frame[kind].json.save();
    return;
  }
  if (event.key === 'Escape' && frame.layoutCustomizerOpen.value) {
    frame.layoutCustomizerOpen.value = false;
    event.preventDefault();
    return;
  }
  const command = frame.commands.resolveShortcut(event);
  if (command && frame.commands.isEnabled(command.id)) {
    event.preventDefault();
    event.stopPropagation();
    void frame.executeCommand(command.id);
  }
}
onMounted(() => {
  releaseShortcuts = ShellShortcutRouter.register(
    {
      owns: (target) =>
        !!root.value?.contains(target) || !!overlayHost.value?.contains(target),
      handle: onKey,
    },
    document
  );
});
onBeforeUnmount(() => {
  releaseShortcuts?.();
  frame.workspace.closeConfirmation.value?.respond(false);
  frame.closeQuickInput();
});
</script>

<template>
  <div class="frame-viewport frame-box-scope">
    <div
      ref="root"
      class="workbench unified-frame-shell frame-box-scope frame-control-scope frame-shell-text frame-scroll-scope"
      :class="{
        compact: frame.layout.density === 'compact',
        comfortable: frame.layout.density === 'comfortable',
      }"
      :style="{
        '--_frame-local-zoom': frame.layout.zoom,
        '--_frame-density-factor': densityFactor,
      }"
      :data-ui-zoom="uiScale"
      :data-frame-overlay-host="overlayId"
      :inert="frame.modals.length > 0 || undefined"
      @contextmenu.prevent
    >
      <a class="skip-link" href="#workspace">Skip to workspace</a>
      <TitleBar
        :zen-mode="frame.layout.zenMode"
        :maximized="windowControls.maximized.value"
        :app-icon="appIcon"
        :app-name="appName"
        :menu-items="menuItems"
        :title-text="titleText"
        :show-search="showSearch"
        :menu-bar-visible="frame.layout.menuBarVisible"
        @commands="frame.openQuickInput()"
        @execute="frame.executeCommand"
      />
      <div ref="body" class="unified-frame-body">
        <UnifiedLayout :frame="frame" @boundary-host="overlayBoundary = $event">
          <template #workspace>
            <section
              v-if="frame.workspaceBanner.value"
              v-show="frame.layout.bannerVisible"
              class="workspace-banner"
              :aria-label="frame.workspaceBanner.value.label"
              ><component
                :is="frame.workspaceBanner.value.component"
                v-bind="frame.workspaceBanner.value.props"
            /></section>
            <WorkspacePanes>
              <template v-if="$slots.default" #default="scope"
                ><slot :pane="scope.pane"
              /></template>
              <template v-if="$slots['workspace-pane']" #pane="scope"
                ><slot name="workspace-pane" :pane="scope.pane"
              /></template>
              <template v-if="$slots['workspace-tab']" #tab="scope"
                ><slot name="workspace-tab" v-bind="scope"
              /></template>
              <template v-if="$slots['workspace-tab-empty']" #empty="scope"
                ><slot name="workspace-tab-empty" v-bind="scope"
              /></template>
              <template v-if="$slots['workspace-tab-actions']" #actions="scope"
                ><slot name="workspace-tab-actions" v-bind="scope"
              /></template>
            </WorkspacePanes>
          </template>
          <template #status
            ><StatusBar v-show="frame.layout.statusBarVisible"
              ><template #leading
                ><slot name="status-leading-actions" /></template
              ><template #actions
                ><slot name="status-actions" /></template></StatusBar
          ></template>
        </UnifiedLayout>
      </div>
      <Teleport to="body"
        ><div
          :id="overlayId"
          ref="overlayHost"
          class="frame-overlay-host frame-shell-text"
          :style="{
            ...overlayStyle,
            '--_frame-ui-zoom': uiScale,
            '--_frame-density-factor': densityFactor,
          }"
      /></Teleport>
      <Teleport :to="overlayHost ?? 'body'">
        <FrameNotifications v-if="frame.features.notifications" :bottom="8" />
        <div
          class="frame-custom-overlays"
          :inert="frame.modals.length > 0 || undefined"
          ><slot name="overlays" :bounds="bounds" :target="overlayHost"
        /></div>
      </Teleport>
      <OverlayScrollbars :root="root" />
      <FrameModal
        v-for="(modal, index) in frame.modals"
        :key="modal.id"
        :title="modal.title"
        :icon="modal.icon"
        :actions="modal.actions"
        :bounds="overlayBoundary ?? body"
        :width="modal.width"
        :height="modal.height"
        :min-height="modal.minHeight"
        :maximized="modal.maximized"
        :content-padding="modal.contentPadding"
        :draggable="modal.draggable"
        :resizable="modal.resizable"
        :maximizable="modal.maximizable"
        :show-close-button="modal.showCloseButton"
        :active="index === frame.modals.length - 1"
        :layer="index"
        @close="frame.closeModal(modal.id)"
      >
        <template
          v-if="
            modal.id === 'frame.settings' || modal.id === 'frame.keybindings'
          "
          #header-actions
          ><PreferencesHeaderActions
            :kind="modal.id === 'frame.settings' ? 'settings' : 'keybindings'"
            in-modal
        /></template>
        <component :is="modal.component" v-bind="modal.props" />
        <template v-if="modal.footer" #footer
          ><component :is="modal.footer" v-bind="modal.footerProps"
        /></template>
      </FrameModal>
      <FrameQuickMenu
        v-if="quickInput"
        :key="quickInput.id"
        :items="quickInputItems"
        :searchable="quickInput.searchable"
        :initial-query="quickInput.initialQuery"
        :initial-selected-id="quickInput.initialSelectedId"
        :mode="quickInput.mode"
        :category="quickInput.category"
        :categories="frame.commands.prefixes.list()"
        :title="quickInput.title"
        :placeholder="quickInput.placeholder"
        :position="frame.layout.quickInputPosition"
        @state="quickInput.onStateChange?.($event)"
        @mode="frame.setQuickInputMode"
        @close="frame.closeQuickInput()"
        @accept="frame.acceptQuickInput"
      />
      <LayoutSettings
        v-if="frame.layoutCustomizerOpen.value"
        :frame="frame"
        @close="frame.layoutCustomizerOpen.value = false"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.frame-viewport {
  display: flex;
  position: relative;
  width: 100%;
  height: 100dvh;
  max-height: 100%;
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}
.unified-frame-shell {
  display: grid;
  /* Menu and command-center row height, unchanged by density. @token --frame-titlebar-height */
  --_frame-default-titlebar-height: calc(
    34px + (var(--_frame-density-factor, 1) - 1) * 16px
  );
  grid-template-rows:
    var(--frame-titlebar-height, var(--_frame-default-titlebar-height))
    minmax(0, 1fr);
  width: 100%;
  height: 100%;
  zoom: var(--_frame-local-zoom, 1);
  flex: none;
  min-width: 0;
  min-height: 0;
}
.unified-frame-body {
  display: flex;
  position: relative;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}
</style>
