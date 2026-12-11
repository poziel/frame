# Dialog

A themed dialog powered by Reka UI.

## Features

### Review project details

Open a focused dialog without replacing the current workspace. Closing returns focus to its trigger.

<!-- frame:example id="general-dialog.task-0" -->

```vue
<script setup lang="ts">
import { h, ref, shallowRef, onBeforeUnmount } from 'vue';
import { FrameDialog } from '@frame/core';

</script>
<template>
<FrameDialog :title="&quot;Project details&quot;" :description="&quot;Review the project before continuing.&quot;" :trigger-label="&quot;Review project&quot;">
  <template #default><span v-text="&quot;Project: Design system. Target: Desktop.&quot;" /></template>
</FrameDialog>
</template>
```

### Inspect a non-modal view

A non-modal dialog lets the surrounding application remain available while the user reviews supporting information.

<!-- frame:example id="general-dialog.task-1" -->

```vue
<script setup lang="ts">
import { h, ref, shallowRef, onBeforeUnmount } from 'vue';
import { FrameDialog } from '@frame/core';
const demoModal = false;
</script>
<template>
<FrameDialog :title="&quot;Reference details&quot;" :description="&quot;Supporting information for the current task.&quot;" :trigger-label="&quot;Open reference&quot;" :modal="demoModal">
  <template #default><span v-text="&quot;Reference notes supplied by the host.&quot;" /></template>
</FrameDialog>
</template>
```

## APIs

<!-- frame:generated api="general-dialog" -->

### FrameDialog

Source: `packages/core/src/components/overlays/FrameDialog.vue`

#### Properties

