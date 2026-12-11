# Tooltips

Use `data-tooltip` for literal content inside `FrameRoot` and `v-tooltip` for a Vue expression or advanced options. Use `Tooltip` when you need a Vue slot for the trigger or content. Each uses Frame's themed overlay surfaces and adjusts placement when space is limited.

## Features

### Data tooltips

Add `data-tooltip` to a native HTML element inside `FrameRoot` or one of its overlays. It accepts plain text, HTML, and Markdown. Frame detects the format and sanitizes rich content to allow noninteractive formatting.

<!-- frame:example id="tooltips.data" -->

```html
<span data-tooltip="The archive was first published in 2024" data-tooltip-trigger="hover">
  Hover the span
</span>
<button
  type="button"
  data-tooltip="Save the **current** draft"
  data-tooltip-placement="bottom"
  data-tooltip-trigger="both"
>
  Hover or focus the button
</button>
<input
  data-tooltip="<strong>Enter your username</strong>"
  data-tooltip-placement="left"
  data-tooltip-trigger="focus"
  placeholder="Focus the input"
  aria-label="Username"
>
```

`data-tooltip-placement` accepts `top`, `bottom`, `left`, or `right` and defaults to `top`. `data-tooltip-trigger` accepts `hover`, `focus`, or `both`. By default a tooltip opens after 400 ms of hover or immediately on keyboard focus. An explicit `focus` or `both` also accepts focus from a click or a script. Use a focusable element whenever the tooltip should be available through keyboard navigation.

### Directive

Register the directive before mounting your Vue application. It works on native HTML elements and Vue components with a single HTML root. For Frame controls that render through slots or fragments, use their built-in `tooltip` prop.

```ts
import { TooltipPlugin } from '@frame/core';

app.use(TooltipPlugin);
```

For local registration in `<script setup>`, import `vTooltip` instead. The directive uses the existing element as its anchor without adding a trigger wrapper. When the tooltip is open, it adds its ID to the element's existing `aria-describedby` values. Escape dismisses the tooltip.

```vue
<template>
  <button v-tooltip="'Save the draft'">Save</button>
  <input v-tooltip.focus.left="'<strong>Enter your username</strong>'" aria-label="Username">
  <button v-tooltip.both.bottom="'Save the **current** draft'">Save draft</button>
  <button v-tooltip.right="{text: 'Open settings', shortcut: 'Ctrl+,', showDelay: 150, hideDelay: 100}">
    Settings
  </button>
</template>
```

Placement defaults to top. Choose `.top`, `.bottom`, `.left`, or `.right`. The trigger defaults to hover. Use `.hover` (or `.over`), `.focus`, or `.both`. Combine one placement and one trigger in either order. Modifiers take precedence over the corresponding `placement` and `trigger` options. With `.both`, either hover or focus keeps the tooltip open. Choose a focusable element for keyboard-triggered tooltips.

The directive accepts text or an inline `TooltipDirectiveOptions` object. The object includes the exported `TooltipProps` interface, `trigger`, `showDelay`, and `hideDelay`. Hover uses `delayDuration` (400 ms by default), focus opens immediately, and leaving closes immediately unless you set the corresponding delay. Set `ignoreNonKeyboardFocus` to restrict focus activation to keyboard focus. Pass `false`, `null`, or `undefined` to disable a binding.

Text is interpreted automatically. HTML and Markdown are sanitized to allow noninteractive formatting. Set `format` to `'text'` to show markup literally, or to `'html'` or `'markdown'` to choose the interpretation explicitly.

### Basic usage

The `Tooltip` component opens after a hover delay or on keyboard focus. It carries the trigger's accessible description and closes on dismissal. Import `TooltipProps` to type a wrapper component or a props object.

<!-- frame:example id="tooltips.basic" -->

```vue
<script setup lang="ts">
import {Tooltip} from '@frame/core';
</script>

<template>
  <Tooltip text="Save the current draft" shortcut="Ctrl+S" as-child>
    <button type="button">Save</button>
  </Tooltip>
</template>
```

