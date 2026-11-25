# Workspace Panes

Independent workspace surfaces that split in four directions.

## Features

### Basic usage

Split the focused pane, supply custom content with setWorkspacePane, or return to a single empty workspace with resetWorkspace. Closing a pane retains the remaining content.

<!-- frame:example id="workspace.basic" -->

```vue
frame.splitWorkspace('right');
frame.setWorkspacePane(frame.workspace.activePane.value, { label: 'Preview', component: Preview });
frame.resetWorkspace();
```

### Composition and configuration

Compose this API with application-owned content. Use the actions in this example to inspect the behavior.

<!-- frame:example id="workspace.configured" -->

```vue
<script setup lang="ts">
import { h, ref, shallowRef, onBeforeUnmount } from 'vue';
import { WorkspacePanes, FrameRoot } from '@frame/core';
import { createFrame } from '@frame/core';
const frame = createFrame();
onBeforeUnmount(() => { frame.dispose(); });
</script>
<template>
<FrameRoot :frame="frame">
<WorkspacePanes >
  <template #default><span v-text="&quot;Example content&quot;" /></template>
</WorkspacePanes>
</FrameRoot>
</template>
```

## APIs

<!-- frame:generated api="workspace" -->

### WorkspacePanes

Source: `packages/core/src/components/framework/WorkspacePanes.vue`

#### Properties

No declared entries.

#### Events

No declared entries.

#### Slots

| Name      | Parameters                                | Return type  | Description                                            |
| --------- | ----------------------------------------- | ------------ | ------------------------------------------------------ |
| `default` | `{ pane: WorkspacePane; }`                | `VNodeChild` | Plain content for the initial workspace pane.          |
| `pane`    | `{ pane: WorkspacePane; }`                | `VNodeChild` | Plain content for additional workspace panes.          |
| `tab`     | `{ tab: WorkspaceTab; active: boolean; }` | `VNodeChild` | Retained document body for a registered workspace tab. |
| `empty`   | `{ pane: WorkspacePane; }`                | `VNodeChild` | Empty state for panes without document tabs.           |
| `actions` | `{ pane: WorkspacePane; }`                | `VNodeChild` | Extra actions beside a pane's document tab strip.      |

#### Exposed API

No declared entries.

### frame.setWorkspacePane

Source: `packages/core/src/framework/workspace/workspaceTypes.ts`

#### Properties

| Name        | Type                      | Default  | Description                                                 |
| ----------- | ------------------------- | -------- | ----------------------------------------------------------- |
| `label`     | `string`                  | Required | Human-readable name displayed by the owning surface.        |
| `component` | `Component`               | Omitted  | Host-supplied Vue component rendered for this contribution. |
| `props`     | `Record<string, unknown>` | Omitted  | Properties forwarded to the host-supplied component.        |

#### Events

No declared entries.

#### Slots

No declared entries.

#### Exposed API

| Name                     | Parameters                                  | Return type | Description                                                                         |
| ------------------------ | ------------------------------------------- | ----------- | ----------------------------------------------------------------------------------- |
| `frame.setWorkspacePane` | `id: string, content: WorkspacePaneContent` | `void`      | Shares the existing workspace.setPane operation or state with the public shell API. |

<!-- /frame:generated -->

## Styling

Use the shared theme variables in application content. Component-specific declarations and their defaults are listed below.

<!-- frame:generated styles="workspace" -->