| Name            | Type                               | Default  | Description                                                                                                                                                                                                                           |
| --------------- | ---------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`         | `string`                           | Required | Visible heading and accessible title of the overlay.                                                                                                                                                                                  |
| `presentation`  | `"modal" \| "drawer" \| undefined` | 'modal'  | Displays the dialog at the center or attaches it to an edge. defaultValue: 'modal'                                                                                                                                                    |
| `drawerSide`    | `DrawerSide \| undefined`          | 'right'  | Physical edge for drawer presentation. defaultValue: 'right'                                                                                                                                                                          |
| `drawerSize`    | `number \| undefined`              | Omitted  | Preferred opening-axis size for a drawer in CSS pixels.                                                                                                                                                                               |
| `resizable`     | `boolean \| undefined`             | false    | Shows the drawer's resize handle. defaultValue: false                                                                                                                                                                                 |
| `hideTitle`     | `boolean \| undefined`             | false    | Visually hides the title while retaining its accessible dialog name.                                                                                                                                                                  |
| `footer`        | `boolean \| undefined`             | true     | Controls the default footer; false removes the footer and its actions slot.                                                                                                                                                           |
| `description`   | `string \| undefined`              | Omitted  | Supporting text associated with the overlay title.                                                                                                                                                                                    |
| `triggerLabel`  | `string \| undefined`              | Omitted  | Text for the built-in trigger when no trigger slot is supplied.                                                                                                                                                                       |
| `footerAlign`   | `"left" \| "right" \| undefined`   | 'right'  | Aligns footer actions to the left or right. defaultValue: 'right'                                                                                                                                                                     |
| `contentProps`  | `DialogContentProps \| undefined`  | Omitted  | Properties forwarded to the overlay content primitive, separate from root state.                                                                                                                                                      |
| `confirmLabel`  | `string \| undefined`              | Omitted  | Reserved confirmation label; the current close-only footer does not render it.                                                                                                                                                        |
| `open`          | `boolean \| undefined`             | false    | The controlled open state of the dialog. Can be binded as `v-model:open`.                                                                                                                                                             |
| `defaultOpen`   | `boolean \| undefined`             | false    | The open state of the dialog when it is initially rendered. Use when you do not need to control its open state.                                                                                                                       |
| `modal`         | `boolean \| undefined`             | false    | The modality of the dialog When set to `true`, <br> interaction with outside elements will be disabled and only dialog content will be visible to screen readers.                                                                     |
| `unmountOnHide` | `boolean \| undefined`             | false    | When set to `false`, the dialog content will not be unmounted when closed, but instead hidden with CSS. <br> Useful for SEO or when you want to improve performance by not remounting the component on every open. defaultValue: true |

#### Events

| Name                 | Parameters                                            | Return type | Description                                                                                                                                                                               |
| -------------------- | ----------------------------------------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `update:open`        | `value: boolean`                                      | `void`      | Event handler called when the open state of the dialog changes.                                                                                                                           |
| `escapeKeyDown`      | `event: KeyboardEvent`                                | `void`      | Event handler called when the escape key is down. Can be prevented.                                                                                                                       |
| `pointerDownOutside` | `event: PointerDownOutsideEvent`                      | `void`      | Event handler called when a `pointerdown` event happens outside of the `DismissableLayer`. Can be prevented.                                                                              |
| `focusOutside`       | `event: FocusOutsideEvent`                            | `void`      | Event handler called when the focus moves outside of the `DismissableLayer`. Can be prevented.                                                                                            |
| `interactOutside`    | `event: PointerDownOutsideEvent \| FocusOutsideEvent` | `void`      | Event handler called when an interaction happens outside the `DismissableLayer`. Specifically, when a `pointerdown` event happens outside or focus moves outside of it. Can be prevented. |
| `openAutoFocus`      | `event: Event`                                        | `void`      | Event handler called when auto-focusing on open. Can be prevented.                                                                                                                        |
| `closeAutoFocus`     | `event: Event`                                        | `void`      | Event handler called when auto-focusing on close. Can be prevented.                                                                                                                       |
| `confirm`            | `None`                                                | `void`      | Reserved confirmation event; the built-in close-only footer does not emit it.                                                                                                             |

#### Slots

| Name             | Parameters | Return type  | Description                                                               |
| ---------------- | ---------- | ------------ | ------------------------------------------------------------------------- |
| `trigger`        | `None`     | `VNodeChild` | Element that opens this overlay; defaults to the built-in trigger button. |
| `default`        | `None`     | `VNodeChild` | Body content below the title and optional description.                    |
| `header-actions` | `None`     | `VNodeChild` | Additional controls at the trailing end of the dialog header.             |
| `actions`        | `None`     | `VNodeChild` | Replaces the built-in footer actions.                                     |

#### Exposed API

No declared entries.

<!-- /frame:generated -->

## Styling

Use the shared theme variables in application content. Component-specific declarations and their defaults are listed below.

<!-- frame:generated styles="general-dialog" -->

| CSS variable                          | Theme path                          | Default expression                                                                 | Purpose                                                                                    | Context                                                  |
| ------------------------------------- | ----------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| `--frame-danger`                      | `frame.danger`                      | No declared default; supplied by context.                                          | Fill for a destructive confirmation.                                                       | `.frame-alert-confirm-danger.frame-general-button`       |
| `--frame-danger`                      | `frame.danger`                      | `#f48771`                                                                          | Error and destructive-action color used for validation messages and invalid field borders. | `.frame-alert-confirm-danger.frame-general-button:hover` |
| `--frame-control-text`                | `frame.control.text`                | `var(--frame-foreground)`                                                          | Foreground for .frame-general-button.                                                      | `.frame-general-button`                                  |
| `--frame-control-background`          | `frame.control.background`          | `var(--frame-background)`                                                          | Background for .frame-general-button.                                                      | `.frame-general-button`                                  |
| `--frame-control-border`              | `frame.control.border`              | `var(--frame-border)`                                                              | Border for .frame-general-button.                                                          | `.frame-general-button`                                  |
| `--frame-radius`                      | `frame.radius`                      | `var(--frame-radius-medium)`                                                       | Corner radius for .frame-general-button.                                                   | `.frame-general-button`                                  |
| `--frame-foreground`                  | `frame.foreground`                  | No declared default; supplied by context.                                          | foreground used by color in .frame-general-button.                                         | `.frame-general-button`                                  |
| `--frame-background`                  | `frame.background`                  | No declared default; supplied by context.                                          | background used by background in .frame-general-button.                                    | `.frame-general-button`                                  |
| `--frame-border`                      | `frame.border`                      | No declared default; supplied by context.                                          | border used by border in .frame-general-button.                                            | `.frame-general-button`                                  |
| `--frame-radius-medium`               | `frame.radius.medium`               | No declared default; supplied by context.                                          | Medium shared corner radius used by ordinary controls.                                     | `.frame-general-button`                                  |
| `--frame-focus-border`                | `frame.focus.border`                | `var(--frame-accent)`                                                              | Outline for .frame-general-button:focus-visible.                                           | `.frame-general-button:focus-visible`                    |
| `--frame-accent`                      | `frame.accent`                      | No declared default; supplied by context.                                          | Shared interaction color for keyboard focus, active actions, and accent-filled controls.   | `.frame-general-button:focus-visible`                    |
| `--frame-dialog-backdrop`             | `frame.dialog.backdrop`             | `#0006`                                                                            | Background for .frame-general-backdrop.                                                    | `.frame-general-backdrop`                                |
| `--frame-general-background`          | `frame.general.background`          | `var(     --frame-overlay-background   )`                                          | Background for .frame-general-surface.                                                     | `.frame-general-surface`                                 |
| `--frame-foreground`                  | `frame.foreground`                  | `#eee`                                                                             | Foreground for .frame-general-surface.                                                     | `.frame-general-surface`                                 |
| `--frame-control-text`                | `frame.control.text`                | `var(     --frame-foreground,     #eee   )`                                        | Foreground for .frame-general-surface.                                                     | `.frame-general-surface`                                 |
| `--frame-general-foreground`          | `frame.general.foreground`          | `var(     --frame-control-text,     var(     --frame-foreground,     #eee   )   )` | Foreground for .frame-general-surface.                                                     | `.frame-general-surface`                                 |
| `--frame-border`                      | `frame.border`                      | `#555`                                                                             | Border for .frame-general-surface.                                                         | `.frame-general-surface`                                 |
| `--frame-control-border`              | `frame.control.border`              | `var(     --frame-border,     #555   )`                                            | Border for .frame-general-surface.                                                         | `.frame-general-surface`                                 |
| `--frame-general-border`              | `frame.general.border`              | `var(     --frame-control-border,     var(     --frame-border,     #555   )   )`   | Border for .frame-general-surface.                                                         | `.frame-general-surface`                                 |
| `--frame-radius`                      | `frame.radius`                      | `var(--frame-radius-medium)`                                                       | Corner radius for .frame-general-surface.                                                  | `.frame-general-surface`                                 |
| `--frame-general-radius`              | `frame.general.radius`              | `var(     --frame-radius,     var(--frame-radius-medium)   )`                      | Corner radius for .frame-general-surface.                                                  | `.frame-general-surface`                                 |
| `--frame-general-shadow`              | `frame.general.shadow`              | `0 8px 24px #0004`                                                                 | Elevation shadow for .frame-general-surface.                                               | `.frame-general-surface`                                 |
| `--frame-overlay-background`          | `frame.overlay.background`          | No declared default; supplied by context.                                          | Shared translucent fill for floating surfaces over the application canvas.                 | `.frame-general-surface`                                 |
| `--frame-radius-medium`               | `frame.radius.medium`               | No declared default; supplied by context.                                          | Medium shared corner radius used by ordinary controls.                                     | `.frame-general-surface`                                 |
| `--frame-modal-header-gap`            | `frame.modal.header.gap`            | `8px`                                                                              | Space between children for .frame-modal-header.                                            | `.frame-dialog-header`                                   |
| `--frame-modal-header-padding`        | `frame.modal.header.padding`        | `0 8px 0 12px`                                                                     | Internal spacing for .frame-modal-header.                                                  | `.frame-dialog-header`                                   |
| `--frame-modal-header-min-height`     | `frame.modal.header.min.height`     | `34px`                                                                             | Minimum height for .frame-modal-header.                                                    | `.frame-dialog-header`                                   |
| `--frame-modal-header-border-radius`  | `frame.modal.header.border.radius`  | `var(       --frame-radius-large     )     var(--frame-radius-large) 0 0`          | Corner radius for .frame-modal-header.                                                     | `.frame-dialog-header`                                   |
| `--frame-line`                        | `frame.line`                        | No declared default; supplied by context.                                          | Neutral divider color for content boundaries, tracks, and structural separators.           | `.frame-dialog-header`                                   |
| `--frame-radius-large`                | `frame.radius.large`                | No declared default; supplied by context.                                          | Large shared corner radius used by panel and menu containers.                              | `.frame-dialog-header`                                   |
| `--frame-surface`                     | `frame.surface`                     | No declared default; supplied by context.                                          | Neutral raised surface behind grouped content and control compositions.                    | `.frame-dialog-header`                                   |
| `--frame-modal-header-h2-margin`      | `frame.modal.header.h2.margin`      | `0`                                                                                | Outer spacing for .frame-modal-header h2.                                                  | `.frame-dialog-heading`                                  |
| `--frame-modal-header-h2-font-weight` | `frame.modal.header.h2.font.weight` | `500`                                                                              | Text weight for .frame-modal-header h2.                                                    | `.frame-dialog-heading`                                  |
| `--frame-modal-header-h2-min-width`   | `frame.modal.header.h2.min.width`   | `0`                                                                                | Minimum width for .frame-modal-header h2.                                                  | `.frame-dialog-heading`                                  |
| `--frame-modal-footer-gap`            | `frame.modal.footer.gap`            | `8px`                                                                              | Space between children for .frame-modal-footer.                                            | `.frame-dialog-footer`                                   |
| `--frame-modal-footer-padding`        | `frame.modal.footer.padding`        | `8px 12px`                                                                         | Internal spacing for .frame-modal-footer.                                                  | `.frame-dialog-footer`                                   |
| `--frame-modal-header-min-height`     | `frame.modal.header.min.height`     | `34px`                                                                             | Minimum height for .frame-modal-footer.                                                    | `.frame-dialog-footer`                                   |
| `--frame-line`                        | `frame.line`                        | No declared default; supplied by context.                                          | Neutral divider color for content boundaries, tracks, and structural separators.           | `.frame-dialog-footer`                                   |
| `--frame-radius-large`                | `frame.radius.large`                | No declared default; supplied by context.                                          | Large shared corner radius used by panel and menu containers.                              | `.frame-dialog-footer`                                   |
| `--frame-surface`                     | `frame.surface`                     | No declared default; supplied by context.                                          | Neutral raised surface behind grouped content and control compositions.                    | `.frame-dialog-footer`                                   |
| `--frame-description-foreground`      | `frame.description.foreground`      | `var(--frame-foreground)`                                                          | Foreground for .frame-general-description.                                                 | `.frame-general-description`                             |
| `--frame-foreground`                  | `frame.foreground`                  | No declared default; supplied by context.                                          | foreground used by color in .frame-general-description.                                    | `.frame-general-description`                             |
| `--frame-overlay-backdrop-filter`     | `frame.overlay.backdrop.filter`     | No declared default; supplied by context.                                          | Blur and saturation treatment behind shared translucent floating surfaces.                 | `.frame-overlay-surface`                                 |

Expressions are preserved as written; their computed values depend on the active theme and component state.

<!-- /frame:generated -->
