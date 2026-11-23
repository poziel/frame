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
  Comment,
  Fragment,
  Text,
  isVNode,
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
import FrameHeader from './FrameHeader.vue';
import FrameWebHeader from './FrameWebHeader.vue';
import FrameShellNavigation from './FrameShellNavigation.vue';
import FrameShellMenu from './FrameShellMenu.vue';
import FrameFooter from './FrameFooter.vue';
import FrameBody from './FrameBody.vue';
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
const slots = defineSlots<{
  /** Host header content alongside branding or navigation. */
  'header-leading'?(): unknown;
  /** Host center content; replaces the desktop title/command-center presentation. */
  'header-center'?(): unknown;
  /** Host account controls/actions, before desktop window controls. */
  'header-trailing'?(): unknown;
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
/** Empty conditional slots do not reserve a center track. Called during rendering. */
function hasHeaderCenter(): boolean {
  return hasRenderedContent(slots['header-center']?.());
}
/** Recognize rendered nodes without mounting host content twice. */
function hasRenderedContent(content: unknown): boolean {
  if (Array.isArray(content)) return content.some(hasRenderedContent);
  if (!isVNode(content))
    return typeof content === 'string'
      ? !!content.trim()
      : typeof content === 'number';
  if (content.type === Comment) return false;
  if (content.type === Fragment || content.type === Text)
    return hasRenderedContent(content.children);
  return true;
}
provide(frameKey, frame);
const root = ref<HTMLElement>();
watch(
  () => frame.modals.length,
  (count) => {
    if (count && root.value) PointerDrag.cancelFor(root.value);
  },
  {flush: 'sync'}
);
const headerParking = ref<HTMLElement>();
const leadingHost = ref<HTMLElement>();
const webLeadingContentHost = ref<HTMLElement>();
const navigationContentHost = ref<HTMLElement>();
const centerHost = ref<HTMLElement>();
const trailingHost = ref<HTMLElement>();
const webTrailingContentHost = ref<HTMLElement>();
const headerNavigationHost = ref<HTMLElement>();
const sideNavigationHost = ref<HTMLElement>();
const leadingMenuHost = ref<HTMLElement>();
const trailingMenuHost = ref<HTMLElement>();
const navigationIconCenter = ref<number>();
/** Convert the owned navigation glyph center to local header CSS coordinates. */
function updateNavigationIconCenter(center: number | undefined): void {
  navigationIconCenter.value =
    center !== undefined && root.value
      ? (center - root.value.getBoundingClientRect().x) / uiScale.value
      : undefined;
}
const navigationTarget = computed(
  () =>
    (frame.shell.navigationPlacement.value === 'header'
      ? headerNavigationHost.value
      : sideNavigationHost.value) ?? headerParking.value
);
const overlayBoundary = ref<HTMLElement>();
const overlayHost = ref<HTMLElement>();
const overlayId = `frame-overlays-${useId()}`;
const workspaceId = `frame-workspace-${useId()}`;
watch(
  () => [frame.layout.zoom, frame.layout.density],
  () => {
    if (root.value) PointerDrag.cancelFor(root.value);
    if (overlayHost.value) PointerDrag.cancelFor(overlayHost.value);
  },
  {flush: 'sync'}
);
watch(
  () => frame.shell.mode.value,
  () => {
    if (root.value) PointerDrag.cancelFor(root.value);
    if (overlayHost.value) PointerDrag.cancelFor(overlayHost.value);
    frame.closeQuickInput();
    frame.closeLayoutCustomizer();
  },
  {flush: 'sync'}
);
const windowControls = useWindowControls(frame);
const {bounds, style: overlayStyle} = provideOverlayBoundary(
  overlayBoundary,
  overlayHost
);
const {quickInput, quickInputItems} = frame;
const commandCenterX = ref<number>();
let commandCenterObserver: ResizeObserver | undefined;
/** Command discovery and layout settings share the header center. */
function measureCommandCenter(): void {
  const rect = root.value?.getBoundingClientRect();
  commandCenterX.value = rect ? rect.left + rect.width / 2 : undefined;
}
watch(
  [root, () => quickInput.value?.id, frame.layoutCustomizerOpen],
  measureCommandCenter,
  {
    flush: 'post',
  }
);
onMounted(() => {
  commandCenterObserver = new ResizeObserver(measureCommandCenter);
  if (root.value) commandCenterObserver.observe(root.value);
  window.addEventListener('resize', measureCommandCenter);
  window.addEventListener('scroll', measureCommandCenter, true);
  measureCommandCenter();
});
onBeforeUnmount(() => {
  commandCenterObserver?.disconnect();
  window.removeEventListener('resize', measureCommandCenter);
  window.removeEventListener('scroll', measureCommandCenter, true);
});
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
  <div
    ref="root"
    class="frame-root frame-box-scope frame-control-scope frame-shell-text frame-scroll-scope"
    :data-frame-density="frame.layout.density"
    :data-shell="frame.shell.mode.value"
    :data-header-visible="frame.shell.headerVisible.value"
    :style="{
      '--_frame-local-zoom': frame.layout.zoom,
      '--_frame-density-factor': densityFactor,
    }"
    :data-ui-zoom="uiScale"
    :data-frame-overlay-host="overlayId"
    :inert="frame.modals.length > 0 || undefined"
    @contextmenu.prevent
  >
    <a class="frame-skip-link" :href="`#${workspaceId}`">Skip to workspace</a>
    <FrameHeader
      v-if="frame.shell.mode.value === 'desktop'"
      v-show="frame.shell.headerVisible.value"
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
    >
      <template v-if="$slots['header-leading']" #leading
        ><div ref="leadingHost" class="frame-header-content-host"
      /></template>
      <template v-if="$slots['header-center']" #center
        ><div ref="centerHost" class="frame-header-content-host"
      /></template>
      <template v-if="$slots['header-trailing']" #trailing
        ><div ref="trailingHost" class="frame-header-content-host"
      /></template>
    </FrameHeader>
    <FrameWebHeader
      v-else
      v-show="frame.shell.headerVisible.value"
      :app-icon="appIcon"
      :app-name="appName"
      :navigation-icon-center="navigationIconCenter"
    >
      <template #navigation
        ><div
          ref="headerNavigationHost"
          v-show="frame.shell.navigationPlacement.value === 'header'"
          class="frame-header-navigation-host"
      /></template>
      <template
        v-if="frame.shell.navigationPlacement.value !== 'header'"
        #leading
        ><div ref="leadingMenuHost" class="frame-header-menu-host"
      /></template>
      <template v-if="hasHeaderCenter()" #center
        ><div ref="centerHost" class="frame-header-content-host"
      /></template>
      <template #trailing
        ><div ref="trailingMenuHost" class="frame-header-menu-host"
      /></template>
    </FrameWebHeader>
    <div class="frame-middle">
      <div
        ref="sideNavigationHost"
        class="frame-side-navigation"
        v-show="
          frame.shell.mode.value === 'web' &&
          frame.shell.navigationPlacement.value !== 'header'
        "
        :data-edge="frame.shell.navigationPlacement.value"
        :data-density="frame.layout.density"
      />
      <FrameBody :frame="frame" @boundary-host="overlayBoundary = $event">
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
          <WorkspacePanes :id="workspaceId">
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
      </FrameBody>
    </div>
    <FrameFooter>
      <template #leading><slot name="status-leading-actions" /></template>
      <template #actions><slot name="status-actions" /></template>
    </FrameFooter>
    <div ref="headerParking" hidden class="frame-header-parking" />
    <Teleport
      v-if="headerParking && $slots['header-leading']"
      :to="
        (frame.shell.mode.value === 'web'
          ? frame.shell.navigationPlacement.value === 'header'
            ? navigationContentHost
            : webLeadingContentHost
          : leadingHost) ?? headerParking
      "
      ><slot name="header-leading"
    /></Teleport>
    <Teleport
      v-if="headerParking && $slots['header-center']"
      :to="centerHost ?? headerParking"
      ><slot name="header-center"
    /></Teleport>
    <Teleport
      v-if="headerParking && $slots['header-trailing']"
      :to="
        (frame.shell.mode.value === 'web'
          ? webTrailingContentHost
          : trailingHost) ?? headerParking
      "
      ><slot name="header-trailing"
    /></Teleport>
    <Teleport
      v-if="headerParking && navigationTarget"
      :to="frame.shell.mode.value === 'web' ? navigationTarget : headerParking"
    >
      <FrameShellNavigation
        :app-icon="appIcon"
        :app-name="appName"
        :boundary="root"
        :overlay-host="overlayHost"
        @icon-center="updateNavigationIconCenter"
      >
        <template
          v-if="
            frame.shell.mode.value === 'web' &&
            frame.shell.navigationPlacement.value === 'header' &&
            $slots['header-leading']
          "
          #headerContent
          ><div ref="navigationContentHost" class="frame-header-content-host"
        /></template>
      </FrameShellNavigation>
    </Teleport>
    <Teleport v-if="headerParking" :to="leadingMenuHost ?? headerParking">
      <FrameShellMenu
        :controller="frame.shell.headerMenus.leading"
        :shown="
          frame.shell.mode.value === 'web' &&
          frame.shell.headerVisible.value &&
          frame.shell.navigationPlacement.value !== 'header'
        "
        label="Leading header menu"
        :boundary="root"
        :overlay-host="overlayHost"
      >
        <template
          v-if="
            frame.shell.mode.value === 'web' &&
            frame.shell.navigationPlacement.value !== 'header' &&
            $slots['header-leading']
          "
          ><div ref="webLeadingContentHost" class="frame-header-content-host"
        /></template>
      </FrameShellMenu>
    </Teleport>
    <Teleport v-if="headerParking" :to="trailingMenuHost ?? headerParking">
      <FrameShellMenu
        :controller="frame.shell.headerMenus.trailing"
        :shown="
          frame.shell.mode.value === 'web' && frame.shell.headerVisible.value
        "
        label="Trailing header menu"
        trailing
        :boundary="root"
        :overlay-host="overlayHost"
      >
        <template
          v-if="frame.shell.mode.value === 'web' && $slots['header-trailing']"
          ><div ref="webTrailingContentHost" class="frame-header-content-host"
        /></template>
      </FrameShellMenu>
    </Teleport>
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
      :bounds="overlayBoundary ?? root"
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
        v-if="modal.id === 'frame.settings' || modal.id === 'frame.keybindings'"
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
      :navigate="quickInput.mode !== 'pick'"
      :searchable="quickInput.searchable"
      :initial-query="quickInput.initialQuery"
      :initial-selected-id="quickInput.initialSelectedId"
      :mode="quickInput.mode"
      :category="quickInput.category"
      :categories="frame.commands.prefixes.list()"
      :title="quickInput.title"
      :placeholder="quickInput.placeholder"
      :position="frame.layout.quickInputPosition"
      :horizontal-center="commandCenterX"
      @state="quickInput.onStateChange?.($event)"
      @mode="frame.setQuickInputMode"
      @close="frame.closeQuickInput()"
      @accept="frame.acceptQuickInput"
    />
    <LayoutSettings
      v-if="frame.layoutCustomizerOpen.value"
      :frame="frame"
      :horizontal-center="commandCenterX"
      :show-search="
        showSearch &&
        (frame.shell.mode.value === 'desktop' || !!$slots['header-center'])
      "
      @close="frame.layoutCustomizerOpen.value = false"
    />
  </div>