| CSS variable                                                                                       | Theme path                                                                                       | Default expression                                                                          | Purpose                                                                                | Context                                         |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ----------------------------------------------- |
| `--frame-menu-background`                                                                          | `frame.menu.background`                                                                          | `var(--frame-canvas)`                                                                       | Surface behind floating shell navigation and drag feedback.                            | `.frame-drag-preview`                           |
| `--frame-spacing-small`                                                                            | `frame.spacing.small`                                                                            | `var(--frame-spacing-unit)`                                                                 | Compact shared spacing step used by menu insets, view rails, and dense content groups. | `.frame-drag-preview`                           |
| `--frame-text`                                                                                     | `frame.text`                                                                                     | `#cccccc`                                                                                   | Primary foreground for readable text and icons across shell and application content.   | `.frame-drag-preview`                           |
| `--frame-canvas`                                                                                   | `frame.canvas`                                                                                   | `#101112`                                                                                   | Content canvas background used by workspace panes and recessed content.                | `.frame-drag-preview`                           |
| `--frame-line`                                                                                     | `frame.line`                                                                                     | `#2b2b2b`                                                                                   | Neutral divider color for content boundaries, tracks, and structural separators.       | `.frame-drag-preview`                           |
| `--frame-radius-medium`                                                                            | `frame.radius.medium`                                                                            | `4px`                                                                                       | Medium shared corner radius used by ordinary controls.                                 | `.frame-drag-preview`                           |
| `--frame-overlay-shadow`                                                                           | `frame.overlay.shadow`                                                                           | `0 14px 50px #0006`                                                                         | Elevation shadow separating floating overlays from underlying content.                 | `.frame-drag-preview`                           |
| `--frame-workspace-pane-content-pane-placeholder-min-height`                                       | `frame.workspace.pane.content.pane.placeholder.min.height`                                       | `0`                                                                                         | Minimum height for .workspace-pane-content > .pane-placeholder.                        | `.workspace-pane-content > .pane-placeholder`   |
| `--frame-workspace-pane-content-pane-placeholder-padding`                                          | `frame.workspace.pane.content.pane.placeholder.padding`                                          | `0`                                                                                         | Internal spacing for .workspace-pane-content > .pane-placeholder.                      | `.workspace-pane-content > .pane-placeholder`   |
| `--frame-canvas-centering-centered-workspace-width`                                                | `frame.canvas.centering.centered.workspace.width`                                                | `100%`                                                                                      | Width for .canvas-centering.centered > .workspace.                                     | `.canvas-centering.centered > .workspace`       |
| `--frame-line`                                                                                     | `frame.line`                                                                                     | No declared default; supplied by context.                                                   | Neutral divider color for content boundaries, tracks, and structural separators.       | `.canvas-centering.centered > .workspace`       |
| `--frame-workspace-pane-host-min-width`                                                            | `frame.workspace.pane.host.min.width`                                                            | `0`                                                                                         | Minimum width for .workspace-pane-host, .workspace-pane-content.                       | `.workspace-pane-host, .workspace-pane-content` |
| `--frame-workspace-pane-host-min-height`                                                           | `frame.workspace.pane.host.min.height`                                                           | `0`                                                                                         | Minimum height for .workspace-pane-host, .workspace-pane-content.                      | `.workspace-pane-host, .workspace-pane-content` |
| `--frame-workspace-pane-content-workspace-min-height`                                              | `frame.workspace.pane.content.workspace.min.height`                                              | `100%`                                                                                      | Minimum height for .workspace-pane-content > .workspace.                               | `.workspace-pane-content > .workspace`          |
| `--frame-WorkspaceCanvas-exposes-a-slot-future-tools-occupy-this-surface-workspace-min-height`     | `frame.WorkspaceCanvas.exposes.a.slot.future.tools.occupy.this.surface.workspace.min.height`     | `0`                                                                                         | Minimum height for .frame-workspace-surface.                                           | `.frame-workspace-surface`                      |
| `--frame-WorkspaceCanvas-exposes-a-slot-future-tools-occupy-this-surface-workspace-min-width`      | `frame.WorkspaceCanvas.exposes.a.slot.future.tools.occupy.this.surface.workspace.min.width`      | `0`                                                                                         | Minimum width for .frame-workspace-surface.                                            | `.frame-workspace-surface`                      |
| `--frame-WorkspaceCanvas-exposes-a-slot-future-tools-occupy-this-surface-workspace-outline-offset` | `frame.WorkspaceCanvas.exposes.a.slot.future.tools.occupy.this.surface.workspace.outline.offset` | `-3px`                                                                                      | Outline offset for .frame-workspace-surface.                                           | `.frame-workspace-surface`                      |
| `--frame-panel-radius`                                                                             | `frame.panel.radius`                                                                             | `6px`                                                                                       | Corner radius for .workspace-panes .workspace-pane.                                    | `.workspace-panes .workspace-pane`              |
| `--frame-workspace-pane-radius`                                                                    | `frame.workspace.pane.radius`                                                                    | `var(     --frame-panel-radius,     6px   )`                                                | Corner radius for .workspace-panes .workspace-pane.                                    | `.workspace-panes .workspace-pane`              |
| `--frame-panel-radius`                                                                             | `frame.panel.radius`                                                                             | `6px`                                                                                       | Corner radius for .workspace-panes .workspace-pane.multiple.                           | `.workspace-panes .workspace-pane.multiple`     |
| `--frame-workspace-pane-radius`                                                                    | `frame.workspace.pane.radius`                                                                    | `var(     --frame-panel-radius,     6px   )`                                                | Corner radius for .workspace-panes .workspace-pane.multiple.                           | `.workspace-panes .workspace-pane.multiple`     |
| `--frame-reorder-preview-border`                                                                   | `frame.reorder.preview.border`                                                                   | `var(--frame-border-color)`                                                                 | Border for .frame-drag-preview.                                                        | `.frame-drag-preview`                           |
| `--frame-drag-preview-border`                                                                      | `frame.drag.preview.border`                                                                      | `var(     --frame-reorder-preview-border,     var(--frame-border-color)   )`                | Border for .frame-drag-preview.                                                        | `.frame-drag-preview`                           |
| `--frame-radius`                                                                                   | `frame.radius`                                                                                   | `4px`                                                                                       | Corner radius for .frame-drag-preview.                                                 | `.frame-drag-preview`                           |
| `--frame-bg`                                                                                       | `frame.bg`                                                                                       | `#181818`                                                                                   | Background for .frame-drag-preview.                                                    | `.frame-drag-preview`                           |
| `--frame-reorder-preview-background`                                                               | `frame.reorder.preview.background`                                                               | `var(     --frame-bg,     #181818   )`                                                      | Background for .frame-drag-preview.                                                    | `.frame-drag-preview`                           |
| `--frame-drag-preview-background`                                                                  | `frame.drag.preview.background`                                                                  | `var(     --frame-reorder-preview-background,     var(     --frame-bg,     #181818   )   )` | Background for .frame-drag-preview.                                                    | `.frame-drag-preview`                           |
| `--frame-reorder-preview-shadow`                                                                   | `frame.reorder.preview.shadow`                                                                   | `0 4px 12px #0005`                                                                          | Elevation shadow for .frame-drag-preview.                                              | `.frame-drag-preview`                           |
| `--frame-drag-preview-shadow`                                                                      | `frame.drag.preview.shadow`                                                                      | `var(     --frame-reorder-preview-shadow,     0 4px 12px #0005   )`                         | Elevation shadow for .frame-drag-preview.                                              | `.frame-drag-preview`                           |
| `--frame-border-color`                                                                             | `frame.border.color`                                                                             | `#303030`                                                                                   | Shared resting border color inherited by menus and form controls.                      | `.frame-drag-preview`                           |
| `--frame-text`                                                                                     | `frame.text`                                                                                     | No declared default; supplied by context.                                                   | Primary foreground for readable text and icons across shell and application content.   | `.frame-drag-preview`                           |

Expressions are preserved as written; their computed values depend on the active theme and component state.

<!-- /frame:generated -->
