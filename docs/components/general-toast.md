# Toast

A themed toast powered by Reka UI.

## Features

### Acknowledge a completed save

Activate the example to announce a result. The toast has its own lifecycle; it does not replace Frame’s notification service.

<!-- frame:example id="general-toast.task-0" -->

```vue
<script setup lang="ts">
import { h, ref, shallowRef, onBeforeUnmount } from 'vue';
import { FrameToast, FrameButton } from '@frame/core';
const demoDuration = 8000;
const demoDefaultOpen = false;
const toastOpen = ref(false);
</script>
<template>
<FrameButton @click="toastOpen = true">Show notification</FrameButton>
<FrameToast :title="&quot;Project saved&quot;" :description="&quot;Your changes were saved successfully.&quot;" :duration="demoDuration" v-model:open="toastOpen" />
</template>
```

### Offer a follow-up action

An action can undo a recent host operation. Its accessible alternative explains how to reach the same functionality later.

<!-- frame:example id="general-toast.task-1" -->

```vue
<script setup lang="ts">
import { h, ref, shallowRef, onBeforeUnmount } from 'vue';
import { FrameToast, FrameButton } from '@frame/core';
const demoDuration = 8000;
const demoDefaultOpen = false;
const toastOpen = ref(false);
</script>
<template>
<FrameButton @click="toastOpen = true">Show notification</FrameButton>
<FrameToast :title="&quot;Draft archived&quot;" :description="&quot;The draft moved to the archive.&quot;" :duration="demoDuration" :action-label="&quot;Undo&quot;" :action-alt-text="&quot;Restore the draft from the archive.&quot;" v-model:open="toastOpen" />
</template>
```

## APIs

<!-- frame:generated api="general-toast" -->

### FrameToast

Source: `packages/core/src/components/feedback/FrameToast.vue`

#### Properties