</template>

<style scoped lang="scss">
.frame-root[data-shell='web'] {
  --_frame-web-density-factor: calc(
    1 + (var(--_frame-density-factor, 1) - 1) / 2
  );
}
.frame-root[data-shell='web'][data-frame-density='compact'] {
  --_frame-web-density-factor: 0.85;
}
.frame-root {
  display: grid;
  position: relative;
  /* Menu and command-center row height, unchanged by density. @token --frame-titlebar-height */
  --_frame-default-titlebar-height: calc(
    34px + (var(--_frame-density-factor, 1) - 1) * 16px
  );
  grid-template-rows:
    calc(
      var(--frame-titlebar-height, var(--_frame-default-titlebar-height)) *
        var(--_frame-local-zoom, 1)
    )
    minmax(0, 1fr)
    auto;
  width: 100%;
  height: 100dvh;
  max-height: 100%;
  flex: 1;
  min-width: 0;
  min-height: 0;
}
.frame-root[data-shell='web'] {
  grid-template-rows: auto minmax(0, 1fr) auto;
}
.frame-root > .frame-header,
.frame-root > .frame-middle,
.frame-root > .frame-footer,
.frame-root > .frame-skip-link {
  zoom: var(--_frame-local-zoom, 1);
}
.frame-root[data-header-visible='false'] {
  grid-template-rows: 0 minmax(0, 1fr) auto;
}
.frame-root > .frame-header {
  grid-row: 1;
}
.frame-middle {
  grid-row: 2;
  display: flex;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}
