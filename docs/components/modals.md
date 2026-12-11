# Modals

Movable, resizable dialogs within the workbench.

## Features

### Basic usage

Open a registered Vue component with frame.openModal. The modal traps focus, closes on Escape, and supports maximize/restore. Set createFrame({ modal: { contentPadding: 16, width: 480, height: 280 } }) for application defaults. Override contentPadding with 0 for edge-to-edge content; set draggable, resizable, or maximizable to false independently. Supply footer and footerProps for application-owned bottom actions. Background content becomes inert while a modal is active.

<!-- frame:example id="modals.basic" -->

```vue
<script setup lang="ts">
import { h, ref, shallowRef, onBeforeUnmount } from 'vue';
import { FrameModal, FrameRoot } from '@frame/core';
import { createFrame } from '@frame/core';
const frame = createFrame();
onBeforeUnmount(() => { frame.dispose(); });
</script>
<template>
<FrameRoot :frame="frame">
<FrameModal :title="&quot;Example dialog&quot;">
  <template #default><span v-text="&quot;Example content&quot;" /></template>
</FrameModal>
</FrameRoot>
</template>
```

### Composition and configuration

Set active explicitly to override its default. The interactive demo exposes every public property.

<!-- frame:example id="modals.configured" -->

```vue
<script setup lang="ts">
import { h, ref, shallowRef, onBeforeUnmount } from 'vue';
import { FrameModal, FrameRoot } from '@frame/core';
import { createFrame } from '@frame/core';
const frame = createFrame();
const demoActive = false;
onBeforeUnmount(() => { frame.dispose(); });
</script>
<template>
<FrameRoot :frame="frame">
<FrameModal :title="&quot;Example dialog&quot;" :active="demoActive">
  <template #default><span v-text="&quot;Example content&quot;" /></template>
</FrameModal>
</FrameRoot>
</template>
```

## APIs

<!-- frame:generated api="modals" -->

### FrameModal

Source: `packages/core/src/components/framework/FrameModal.vue`

#### Properties

| Name              | Type                                      | Default  | Description                                                                              |
| ----------------- | ----------------------------------------- | -------- | ---------------------------------------------------------------------------------------- |
| `title`           | `string`                                  | Required | Visible heading and accessible name for this presentation.                               |
| `icon`            | `ComponentSource<IconProps> \| undefined` | Omitted  | Vue icon component shown beside the presentation title.                                  |
| `actions`         | `readonly PanelAction[] \| undefined`     | Omitted  | Header action definitions; available actions overflow when the header cannot fit them.   |
| `bounds`          | `HTMLElement \| undefined`                | Omitted  | Optional element constraining modal geometry in addition to the owning overlay boundary. |
| `active`          | `boolean \| undefined`                    | true     | Whether this modal is the active interactive presentation; defaults to true.             |
| `width`           | `number \| undefined`                     | Omitted  | Initial modal width in pixels, fitted to the available bounds.                           |
| `height`          | `number \| undefined`                     | Omitted  | Initial modal height in pixels, fitted to the available bounds.                          |
| `presentation`    | `"modal" \| "drawer" \| undefined`        | "modal"  | Places the surface at the center or attaches it to an edge.                              |
| `drawerSide`      | `DrawerSide \| undefined`                 | "right"  | Physical edge for drawer presentation.                                                   |
| `footerAlign`     | `"left" \| "right" \| undefined`          | Omitted  | Alignment of the custom footer actions.                                                  |
| `minHeight`       | `number \| undefined`                     | Omitted  | Minimum modal height in pixels, subject to the available bounds.                         |
| `maximized`       | `boolean \| undefined`                    | false    | Initial maximized presentation state.                                                    |
| `contentPadding`  | `string \| number \| undefined`           | Omitted  | Content padding in pixels or a CSS shorthand; omission uses the modal theme token.       |
| `draggable`       | `boolean \| undefined`                    | true     | Allows moving the modal with pointer and keyboard controls; defaults to true.            |
| `resizable`       | `boolean \| undefined`                    | Omitted  | Allows resizing by pointer and keyboard; only centered modals enable it by default.      |
| `maximizable`     | `boolean \| undefined`                    | true     | Offers modal maximize and restore interaction; defaults to true.                         |
| `showCloseButton` | `boolean \| undefined`                    | true     | Displays the title-bar close button; defaults to true.                                   |
| `layer`           | `number \| undefined`                     | 0        | Stacking position within the owning modal overlay layer; defaults to zero.               |