| Name            | Type                                        | Default  | Description                                                                                                                                                                                            |
| --------------- | ------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `title`         | `string`                                    | Required | Heading announced with the toast.                                                                                                                                                                      |
| `description`   | `string \| undefined`                       | Omitted  | Additional message displayed below the heading.                                                                                                                                                        |
| `actionLabel`   | `string \| undefined`                       | Omitted  | Visible action text; an action also requires actionAltText.                                                                                                                                            |
| `actionAltText` | `string \| undefined`                       | Omitted  | Accessible alternative describing the action outside the toast context.                                                                                                                                |
| `viewportLabel` | `string \| undefined`                       | Omitted  | Accessible viewport label, with the provider hotkey placeholder supported.                                                                                                                             |
| `defaultOpen`   | `boolean \| undefined`                      | false    | The open state of the dialog when it is initially rendered. Use when you do not need to control its open state.                                                                                        |
| `forceMount`    | `boolean \| undefined`                      | false    | Used to force mounting when more control is needed. Useful when controlling animation with Vue animation libraries.                                                                                    |
| `type`          | `"foreground" \| "background" \| undefined` | Omitted  | Control the sensitivity of the toast for accessibility purposes. For toasts that are the result of a user action, choose `foreground`. Toasts generated from background tasks should use `background`. |
| `open`          | `boolean \| undefined`                      | false    | The controlled open state of the dialog. Can be bind as `v-model:open`.                                                                                                                                |
| `duration`      | `number \| undefined`                       | Omitted  | Time in milliseconds that toast should remain visible for. Overrides value given to `ToastProvider`.                                                                                                   |
| `toast`         | `ToastObject<any> \| undefined`             | Omitted  | A toast from `useToastManager()`. Its `open`, `duration`, `type` and `status` drive the toast, and `ToastTitle`, `ToastDescription` and `ToastAction` render its content.                              |
| `asChild`       | `boolean \| undefined`                      | false    | Change the default rendered element for the one passed as a child, merging their props and behavior. Read our [Composition](https://www.reka-ui.com/docs/guides/composition) guide for more details.   |
| `as`            | `Component \| AsTag \| undefined`           | "div"    | The element or component this component should render as. Can be overwritten by `asChild`. defaultValue: "div"                                                                                         |

#### Events

| Name            | Parameters             | Return type | Description                                                                                                                                                                  |
| --------------- | ---------------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `update:open`   | `value: boolean`       | `void`      | Event handler called when the open state changes                                                                                                                             |
| `escapeKeyDown` | `event: KeyboardEvent` | `void`      | Event handler called when the escape key is down. It can be prevented by calling `event.preventDefault`.                                                                     |
| `action`        | `None`                 | `void`      | The application action was activated.                                                                                                                                        |
| `pause`         | `None`                 | `void`      | Event handler called when the dismiss timer is paused. This occurs when the pointer is moved over the viewport, the viewport is focused or when the window is blurred.       |
| `resume`        | `None`                 | `void`      | Event handler called when the dismiss timer is resumed. This occurs when the pointer is moved away from the viewport, the viewport is blurred or when the window is focused. |
| `swipeStart`    | `event: SwipeEvent`    | `void`      | Event handler called when starting a swipe interaction. It can be prevented by calling `event.preventDefault`.                                                               |
| `swipeMove`     | `event: SwipeEvent`    | `void`      | Event handler called during a swipe interaction. It can be prevented by calling `event.preventDefault`.                                                                      |
| `swipeCancel`   | `event: SwipeEvent`    | `void`      | Event handler called when swipe interaction is cancelled. It can be prevented by calling `event.preventDefault`.                                                             |
| `swipeEnd`      | `event: SwipeEvent`    | `void`      | Event handler called at the end of a swipe interaction. It can be prevented by calling `event.preventDefault`.                                                               |

#### Slots

| Name      | Parameters | Return type  | Description                                                           |
| --------- | ---------- | ------------ | --------------------------------------------------------------------- |
| `default` | `None`     | `VNodeChild` | Additional toast content after the description and before the action. |

#### Exposed API

No declared entries.

<!-- /frame:generated -->

## Styling

Use the shared theme variables in application content. Component-specific declarations and their defaults are listed below.

<!-- frame:generated styles="general-toast" -->

| CSS variable                      | Theme path                      | Default expression                                                                 | Purpose                                                                                    | Context                                                  |
| --------------------------------- | ------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| `--frame-danger`                  | `frame.danger`                  | No declared default; supplied by context.                                          | Fill for a destructive confirmation.                                                       | `.frame-alert-confirm-danger.frame-general-button`       |
| `--frame-danger`                  | `frame.danger`                  | `#f48771`                                                                          | Error and destructive-action color used for validation messages and invalid field borders. | `.frame-alert-confirm-danger.frame-general-button:hover` |
| `--frame-control-text`            | `frame.control.text`            | `var(--frame-foreground)`                                                          | Foreground for .frame-general-button.                                                      | `.frame-general-button`                                  |
| `--frame-control-background`      | `frame.control.background`      | `var(--frame-background)`                                                          | Background for .frame-general-button.                                                      | `.frame-general-button`                                  |
| `--frame-control-border`          | `frame.control.border`          | `var(--frame-border)`                                                              | Border for .frame-general-button.                                                          | `.frame-general-button`                                  |
| `--frame-radius`                  | `frame.radius`                  | `var(--frame-radius-medium)`                                                       | Corner radius for .frame-general-button.                                                   | `.frame-general-button`                                  |
| `--frame-foreground`              | `frame.foreground`              | No declared default; supplied by context.                                          | foreground used by color in .frame-general-button.                                         | `.frame-general-button`                                  |
| `--frame-background`              | `frame.background`              | No declared default; supplied by context.                                          | background used by background in .frame-general-button.                                    | `.frame-general-button`                                  |
| `--frame-border`                  | `frame.border`                  | No declared default; supplied by context.                                          | border used by border in .frame-general-button.                                            | `.frame-general-button`                                  |
| `--frame-radius-medium`           | `frame.radius.medium`           | No declared default; supplied by context.                                          | Medium shared corner radius used by ordinary controls.                                     | `.frame-general-button`                                  |
| `--frame-focus-border`            | `frame.focus.border`            | `var(--frame-accent)`                                                              | Outline for .frame-general-button:focus-visible.                                           | `.frame-general-button:focus-visible`                    |
| `--frame-accent`                  | `frame.accent`                  | No declared default; supplied by context.                                          | Shared interaction color for keyboard focus, active actions, and accent-filled controls.   | `.frame-general-button:focus-visible`                    |
| `--frame-general-background`      | `frame.general.background`      | `var(     --frame-overlay-background   )`                                          | Background for .frame-general-surface.                                                     | `.frame-general-surface`                                 |
| `--frame-foreground`              | `frame.foreground`              | `#eee`                                                                             | Foreground for .frame-general-surface.                                                     | `.frame-general-surface`                                 |
| `--frame-control-text`            | `frame.control.text`            | `var(     --frame-foreground,     #eee   )`                                        | Foreground for .frame-general-surface.                                                     | `.frame-general-surface`                                 |
| `--frame-general-foreground`      | `frame.general.foreground`      | `var(     --frame-control-text,     var(     --frame-foreground,     #eee   )   )` | Foreground for .frame-general-surface.                                                     | `.frame-general-surface`                                 |
| `--frame-border`                  | `frame.border`                  | `#555`                                                                             | Border for .frame-general-surface.                                                         | `.frame-general-surface`                                 |
| `--frame-control-border`          | `frame.control.border`          | `var(     --frame-border,     #555   )`                                            | Border for .frame-general-surface.                                                         | `.frame-general-surface`                                 |
| `--frame-general-border`          | `frame.general.border`          | `var(     --frame-control-border,     var(     --frame-border,     #555   )   )`   | Border for .frame-general-surface.                                                         | `.frame-general-surface`                                 |
| `--frame-radius`                  | `frame.radius`                  | `var(--frame-radius-medium)`                                                       | Corner radius for .frame-general-surface.                                                  | `.frame-general-surface`                                 |
| `--frame-general-radius`          | `frame.general.radius`          | `var(     --frame-radius,     var(--frame-radius-medium)   )`                      | Corner radius for .frame-general-surface.                                                  | `.frame-general-surface`                                 |
| `--frame-general-shadow`          | `frame.general.shadow`          | `0 8px 24px #0004`                                                                 | Elevation shadow for .frame-general-surface.                                               | `.frame-general-surface`                                 |
| `--frame-overlay-background`      | `frame.overlay.background`      | No declared default; supplied by context.                                          | Shared translucent fill for floating surfaces over the application canvas.                 | `.frame-general-surface`                                 |
| `--frame-radius-medium`           | `frame.radius.medium`           | No declared default; supplied by context.                                          | Medium shared corner radius used by ordinary controls.                                     | `.frame-general-surface`                                 |
| `--frame-description-foreground`  | `frame.description.foreground`  | `var(--frame-foreground)`                                                          | Foreground for .frame-general-description.                                                 | `.frame-general-description`                             |
| `--frame-foreground`              | `frame.foreground`              | No declared default; supplied by context.                                          | foreground used by color in .frame-general-description.                                    | `.frame-general-description`                             |
| `--frame-overlay-backdrop-filter` | `frame.overlay.backdrop.filter` | No declared default; supplied by context.                                          | Blur and saturation treatment behind shared translucent floating surfaces.                 | `.frame-overlay-surface`                                 |

Expressions are preserved as written; their computed values depend on the active theme and component state.

<!-- /frame:generated -->