.frame-root > .frame-footer {
  grid-row: 3;
}
.frame-side-navigation {
  flex: 0 0 auto;
  box-sizing: border-box;
  min-width: 0;
  min-height: 0;
  max-width: 40%;
  /* Shared spacing fallback for the body inset. @token --frame-spacing-small */
  --_frame-default-navigation-spacing: 4px;
  /* Match the body edge inset on the outside of protected side navigation. @token --frame-workbench-body-gap */
  --_frame-default-navigation-body-gap: var(
    --frame-spacing-small,
    var(--_frame-default-navigation-spacing)
  );
  --_frame-navigation-edge-gap: calc(
    var(--frame-workbench-body-gap, var(--_frame-default-navigation-body-gap)) *
      var(--_frame-density-factor, 1)
  );
}
.frame-side-navigation[data-edge='left'] {
  padding-left: var(--_frame-navigation-edge-gap);
}
.frame-side-navigation[data-edge='right'] {
  order: 1;
  padding-right: var(--_frame-navigation-edge-gap);
}
.frame-side-navigation[data-density='compact'] {
  padding-inline: 0;
}
.frame-header-content-host {
  display: contents;
}
.frame-header-navigation-host {
  display: flex;
  /* Reserve one navigation icon target in narrow headers. @token --frame-view-icon-size */
  --_frame-default-header-navigation-icon: 28px;
  /* Include the target and menu padding. @token --frame-spacing-small @context */
  min-width: calc(
    var(--frame-view-icon-size, var(--_frame-default-header-navigation-icon)) +
      var(--frame-spacing-small) * 4
  );
  flex: 1;
}
.frame-header-menu-host {
  display: flex;
  flex: 1;
  min-width: 0;
}
</style>
