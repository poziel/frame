# Banner

Custom content above the workspace with independent alignment.

## Features

### Basic usage

Register a Vue component and open the Banner. Left, right, center, and justify alignment determine which regions it spans. Banner content stays app-owned.

<!-- frame:example id="banner.basic" -->

```vue
frame.registerBanner({ id: 'review', label: 'Review', component: ReviewBanner });
frame.openBanner();
```

### Composition and configuration

Set titleText explicitly to override its default. The interactive demo exposes every public property.

<!-- frame:example id="banner.configured" -->

```vue
<script setup lang="ts">
import { h, ref, shallowRef, onBeforeUnmount } from 'vue';
import { FrameRoot } from '@frame/core';
import { createFrame } from '@frame/core';
const frame = createFrame();
onBeforeUnmount(() => { frame.dispose(); });
</script>
<template>
<FrameRoot :frame="frame" :title-text="&quot;Example&quot;">
  <template #default><span v-text="&quot;Example content&quot;" /></template>
</FrameRoot>
</template>
```

## APIs

<!-- frame:generated api="banner" -->

### FrameRoot

Source: `packages/core/src/components/framework/FrameRoot.vue`

#### Properties

| Name         | Type                                    | Default             | Description                                                    |
| ------------ | --------------------------------------- | ------------------- | -------------------------------------------------------------- |
| `frame`      | `Frame`                                 | Required            | Stable owning application instance.                            |
| `titleText`  | `string \| undefined`                   | "Frame (Workspace)" | Title displayed in the application chrome.                     |
| `appIcon`    | `Component \| undefined`                | Omitted             | Host branding component.                                       |
| `appName`    | `string \| undefined`                   | Omitted             | Accessible host application name.                              |
| `showSearch` | `boolean \| undefined`                  | true                | Whether the command search affordance is displayed.            |
| `menuItems`  | `readonly FrameMenuItem[] \| undefined` | Omitted             | Host menu contributions, resolved through the command service. |

#### Events

No declared entries.

#### Slots

| Name                     | Parameters                                                     | Return type  | Description                                                                  |
| ------------------------ | -------------------------------------------------------------- | ------------ | ---------------------------------------------------------------------------- |
| `header-leading`         | `None`                                                         | `VNodeChild` | Host header content alongside branding or navigation.                        |
| `header-center`          | `None`                                                         | `VNodeChild` | Host center content; replaces the desktop title/command-center presentation. |
| `header-trailing`        | `None`                                                         | `VNodeChild` | Host account controls/actions, before desktop window controls.               |
| `default`                | `{ pane: WorkspacePane; }`                                     | `VNodeChild` | Plain content for the initial workspace pane.                                |
| `workspace-pane`         | `{ pane: WorkspacePane; }`                                     | `VNodeChild` | Plain content for additional workspace panes.                                |
| `workspace-tab`          | `{ tab: WorkspaceTab; active: boolean; }`                      | `VNodeChild` | Retained content for a document tab.                                         |
| `workspace-tab-empty`    | `{ pane: WorkspacePane; }`                                     | `VNodeChild` | Empty state for a tabbed pane without documents.                             |
| `workspace-tab-actions`  | `{ pane: WorkspacePane; }`                                     | `VNodeChild` | Extra actions beside a pane's document tab strip.                            |
| `status-leading-actions` | `None`                                                         | `VNodeChild` | Host controls preceding built-in status content.                             |
| `status-actions`         | `None`                                                         | `VNodeChild` | Host controls following built-in status content.                             |
| `overlays`               | `{ bounds: OverlayBounds; target: HTMLElement \| undefined; }` | `VNodeChild` | Host overlays rendered in the shell's retained portal boundary.              |

#### Exposed API

No declared entries.

### frame.registerBanner

Source: `packages/core/src/framework/workspace/workspaceBanner.ts`

#### Properties

| Name        | Type                      | Default  | Description                                                 |
| ----------- | ------------------------- | -------- | ----------------------------------------------------------- |
| `id`        | `string`                  | Required | Stable identity used to address this contribution.          |
| `label`     | `string`                  | Required | Human-readable name displayed by the owning surface.        |
| `component` | `Component`               | Required | Host-supplied Vue component rendered for this contribution. |
| `props`     | `Record<string, unknown>` | Omitted  | Properties forwarded to the host-supplied component.        |