### Disabled state

Set `disabled` to suppress the tooltip while keeping the trigger available.

<!-- frame:example id="tooltips.configured" -->

```vue
<script setup lang="ts">
import {Tooltip} from '@frame/core';
</script>

<template>
  <Tooltip text="Save the current draft" as-child disabled>
    <button type="button">Save</button>
  </Tooltip>
</template>
```

## APIs

<!-- frame:generated api="tooltips" -->

### Tooltip

Source: `packages/core/src/components/overlays/Tooltip.vue`

#### Properties

| Name                      | Type                                                  | Default | Description                                                                                                                                |
| ------------------------- | ----------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `delayDuration`           | `number \| undefined`                                 | 400     | Hover delay before opening the tooltip. defaultValue: 400                                                                                  |
| `ignoreNonKeyboardFocus`  | `boolean \| undefined`                                | true    | Ignores focus that did not originate from keyboard navigation. defaultValue: true                                                          |
| `text`                    | `string \| undefined`                                 | ""      | Tooltip content used when no content slot is supplied.                                                                                     |
| `format`                  | `TooltipFormat \| undefined`                          | "auto"  | Interpretation of text. Rich content is sanitized. defaultValue: "auto"                                                                    |
| `asChild`                 | `boolean \| undefined`                                | false   | Uses the supplied trigger element without adding the normal trigger wrapper.                                                               |
| `shortcut`                | `string \| undefined`                                 | Omitted | Keyboard shortcut hint displayed beside tooltip content.                                                                                   |
| `placement`               | `"left" \| "top" \| "bottom" \| "right" \| undefined` | "top"   | Preferred physical side, subject to available space. defaultValue: "top"                                                                   |
| `reference`               | `HTMLElement \| undefined`                            | Omitted | Positions a controlled tooltip against an existing element without wrapping it.                                                            |
| `defaultOpen`             | `boolean \| undefined`                                | false   | The open state of the tooltip when it is initially rendered. Use when you do not need to control its open state.                           |
| `open`                    | `boolean \| undefined`                                | Omitted | The controlled open state of the tooltip.                                                                                                  |
| `disableHoverableContent` | `boolean \| undefined`                                | false   | Prevents Tooltip.Content from remaining open when hovering. Disabling this has accessibility consequences. Inherits from Tooltip.Provider. |
| `disableClosingTrigger`   | `boolean \| undefined`                                | false   | When `true`, clicking on trigger will not close the content. defaultValue: false                                                           |
| `disabled`                | `boolean \| undefined`                                | false   | When `true`, disable tooltip defaultValue: false                                                                                           |

#### Events

| Name          | Parameters       | Return type | Description                                                      |
| ------------- | ---------------- | ----------- | ---------------------------------------------------------------- |
| `update:open` | `value: boolean` | `void`      | Event handler called when the open state of the tooltip changes. |

#### Slots

| Name      | Parameters                              | Return type  | Description                                                                 |
| --------- | --------------------------------------- | ------------ | --------------------------------------------------------------------------- |
| `default` | `{ describedby: string \| undefined; }` | `VNodeChild` | Trigger content; bind describedby to connect it to visible tooltip content. |
| `content` | `None`                                  | `VNodeChild` | Replaces the text portion of the tooltip.                                   |

#### Exposed API

No declared entries.

<!-- /frame:generated -->

## Styling

Use the shared theme variables in application content. Component-specific declarations and their defaults are listed below.

<!-- frame:generated styles="tooltips" -->