#### Events

| Name    | Parameters | Return type | Description                                                                      |
| ------- | ---------- | ----------- | -------------------------------------------------------------------------------- |
| `close` | `None`     | `void`      | Requests dismissal of this presentation without disposing its owning controller. |

#### Slots

| Name             | Parameters           | Return type  | Description                                                        |
| ---------------- | -------------------- | ------------ | ------------------------------------------------------------------ |
| `drag-preview`   | `{ title: string; }` | `VNodeChild` | Optional pointer-following representation while moving the dialog. |
| `default`        | `None`               | `VNodeChild` | Modal body rendered within the configured content padding.         |
| `header-actions` | `None`               | `VNodeChild` | Additional title-bar controls before window actions.               |
| `footer`         | `None`               | `VNodeChild` | Optional footer content; omission reserves no footer area.         |

#### Exposed API

No declared entries.

### frame.openModal

Source: `packages/core/src/components/framework/modal.ts`

#### Properties

| Name              | Type                         | Default  | Description                                                                   |
| ----------------- | ---------------------------- | -------- | ----------------------------------------------------------------------------- |
| `id`              | `string`                     | Required | Stable identity used to address this contribution.                            |
| `title`           | `string`                     | Required | Heading displayed by the owning presentation.                                 |
| `component`       | `Component`                  | Required | Host-supplied Vue component rendered for this contribution.                   |
| `props`           | `Record<string, unknown>`    | Omitted  | Properties forwarded to the host-supplied component.                          |
| `icon`            | `ComponentSource<IconProps>` | Omitted  | Optional icon rendered beside the contribution.                               |
| `actions`         | `readonly PanelAction[]`     | Omitted  | Actions offered by the owning surface.                                        |
| `width`           | `number`                     | Omitted  | Requested presentation width in pixels, constrained by the shell bounds.      |
| `height`          | `number`                     | Omitted  | Requested presentation height in pixels, constrained by the shell bounds.     |
| `maximized`       | `boolean`                    | Omitted  | Initial maximized presentation for this modal.                                |
| `footer`          | `Component`                  | Omitted  | Optional host-owned footer component.                                         |
| `footerProps`     | `Record<string, unknown>`    | Omitted  | Properties forwarded to the footer component.                                 |
| `presentation`    | `'modal' \| 'drawer'`        | Omitted  | Displays the surface at the center or attaches it to an edge.                 |
| `drawerSide`      | `DrawerSide`                 | Omitted  | Edge used for drawer presentation.                                            |
| `footerAlign`     | `'left' \| 'right'`          | Omitted  | Aligns custom footer actions.                                                 |
| `showCloseButton` | `boolean`                    | Omitted  | Shows the header close button. Defaults to true; Escape still dismisses.      |
| `minHeight`       | `number`                     | Omitted  | Minimum height in pixels, capped by available shell space. Default: 160.      |
| `contentPadding`  | `number \| string`           | Omitted  | CSS padding shorthand or pixels; zero removes padding.                        |
| `draggable`       | `boolean`                    | Omitted  | Whether pointer dragging is allowed for this contribution.                    |
| `resizable`       | `boolean`                    | Omitted  | Enables resizing. Defaults to true for centered modals and false for drawers. |
| `maximizable`     | `boolean`                    | Omitted  | Whether the user can toggle maximized modal presentation.                     |

#### Events

No declared entries.

#### Slots

No declared entries.

#### Exposed API

| Name              | Parameters               | Return type                          | Description                                                                |
| ----------------- | ------------------------ | ------------------------------------ | -------------------------------------------------------------------------- |
| `frame.openModal` | `modal: ModalDefinition` | `{ id: string; close: () => void; }` | Opens or activates a modal, cancelling conflicting transient interactions. |

<!-- /frame:generated -->

## Styling

Use the shared theme variables in application content. Component-specific declarations and their defaults are listed below.

<!-- frame:generated styles="modals" -->