#### Events

No declared entries.

#### Slots

No declared entries.

#### Exposed API

| Name                   | Parameters                          | Return type  | Description                                                                               |
| ---------------------- | ----------------------------------- | ------------ | ----------------------------------------------------------------------------------------- |
| `frame.registerBanner` | `banner: WorkspaceBannerDefinition` | `() => void` | Shares the existing registerWorkspaceBanner operation or state with the public shell API. |

<!-- /frame:generated -->

## Styling

Use the shared theme variables in application content. Component-specific declarations and their defaults are listed below.

<!-- frame:generated styles="banner" -->

| CSS variable                                         | Theme path                                         | Default expression                                                            | Purpose                                                                                                                                                                                   | Context                                                                                           |
| ---------------------------------------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `--frame-workbench-not-compact-status-bar-font-size` | `frame.workbench.not.compact.status.bar.font.size` | `11px`                                                                        | Text size for .frame-root:not([data-frame-density='compact']) .frame-footer.                                                                                                              | `.frame-root:not([data-frame-density=compact]) .frame-footer`                                     |
| `--frame-preference-where-workbench-font-size`       | `frame.preference.where.workbench.font.size`       | `11px`                                                                        | Text size for .preference :where(.frame-root, .frame-menu, .palette-backdrop) strong.                                                                                                     | `.preference :where(.frame-root, .frame-menu, .palette-backdrop) strong`                          |
| `--frame-workbench-height`                           | `frame.workbench.height`                           | `100dvh`                                                                      | Height for .frame-root.                                                                                                                                                                   | `.frame-root`                                                                                     |
| `--frame-bg`                                         | `frame.bg`                                         | No declared default; supplied by context.                                     | Base shell background behind its registered regions and content.                                                                                                                          | `.frame-root`                                                                                     |
| `--frame-workspace-banner-min-width`                 | `frame.workspace.banner.min.width`                 | `0`                                                                           | Minimum width for .workspace-banner.                                                                                                                                                      | `.workspace-banner`                                                                               |
| `--frame-workspace-banner-min-height`                | `frame.workspace.banner.min.height`                | `0`                                                                           | Minimum height for .workspace-banner.                                                                                                                                                     | `.workspace-banner`                                                                               |
| `--frame-workspace-banner-border-radius`             | `frame.workspace.banner.border.radius`             | `var(     --frame-radius-large   )`                                           | Corner radius for .workspace-banner.                                                                                                                                                      | `.workspace-banner`                                                                               |
| `--frame-line`                                       | `frame.line`                                       | No declared default; supplied by context.                                     | Neutral divider color for content boundaries, tracks, and structural separators.                                                                                                          | `.workspace-banner`                                                                               |
| `--frame-radius-large`                               | `frame.radius.large`                               | No declared default; supplied by context.                                     | Large shared corner radius used by panel and menu containers.                                                                                                                             | `.workspace-banner`                                                                               |
| `--frame-surface`                                    | `frame.surface`                                    | No declared default; supplied by context.                                     | Neutral raised surface behind grouped content and control compositions.                                                                                                                   | `.workspace-banner`                                                                               |
| `--frame-compact-workspace-banner-border-radius`     | `frame.compact.workspace.banner.border.radius`     | `0`                                                                           | Corner radius for [data-frame-density='compact'] .workspace-banner.                                                                                                                       | `[data-frame-density=compact] .workspace-banner`                                                  |
| `--frame-font-body`                                  | `frame.font.body`                                  | No declared default; supplied by context.                                     | Primary font family inherited by shell content and ordinary controls.                                                                                                                     | `:where(.frame-shell-text)`                                                                       |
| `--frame-font-size-body`                             | `frame.font.size.body`                             | No declared default; supplied by context.                                     | Base text size inherited by shell content and ordinary controls.                                                                                                                          | `:where(.frame-shell-text)`                                                                       |
| `--frame-text`                                       | `frame.text`                                       | No declared default; supplied by context.                                     | Primary foreground for readable text and icons across shell and application content.                                                                                                      | `:where(.frame-shell-text)`                                                                       |
| `--frame-skip-link-padding`                          | `frame.skip.link.padding`                          | `10px`                                                                        | Internal spacing for .frame-skip-link.                                                                                                                                                    | `.frame-skip-link`                                                                                |
| `--frame-skip-link-color`                            | `frame.skip.link.color`                            | `#191b1d`                                                                     | Foreground for .frame-skip-link.                                                                                                                                                          | `.frame-skip-link`                                                                                |
| `--frame-accent`                                     | `frame.accent`                                     | No declared default; supplied by context.                                     | Shared interaction color for keyboard focus, active actions, and accent-filled controls.                                                                                                  | `.frame-skip-link`                                                                                |
| `--frame-accent`                                     | `frame.accent`                                     | No declared default; supplied by context.                                     | Text selection follows the current instance and portal accent.                                                                                                                            | `:where(.frame-shell-text)::selection, :where(.frame-shell-text) ::selection`                     |
| `--frame-accent-foreground`                          | `frame.accent.foreground`                          | No declared default; supplied by context.                                     | Contrasting text on the active theme's accent.                                                                                                                                            | `:where(.frame-shell-text)::selection, :where(.frame-shell-text) ::selection`                     |
| `--frame-where-workbench-border`                     | `frame.where.workbench.border`                     | `0`                                                                           | Border for :where(.frame-root, .frame-menu, .palette-backdrop) button.                                                                                                                    | `:where(.frame-control-scope) button`                                                             |
| `--frame-where-workbench-background`                 | `frame.where.workbench.background`                 | `none`                                                                        | Background for :where(.frame-root, .frame-menu, .palette-backdrop) button.                                                                                                                | `:where(.frame-control-scope) button`                                                             |
| `--frame-where-workbench-outline-offset`             | `frame.where.workbench.outline.offset`             | `-2px`                                                                        | Outline offset for :where(.frame-root, .frame-menu, .palette-backdrop) :is(button, a, input):focus-visible.                                                                               | `:where(.frame-control-scope) :is(button, a, input):focus-visible`                                |
| `--frame-accent`                                     | `frame.accent`                                     | No declared default; supplied by context.                                     | Shared interaction color for keyboard focus, active actions, and accent-filled controls.                                                                                                  | `:where(.frame-control-scope) :is(button, a, input):focus-visible`                                |
| `--frame-where-workbench-color`                      | `frame.where.workbench.color`                      | `#eee`                                                                        | Foreground for :where(.frame-root, .frame-menu, .palette-backdrop) button:hover:not(:disabled).                                                                                           | `:where(.frame-control-scope) button:hover:not(:disabled)`                                        |
| `--frame-where-workbench-margin`                     | `frame.where.workbench.margin`                     | `0`                                                                           | Outer spacing for :where(.frame-root, .frame-menu, .palette-backdrop) :is(h1, h2, p).                                                                                                     | `:where(.frame-control-scope) :is(h1, h2, p)`                                                     |
| `--frame-where-workbench-font-weight`                | `frame.where.workbench.font.weight`                | `500`                                                                         | Text weight for :where(.frame-root, .frame-menu, .palette-backdrop) strong.                                                                                                               | `:where(.frame-control-scope) strong`                                                             |
| `--frame-where-workbench-font-size`                  | `frame.where.workbench.font.size`                  | `10px`                                                                        | Text size for :where(.frame-root, .frame-menu, .palette-backdrop, .frame-tooltip) kbd.                                                                                                    | `:where(.frame-box-scope) kbd`                                                                    |
| `--frame-where-workbench-line-height`                | `frame.where.workbench.line.height`                | `15px`                                                                        | Text line height for :where(.frame-root, .frame-menu, .palette-backdrop, .frame-tooltip) kbd.                                                                                             | `:where(.frame-box-scope) kbd`                                                                    |
| `--frame-where-workbench-color-2`                    | `frame.where.workbench.color.2`                    | `#b8bdc0`                                                                     | Foreground for :where(.frame-root, .frame-menu, .palette-backdrop, .frame-tooltip) kbd.                                                                                                   | `:where(.frame-box-scope) kbd`                                                                    |
| `--frame-shortcut-border-color`                      | `frame.shortcut.border.color`                      | `#35393b`                                                                     | Border for :where(.frame-root, .frame-menu, .palette-backdrop, .frame-tooltip) kbd. Used when --frame-where-workbench-border-2 is unset.                                                  | `:where(.frame-box-scope) kbd`                                                                    |
| `--frame-where-workbench-border-2`                   | `frame.where.workbench.border.2`                   | `1px solid     var(       --frame-shortcut-border-color,       #35393b     )` | Border for :where(.frame-root, .frame-menu, .palette-backdrop, .frame-tooltip) kbd.                                                                                                       | `:where(.frame-box-scope) kbd`                                                                    |
| `--frame-where-workbench-border-radius`              | `frame.where.workbench.border.radius`              | `var(     --frame-radius-medium   )`                                          | Corner radius for :where(.frame-root, .frame-menu, .palette-backdrop, .frame-tooltip) kbd.                                                                                                | `:where(.frame-box-scope) kbd`                                                                    |
| `--frame-where-workbench-background-2`               | `frame.where.workbench.background.2`               | `#242729`                                                                     | Background for :where(.frame-root, .frame-menu, .palette-backdrop, .frame-tooltip) kbd.                                                                                                   | `:where(.frame-box-scope) kbd`                                                                    |
| `--frame-where-workbench-padding`                    | `frame.where.workbench.padding`                    | `0 4px`                                                                       | Internal spacing for :where(.frame-root, .frame-menu, .palette-backdrop, .frame-tooltip) kbd.                                                                                             | `:where(.frame-box-scope) kbd`                                                                    |
| `--frame-radius-medium`                              | `frame.radius.medium`                              | No declared default; supplied by context.                                     | Medium shared corner radius used by ordinary controls.                                                                                                                                    | `:where(.frame-box-scope) kbd`                                                                    |
| `--frame-where-workbench-width`                      | `frame.where.workbench.width`                      | `0`                                                                           | Width for :where( .frame-root, .frame-menu, .palette-backdrop, .frame-modal )::-webkit-scrollbar, :where(.frame-root, .frame-menu, .palette-backdrop, .frame-modal) ::-webkit-scrollbar.  | `:where(.frame-scroll-scope)::-webkit-scrollbar, :where(.frame-scroll-scope) ::-webkit-scrollbar` |
| `--frame-where-workbench-height`                     | `frame.where.workbench.height`                     | `0`                                                                           | Height for :where( .frame-root, .frame-menu, .palette-backdrop, .frame-modal )::-webkit-scrollbar, :where(.frame-root, .frame-menu, .palette-backdrop, .frame-modal) ::-webkit-scrollbar. | `:where(.frame-scroll-scope)::-webkit-scrollbar, :where(.frame-scroll-scope) ::-webkit-scrollbar` |
| `--frame-titlebar-height`                            | `frame.titlebar.height`                            | `calc(     34px + (var(--_frame-density-factor, 1) - 1) * 16px   )`           | Menu and command-center row height, unchanged by density.                                                                                                                                 | `.frame-root`                                                                                     |
| `--frame-spacing-small`                              | `frame.spacing.small`                              | `4px`                                                                         | Shared spacing fallback for the body inset.                                                                                                                                               | `.frame-root > :deep(.frame-navigation)`                                                          |
| `--frame-workbench-body-gap`                         | `frame.workbench.body.gap`                         | `var(     --frame-spacing-small,     4px   )`                                 | Match the body edge inset on the outside of protected navigation.                                                                                                                         | `.frame-root > :deep(.frame-navigation)`                                                          |
| `--frame-view-icon-size`                             | `frame.view.icon.size`                             | `28px`                                                                        | Reserve one navigation icon target in narrow headers.                                                                                                                                     | `.frame-header-navigation-host`                                                                   |
| `--frame-spacing-small`                              | `frame.spacing.small`                              | No declared default; supplied by context.                                     | Include the target and menu padding.                                                                                                                                                      | `.frame-header-navigation-host`                                                                   |

Expressions are preserved as written; their computed values depend on the active theme and component state.

<!-- /frame:generated -->