| CSS variable                            | Theme path                            | Default expression                                                            | Purpose                                                                                                                                  | Context                                                                       |
| --------------------------------------- | ------------------------------------- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `--frame-tooltip-trigger-min-width`     | `frame.tooltip.trigger.min.width`     | `0`                                                                           | Minimum width for .tooltip-trigger.                                                                                                      | `.tooltip-trigger`                                                            |
| `--frame-tooltip-gap`                   | `frame.tooltip.gap`                   | `12px`                                                                        | Space between children for .frame-tooltip.                                                                                               | `.frame-tooltip`                                                              |
| `--frame-tooltip-max-width`             | `frame.tooltip.max.width`             | `calc(100vw - 12px)`                                                          | Maximum width for .frame-tooltip.                                                                                                        | `.frame-tooltip`                                                              |
| `--frame-tooltip-padding`               | `frame.tooltip.padding`               | `5px 8px`                                                                     | Internal spacing for .frame-tooltip.                                                                                                     | `.frame-tooltip`                                                              |
| `--frame-tooltip-border`                | `frame.tooltip.border`                | `1px solid var(--frame-line)`                                                 | Border for .frame-tooltip.                                                                                                               | `.frame-tooltip`                                                              |
| `--frame-tooltip-border-radius`         | `frame.tooltip.border.radius`         | `var(     --frame-control-radius   )`                                         | Corner radius for .frame-tooltip.                                                                                                        | `.frame-tooltip`                                                              |
| `--frame-tooltip-background`            | `frame.tooltip.background`            | `var(     --frame-overlay-background   )`                                     | Background for .frame-tooltip.                                                                                                           | `.frame-tooltip`                                                              |
| `--frame-tooltip-color`                 | `frame.tooltip.color`                 | `var(--frame-control-text)`                                                   | Foreground for .frame-tooltip.                                                                                                           | `.frame-tooltip`                                                              |
| `--frame-tooltip-box-shadow`            | `frame.tooltip.box.shadow`            | `0 3px 12px #0005`                                                            | Elevation shadow for .frame-tooltip.                                                                                                     | `.frame-tooltip`                                                              |
| `--frame-tooltip-font-size`             | `frame.tooltip.font.size`             | `11px`                                                                        | Text size for .frame-tooltip.                                                                                                            | `.frame-tooltip`                                                              |
| `--frame-tooltip-line-height`           | `frame.tooltip.line.height`           | `18px`                                                                        | Text line height for .frame-tooltip.                                                                                                     | `.frame-tooltip`                                                              |
| `--frame-line`                          | `frame.line`                          | No declared default; supplied by context.                                     | Neutral divider color for content boundaries, tracks, and structural separators.                                                         | `.frame-tooltip`                                                              |
| `--frame-control-radius`                | `frame.control.radius`                | No declared default; supplied by context.                                     | Shared corner radius of buttons and ordinary controls; text-entry surfaces may use the input radius instead.                             | `.frame-tooltip`                                                              |
| `--frame-overlay-background`            | `frame.overlay.background`            | No declared default; supplied by context.                                     | Shared translucent fill for floating surfaces over the application canvas.                                                               | `.frame-tooltip`                                                              |
| `--frame-control-text`                  | `frame.control.text`                  | No declared default; supplied by context.                                     | Foreground for text and icons on resting control surfaces.                                                                               | `.frame-tooltip`                                                              |
| `--frame-tooltip-kbd-font-size`         | `frame.tooltip.kbd.font.size`         | `10px`                                                                        | Text size for .frame-tooltip kbd.                                                                                                        | `.frame-tooltip kbd`                                                          |
| `--frame-tooltip-kbd-color`             | `frame.tooltip.kbd.color`             | `#a2adb2`                                                                     | Foreground for .frame-tooltip kbd.                                                                                                       | `.frame-tooltip kbd`                                                          |
| `--frame-tooltip-kbd-border`            | `frame.tooltip.kbd.border`            | `0`                                                                           | Border for .frame-tooltip kbd.                                                                                                           | `.frame-tooltip kbd`                                                          |
| `--frame-tooltip-kbd-background`        | `frame.tooltip.kbd.background`        | `none`                                                                        | Background for .frame-tooltip kbd.                                                                                                       | `.frame-tooltip kbd`                                                          |
| `--frame-tooltip-kbd-padding`           | `frame.tooltip.kbd.padding`           | `0`                                                                           | Internal spacing for .frame-tooltip kbd.                                                                                                 | `.frame-tooltip kbd`                                                          |
| `--frame-font-body`                     | `frame.font.body`                     | No declared default; supplied by context.                                     | Primary font family inherited by shell content and ordinary controls.                                                                    | `:where(.frame-shell-text)`                                                   |
| `--frame-font-size-body`                | `frame.font.size.body`                | No declared default; supplied by context.                                     | Base text size inherited by shell content and ordinary controls.                                                                         | `:where(.frame-shell-text)`                                                   |
| `--frame-text`                          | `frame.text`                          | No declared default; supplied by context.                                     | Primary foreground for readable text and icons across shell and application content.                                                     | `:where(.frame-shell-text)`                                                   |
| `--frame-accent`                        | `frame.accent`                        | No declared default; supplied by context.                                     | Text selection follows the current instance and portal accent.                                                                           | `:where(.frame-shell-text)::selection, :where(.frame-shell-text) ::selection` |
| `--frame-accent-foreground`             | `frame.accent.foreground`             | No declared default; supplied by context.                                     | Contrasting text on the active theme's accent.                                                                                           | `:where(.frame-shell-text)::selection, :where(.frame-shell-text) ::selection` |
| `--frame-where-workbench-font-size`     | `frame.where.workbench.font.size`     | `10px`                                                                        | Text size for :where(.frame-root, .frame-menu, .palette-backdrop, .frame-tooltip) kbd.                                                   | `:where(.frame-box-scope) kbd`                                                |
| `--frame-where-workbench-line-height`   | `frame.where.workbench.line.height`   | `15px`                                                                        | Text line height for :where(.frame-root, .frame-menu, .palette-backdrop, .frame-tooltip) kbd.                                            | `:where(.frame-box-scope) kbd`                                                |
| `--frame-where-workbench-color-2`       | `frame.where.workbench.color.2`       | `#b8bdc0`                                                                     | Foreground for :where(.frame-root, .frame-menu, .palette-backdrop, .frame-tooltip) kbd.                                                  | `:where(.frame-box-scope) kbd`                                                |
| `--frame-shortcut-border-color`         | `frame.shortcut.border.color`         | `#35393b`                                                                     | Border for :where(.frame-root, .frame-menu, .palette-backdrop, .frame-tooltip) kbd. Used when --frame-where-workbench-border-2 is unset. | `:where(.frame-box-scope) kbd`                                                |
| `--frame-where-workbench-border-2`      | `frame.where.workbench.border.2`      | `1px solid     var(       --frame-shortcut-border-color,       #35393b     )` | Border for :where(.frame-root, .frame-menu, .palette-backdrop, .frame-tooltip) kbd.                                                      | `:where(.frame-box-scope) kbd`                                                |
| `--frame-where-workbench-border-radius` | `frame.where.workbench.border.radius` | `var(     --frame-radius-medium   )`                                          | Corner radius for :where(.frame-root, .frame-menu, .palette-backdrop, .frame-tooltip) kbd.                                               | `:where(.frame-box-scope) kbd`                                                |
| `--frame-where-workbench-background-2`  | `frame.where.workbench.background.2`  | `#242729`                                                                     | Background for :where(.frame-root, .frame-menu, .palette-backdrop, .frame-tooltip) kbd.                                                  | `:where(.frame-box-scope) kbd`                                                |
| `--frame-where-workbench-padding`       | `frame.where.workbench.padding`       | `0 4px`                                                                       | Internal spacing for :where(.frame-root, .frame-menu, .palette-backdrop, .frame-tooltip) kbd.                                            | `:where(.frame-box-scope) kbd`                                                |
| `--frame-radius-medium`                 | `frame.radius.medium`                 | No declared default; supplied by context.                                     | Medium shared corner radius used by ordinary controls.                                                                                   | `:where(.frame-box-scope) kbd`                                                |
| `--frame-overlay-backdrop-filter`       | `frame.overlay.backdrop.filter`       | No declared default; supplied by context.                                     | Blur and saturation treatment behind shared translucent floating surfaces.                                                               | `.frame-overlay-surface`                                                      |

Expressions are preserved as written; their computed values depend on the active theme and component state.

<!-- /frame:generated -->