| CSS variable                                           | Theme path                                           | Default expression                                                        | Purpose                                                                                                                                                                                   | Context                                                                                                                         |
| ------------------------------------------------------ | ---------------------------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `--frame-modal-settings-category-gap`                  | `frame.modal.settings.category.gap`                  | `3px`                                                                     | Space between children for .frame-modal .settings-category.                                                                                                                               | `.frame-modal .settings-category`                                                                                               |
| `--frame-modal-settings-category-width`                | `frame.modal.settings.category.width`                | `100%`                                                                    | Width for .frame-modal .settings-category.                                                                                                                                                | `.frame-modal .settings-category`                                                                                               |
| `--frame-modal-settings-category-padding`              | `frame.modal.settings.category.padding`              | `5px 6px`                                                                 | Internal spacing for .frame-modal .settings-category.                                                                                                                                     | `.frame-modal .settings-category`                                                                                               |
| `--frame-modal-settings-category-min-height`           | `frame.modal.settings.category.min.height`           | `28px`                                                                    | Minimum height for .frame-modal .settings-category.                                                                                                                                       | `.frame-modal .settings-category`                                                                                               |
| `--frame-modal-settings-category-background`           | `frame.modal.settings.category.background`           | `transparent`                                                             | Background for .frame-modal .settings-category.                                                                                                                                           | `.frame-modal .settings-category`                                                                                               |
| `--frame-modal-settings-category-color`                | `frame.modal.settings.category.color`                | `#a5adb1`                                                                 | Foreground for .frame-modal .settings-category.                                                                                                                                           | `.frame-modal .settings-category`                                                                                               |
| `--frame-modal-settings-category-hover-background`     | `frame.modal.settings.category.hover.background`     | `transparent`                                                             | Background for .frame-modal .settings-category:hover.                                                                                                                                     | `.frame-modal .settings-category:hover`                                                                                         |
| `--frame-modal-settings-category-hover-color`          | `frame.modal.settings.category.hover.color`          | `#d4d4d4`                                                                 | Foreground for .frame-modal .settings-category:hover.                                                                                                                                     | `.frame-modal .settings-category:hover`                                                                                         |
| `--frame-modal-settings-category-selected-background`  | `frame.modal.settings.category.selected.background`  | `transparent`                                                             | Background for .frame-modal .settings-category.selected.                                                                                                                                  | `.frame-modal .settings-category.selected`                                                                                      |
| `--frame-modal-settings-category-selected-color`       | `frame.modal.settings.category.selected.color`       | `#eee`                                                                    | Foreground for .frame-modal .settings-category.selected.                                                                                                                                  | `.frame-modal .settings-category.selected`                                                                                      |
| `--frame-modal-settings-category-selected-font-weight` | `frame.modal.settings.category.selected.font.weight` | `600`                                                                     | Text weight for .frame-modal .settings-category.selected.                                                                                                                                 | `.frame-modal .settings-category.selected`                                                                                      |
| `--frame-modal-button-border`                          | `frame.modal.button.border`                          | `0`                                                                       | Border for .frame-modal :where(button:not(.frame-button):not([role='checkbox'])).                                                                                                         | `.frame-modal :where(button:not(.frame-button):not([role=checkbox]):not([role=switch]))`                                        |
| `--frame-modal-button-background`                      | `frame.modal.button.background`                      | `transparent`                                                             | Background for .frame-modal :where(button:not(.frame-button):not([role='checkbox'])).                                                                                                     | `.frame-modal :where(button:not(.frame-button):not([role=checkbox]):not([role=switch]))`                                        |
| `--frame-modal-button-focus-visible-outline-offset`    | `frame.modal.button.focus.visible.outline.offset`    | `-1px`                                                                    | Outline offset for .frame-modal button:focus-visible, .frame-modal-header:focus-visible, .frame-modal :is(input, select, textarea):focus-visible.                                         | `.frame-modal button:focus-visible, .frame-modal-header:focus-visible, .frame-modal :is(input, select, textarea):focus-visible` |
| `--frame-accent`                                       | `frame.accent`                                       | No declared default; supplied by context.                                 | Shared interaction color for keyboard focus, active actions, and accent-filled controls.                                                                                                  | `.frame-modal button:focus-visible, .frame-modal-header:focus-visible, .frame-modal :is(input, select, textarea):focus-visible` |
| `--frame-modal-button-hover-background`                | `frame.modal.button.hover.background`                | `#ffffff09`                                                               | Background for .frame-modal :where(button:not(.frame-button):not([role='checkbox'])):hover:not(:disabled).                                                                                | `.frame-modal :where(button:not(.frame-button):not([role=checkbox]):not([role=switch])):hover:not(:disabled)`                   |
| `--frame-modal-button-border`                          | `frame.modal.button.border`                          | `0`                                                                       | Border for .frame-modal :where(button:not(.frame-button):not([role='checkbox'])).                                                                                                         | `.frame-modal :where(button:not(.frame-button):not([role=checkbox]))`                                                           |
| `--frame-modal-button-background-2`                    | `frame.modal.button.background.2`                    | `none`                                                                    | Background for .frame-modal :where(button:not(.frame-button):not([role='checkbox'])).                                                                                                     | `.frame-modal :where(button:not(.frame-button):not([role=checkbox]))`                                                           |
| `--frame-modal-is-button-outline-offset`               | `frame.modal.is.button.outline.offset`               | `-1px`                                                                    | Outline offset for .frame-modal :is(button, input, select, textarea):focus-visible.                                                                                                       | `.frame-modal :is(button, input, select, textarea):focus-visible`                                                               |
| `--frame-accent`                                       | `frame.accent`                                       | No declared default; supplied by context.                                 | Shared interaction color for keyboard focus, active actions, and accent-filled controls.                                                                                                  | `.frame-modal :is(button, input, select, textarea):focus-visible`                                                               |
| `--frame-modal-settings-content-p-margin-top`          | `frame.modal.settings.content.p.margin.top`          | `0`                                                                       | Top outer spacing for .frame-modal .settings-content p.                                                                                                                                   | `.frame-modal .settings-content p`                                                                                              |
| `--frame-modal-settings-tree-row-hover-background`     | `frame.modal.settings.tree.row.hover.background`     | `#ffffff08`                                                               | Background for .frame-modal .settings-tree-row:hover.                                                                                                                                     | `.frame-modal .settings-tree-row:hover`                                                                                         |
| `--frame-modal-setting-field-is-select-border`         | `frame.modal.setting.field.is.select.border`         | `1px solid     #3c4246`                                                   | Border for .frame-modal .setting-field :is(select, textarea, input:not([type='checkbox'])).                                                                                               | `.frame-modal .setting-field :is(select, textarea, input:not([type=checkbox]))`                                                 |
| `--frame-modal-setting-field-is-select-background`     | `frame.modal.setting.field.is.select.background`     | `#1b1d1e`                                                                 | Background for .frame-modal .setting-field :is(select, textarea, input:not([type='checkbox'])).                                                                                           | `.frame-modal .setting-field :is(select, textarea, input:not([type=checkbox]))`                                                 |
| `--frame-modal-header-gap`                             | `frame.modal.header.gap`                             | `8px`                                                                     | Space between children for .frame-modal-header.                                                                                                                                           | `.frame-dialog-header`                                                                                                          |
| `--frame-modal-header-padding`                         | `frame.modal.header.padding`                         | `0 8px 0 12px`                                                            | Internal spacing for .frame-modal-header.                                                                                                                                                 | `.frame-dialog-header`                                                                                                          |
| `--frame-modal-header-min-height`                      | `frame.modal.header.min.height`                      | `34px`                                                                    | Minimum height for .frame-modal-header.                                                                                                                                                   | `.frame-dialog-header`                                                                                                          |
| `--frame-modal-header-border-radius`                   | `frame.modal.header.border.radius`                   | `var(       --frame-radius-large     )     var(--frame-radius-large) 0 0` | Corner radius for .frame-modal-header.                                                                                                                                                    | `.frame-dialog-header`                                                                                                          |
| `--frame-line`                                         | `frame.line`                                         | No declared default; supplied by context.                                 | Neutral divider color for content boundaries, tracks, and structural separators.                                                                                                          | `.frame-dialog-header`                                                                                                          |
| `--frame-radius-large`                                 | `frame.radius.large`                                 | No declared default; supplied by context.                                 | Large shared corner radius used by panel and menu containers.                                                                                                                             | `.frame-dialog-header`                                                                                                          |
| `--frame-surface`                                      | `frame.surface`                                      | No declared default; supplied by context.                                 | Neutral raised surface behind grouped content and control compositions.                                                                                                                   | `.frame-dialog-header`                                                                                                          |
| `--frame-modal-header-h2-margin`                       | `frame.modal.header.h2.margin`                       | `0`                                                                       | Outer spacing for .frame-modal-header h2.                                                                                                                                                 | `.frame-dialog-heading`                                                                                                         |
| `--frame-modal-header-h2-font-weight`                  | `frame.modal.header.h2.font.weight`                  | `500`                                                                     | Text weight for .frame-modal-header h2.                                                                                                                                                   | `.frame-dialog-heading`                                                                                                         |
| `--frame-modal-header-h2-min-width`                    | `frame.modal.header.h2.min.width`                    | `0`                                                                       | Minimum width for .frame-modal-header h2.                                                                                                                                                 | `.frame-dialog-heading`                                                                                                         |
| `--frame-modal-footer-gap`                             | `frame.modal.footer.gap`                             | `8px`                                                                     | Space between children for .frame-modal-footer.                                                                                                                                           | `.frame-dialog-footer`                                                                                                          |
| `--frame-modal-footer-padding`                         | `frame.modal.footer.padding`                         | `8px 12px`                                                                | Internal spacing for .frame-modal-footer.                                                                                                                                                 | `.frame-dialog-footer`                                                                                                          |
| `--frame-modal-header-min-height`                      | `frame.modal.header.min.height`                      | `34px`                                                                    | Minimum height for .frame-modal-footer.                                                                                                                                                   | `.frame-dialog-footer`                                                                                                          |
| `--frame-line`                                         | `frame.line`                                         | No declared default; supplied by context.                                 | Neutral divider color for content boundaries, tracks, and structural separators.                                                                                                          | `.frame-dialog-footer`                                                                                                          |
| `--frame-radius-large`                                 | `frame.radius.large`                                 | No declared default; supplied by context.                                 | Large shared corner radius used by panel and menu containers.                                                                                                                             | `.frame-dialog-footer`                                                                                                          |
| `--frame-surface`                                      | `frame.surface`                                      | No declared default; supplied by context.                                 | Neutral raised surface behind grouped content and control compositions.                                                                                                                   | `.frame-dialog-footer`                                                                                                          |
| `--frame-overlay-backdrop-filter`                      | `frame.overlay.backdrop.filter`                      | No declared default; supplied by context.                                 | Blur and saturation treatment behind shared translucent floating surfaces.                                                                                                                | `.frame-overlay-surface`                                                                                                        |
| `--frame-where-workbench-width`                        | `frame.where.workbench.width`                        | `0`                                                                       | Width for :where( .frame-root, .frame-menu, .palette-backdrop, .frame-modal )::-webkit-scrollbar, :where(.frame-root, .frame-menu, .palette-backdrop, .frame-modal) ::-webkit-scrollbar.  | `:where(.frame-scroll-scope)::-webkit-scrollbar, :where(.frame-scroll-scope) ::-webkit-scrollbar`                               |
| `--frame-where-workbench-height`                       | `frame.where.workbench.height`                       | `0`                                                                       | Height for :where( .frame-root, .frame-menu, .palette-backdrop, .frame-modal )::-webkit-scrollbar, :where(.frame-root, .frame-menu, .palette-backdrop, .frame-modal) ::-webkit-scrollbar. | `:where(.frame-scroll-scope)::-webkit-scrollbar, :where(.frame-scroll-scope) ::-webkit-scrollbar`                               |
| `--frame-modal-layer-font`                             | `frame.modal.layer.font`                             | `12px system-ui`                                                          | Value of font for .frame-modal-layer.                                                                                                                                                     | `.frame-modal-layer`                                                                                                            |
| `--frame-modal-layer-color`                            | `frame.modal.layer.color`                            | `#d0d2d4`                                                                 | Foreground for .frame-modal-layer.                                                                                                                                                        | `.frame-modal-layer`                                                                                                            |
| `--frame-modal-backdrop-background`                    | `frame.modal.backdrop.background`                    | `#0006`                                                                   | Background for .frame-modal-backdrop.                                                                                                                                                     | `.frame-modal-backdrop`                                                                                                         |
| `--frame-modal-outline`                                | `frame.modal.outline`                                | `none`                                                                    | Outline for .frame-modal.                                                                                                                                                                 | `.frame-modal`                                                                                                                  |
| `--frame-line`                                         | `frame.line`                                         | No declared default; supplied by context.                                 | Neutral divider color for content boundaries, tracks, and structural separators.                                                                                                          | `.frame-modal`                                                                                                                  |
| `--frame-panel-radius`                                 | `frame.panel.radius`                                 | No declared default; supplied by context.                                 | Shared corner radius of panel containers and larger floating surfaces.                                                                                                                    | `.frame-modal`                                                                                                                  |
| `--frame-overlay-background`                           | `frame.overlay.background`                           | No declared default; supplied by context.                                 | Shared translucent fill for floating surfaces over the application canvas.                                                                                                                | `.frame-modal`                                                                                                                  |
| `--frame-overlay-backdrop-filter`                      | `frame.overlay.backdrop.filter`                      | No declared default; supplied by context.                                 | Blur and saturation treatment behind shared translucent floating surfaces.                                                                                                                | `.frame-modal`                                                                                                                  |
| `--frame-overlay-shadow`                               | `frame.overlay.shadow`                               | No declared default; supplied by context.                                 | Elevation shadow separating floating overlays from underlying content.                                                                                                                    | `.frame-modal`                                                                                                                  |
| `--frame-modal-icon-width`                             | `frame.modal.icon.width`                             | `16px`                                                                    | Width for .modal-icon.                                                                                                                                                                    | `.modal-icon`                                                                                                                   |
| `--frame-modal-icon-height`                            | `frame.modal.icon.height`                            | `16px`                                                                    | Height for .modal-icon.                                                                                                                                                                   | `.modal-icon`                                                                                                                   |
| `--frame-modal-content-min-height`                     | `frame.modal.content.min.height`                     | `0`                                                                       | Minimum height for .frame-modal-content.                                                                                                                                                  | `.frame-modal-content`                                                                                                          |
| `--frame-modal-resize-n-height`                        | `frame.modal.resize.n.height`                        | `8px`                                                                     | Height for .modal-resize.n, .modal-resize.s.                                                                                                                                              | `.modal-resize.n, .modal-resize.s`                                                                                              |
| `--frame-modal-resize-e-width`                         | `frame.modal.resize.e.width`                         | `8px`                                                                     | Width for .modal-resize.e, .modal-resize.w.                                                                                                                                               | `.modal-resize.e, .modal-resize.w`                                                                                              |
| `--frame-modal-resize-ne-width`                        | `frame.modal.resize.ne.width`                        | `16px`                                                                    | Width for .modal-resize.ne, .modal-resize.nw, .modal-resize.se, .modal-resize.sw.                                                                                                         | `.modal-resize.ne, .modal-resize.nw, .modal-resize.se, .modal-resize.sw`                                                        |
| `--frame-modal-resize-ne-height`                       | `frame.modal.resize.ne.height`                       | `16px`                                                                    | Height for .modal-resize.ne, .modal-resize.nw, .modal-resize.se, .modal-resize.sw.                                                                                                        | `.modal-resize.ne, .modal-resize.nw, .modal-resize.se, .modal-resize.sw`                                                        |
| `--frame-modal-color`                                  | `frame.modal.color`                                  | `#d4d4d4`                                                                 | Foreground for .frame-modal.                                                                                                                                                              | `.frame-modal`                                                                                                                  |
| `--frame-modal-content-padding`                        | `frame.modal.content.padding`                        | `0`                                                                       | Internal spacing for .frame-modal-content.                                                                                                                                                | `.frame-modal-content`                                                                                                          |
| `--frame-modal-header-separator-width`                 | `frame.modal.header.separator.width`                 | `1px`                                                                     | Width for .frame-modal-header-separator.                                                                                                                                                  | `.frame-modal-header-separator`                                                                                                 |
| `--frame-modal-header-separator-margin`                | `frame.modal.header.separator.margin`                | `7px 2px`                                                                 | Outer spacing for .frame-modal-header-separator.                                                                                                                                          | `.frame-modal-header-separator`                                                                                                 |
| `--frame-line`                                         | `frame.line`                                         | No declared default; supplied by context.                                 | Neutral divider color for content boundaries, tracks, and structural separators.                                                                                                          | `.frame-modal-header-separator`                                                                                                 |

Expressions are preserved as written; their computed values depend on the active theme and component state.

<!-- /frame:generated -->
