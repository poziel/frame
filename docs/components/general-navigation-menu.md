# Navigation Menu

A themed navigation menu powered by Reka UI.

## Features

### Browse documentation sections

A navigation menu groups links by topic. The host supplies destinations and owns routing.

<!-- frame:example id="general-navigation-menu.task-0" -->

```vue
<script setup lang="ts">
import { h, ref, shallowRef, onBeforeUnmount } from 'vue';
import { FrameNavigationMenu } from '@frame/core';
const demoItems = [
  {
    "value": "guides",
    "label": "Guides",
    "children": [
      {
        "value": "start",
        "label": "Getting started",
        "href": "#start"
      },
      {
        "value": "themes",
        "label": "Themes",
        "href": "#themes"
      }
    ]
  },
  {
    "value": "reference",
    "label": "Reference",
    "href": "#reference"
  }
];
</script>
<template>
<FrameNavigationMenu :items="demoItems" :label="&quot;Documentation navigation&quot;" />
</template>
```

### Group workspace destinations

Use distinct navigation groups when a product offers several destinations within each area.

<!-- frame:example id="general-navigation-menu.task-1" -->

```vue
<script setup lang="ts">
import { h, ref, shallowRef, onBeforeUnmount } from 'vue';
import { FrameNavigationMenu } from '@frame/core';
const demoItems = [
  {
    "value": "project",
    "label": "Project",
    "children": [
      {
        "value": "overview",
        "label": "Overview",
        "href": "#overview"
      },
      {
        "value": "activity",
        "label": "Activity",
        "href": "#activity"
      }
    ]
  }
];
</script>
<template>
<FrameNavigationMenu :items="demoItems" :label="&quot;Workspace navigation&quot;" />
</template>
```

## APIs

<!-- frame:generated api="general-navigation-menu" -->

### FrameNavigationMenu

Source: `packages/core/src/components/navigation/FrameNavigationMenu.vue`

#### Properties

| Name                       | Type                                 | Default | Description                                                                                                                                                                                          |
| -------------------------- | ------------------------------------ | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `modelValue`               | `string \| undefined`                | Omitted | The controlled value of the menu item to activate. Can be used as `v-model`.                                                                                                                         |
| `defaultValue`             | `string \| undefined`                | Omitted | The value of the menu item that should be active when initially rendered. Use when you do not need to control the value state.                                                                       |
| `dir`                      | `Direction$3 \| undefined`           | Omitted | The reading direction of the combobox when applicable. If omitted, inherits globally from `ConfigProvider` or assumes LTR (left-to-right) reading mode.                                              |
| `orientation`              | `Orientation \| undefined`           | Omitted | The orientation of the menu.                                                                                                                                                                         |
| `delayDuration`            | `number \| undefined`                | 200     | The duration from when the pointer enters the trigger until the tooltip gets opened. defaultValue: 200                                                                                               |
| `skipDelayDuration`        | `number \| undefined`                | 300     | How much time a user has to enter another trigger without incurring a delay again. defaultValue: 300                                                                                                 |
| `disableClickTrigger`      | `boolean \| undefined`               | false   | If `true`, menu cannot be open by click on trigger defaultValue: false                                                                                                                               |
| `disableHoverTrigger`      | `boolean \| undefined`               | false   | If `true`, menu cannot be open by hover on trigger defaultValue: false                                                                                                                               |
| `disablePointerLeaveClose` | `boolean \| undefined`               | false   | If `true`, menu will not close during pointer leave event defaultValue: false                                                                                                                        |
| `unmountOnHide`            | `boolean \| undefined`               | false   | When `true`, the element will be unmounted on closed state. defaultValue: `true`                                                                                                                     |
| `asChild`                  | `boolean \| undefined`               | false   | Change the default rendered element for the one passed as a child, merging their props and behavior. Read our [Composition](https://www.reka-ui.com/docs/guides/composition) guide for more details. |
| `as`                       | `Component \| AsTag \| undefined`    | "div"   | The element or component this component should render as. Can be overwritten by `asChild`. defaultValue: "div"                                                                                       |
| `items`                    | `FrameNavigationItem[] \| undefined` | Omitted | Items rendered by the built-in composition; a default slot replaces that composition.                                                                                                                |
| `label`                    | `string \| undefined`                | Omitted | Accessible name for this component and its built-in control or region.                                                                                                                               |

#### Events

| Name                | Parameters      | Return type | Description                                  |
| ------------------- | --------------- | ----------- | -------------------------------------------- |
| `update:modelValue` | `value: string` | `void`      | Event handler called when the value changes. |

#### Slots

| Name      | Parameters                       | Return type  | Description                                   |
| --------- | -------------------------------- | ------------ | --------------------------------------------- |
| `default` | `None`                           | `VNodeChild` | Replaces the built-in navigation list.        |
| `content` | `{ item: FrameNavigationItem; }` | `VNodeChild` | Replaces one submenu's generated child links. |

#### Exposed API

No declared entries.

<!-- /frame:generated -->

## Styling

Use the shared theme variables in application content. Component-specific declarations and their defaults are listed below.

<!-- frame:generated styles="general-navigation-menu" -->

| CSS variable                            | Theme path                            | Default expression                         | Purpose                                                                                                                                                                                                                                                           | Context                                                                                                                                                                                                                                              |
| --------------------------------------- | ------------------------------------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--frame-menu-padding`                  | `frame.menu.padding`                  | `var(--frame-spacing-small)`               | Inset around dropdown menu rows.                                                                                                                                                                                                                                  | `.frame-menu-popup`                                                                                                                                                                                                                                  |
| `--frame-menu-border-radius`            | `frame.menu.border.radius`            | `var(--frame-radius-large)`                | Fallback for: Corner radius of the select popup.                                                                                                                                                                                                                  | `.frame-menu-popup`                                                                                                                                                                                                                                  |
| `--frame-menu-box-shadow`               | `frame.menu.box.shadow`               | `0 6px 22px #0005`                         | Fallback for: Elevation shadow of the select popup.                                                                                                                                                                                                               | `.frame-menu-popup`                                                                                                                                                                                                                                  |
| `--frame-spacing-small`                 | `frame.spacing.small`                 | No declared default; supplied by context.  | Compact shared spacing step used by menu insets, view rails, and dense content groups.                                                                                                                                                                            | `.frame-menu-popup`                                                                                                                                                                                                                                  |
| `--frame-menu-border`                   | `frame.menu.border`                   | No declared default; supplied by context.  | Border color around floating menus, independently overridable from control borders.                                                                                                                                                                               | `.frame-menu-popup`                                                                                                                                                                                                                                  |
| `--frame-radius-large`                  | `frame.radius.large`                  | No declared default; supplied by context.  | Large shared corner radius used by panel and menu containers.                                                                                                                                                                                                     | `.frame-menu-popup`                                                                                                                                                                                                                                  |
| `--frame-menu-background`               | `frame.menu.background`               | No declared default; supplied by context.  | Surface behind floating menu containers, following the shared overlay background.                                                                                                                                                                                 | `.frame-menu-popup`                                                                                                                                                                                                                                  |
| `--frame-menu-row-button-gap`           | `frame.menu.row.button.gap`           | `6px`                                      | Space between children for .frame-menu .menu-row > button.frame-button.                                                                                                                                                                                           | `.frame-menu-popup .frame-menu-popup-row`                                                                                                                                                                                                            |
| `--frame-menu-row-button-width`         | `frame.menu.row.button.width`         | `100%`                                     | Width for .frame-menu .menu-row > button.frame-button.                                                                                                                                                                                                            | `.frame-menu-popup .frame-menu-popup-row`                                                                                                                                                                                                            |
| `--frame-menu-row-button-min-height`    | `frame.menu.row.button.min.height`    | `24px`                                     | Minimum height for .frame-menu .menu-row > button.frame-button.                                                                                                                                                                                                   | `.frame-menu-popup .frame-menu-popup-row`                                                                                                                                                                                                            |
| `--frame-menu-row-button-padding`       | `frame.menu.row.button.padding`       | `2px 6px`                                  | Internal spacing for .frame-menu .menu-row > button.frame-button.                                                                                                                                                                                                 | `.frame-menu-popup .frame-menu-popup-row`                                                                                                                                                                                                            |
| `--frame-menu-row-button-border`        | `frame.menu.row.button.border`        | `1px solid transparent`                    | Border for .frame-menu .menu-row > button.frame-button.                                                                                                                                                                                                           | `.frame-menu-popup .frame-menu-popup-row`                                                                                                                                                                                                            |
| `--frame-menu-row-button-border-radius` | `frame.menu.row.button.border.radius` | `var(     --frame-radius-medium   )`       | Fallback for: Corner radius of a select option row.                                                                                                                                                                                                               | `.frame-menu-popup .frame-menu-popup-row`                                                                                                                                                                                                            |
| `--frame-menu-row-button-font-size`     | `frame.menu.row.button.font.size`     | `12px`                                     | Fallback for: Text size in a select option row.                                                                                                                                                                                                                   | `.frame-menu-popup .frame-menu-popup-row`                                                                                                                                                                                                            |
| `--frame-menu-row-button-line-height`   | `frame.menu.row.button.line.height`   | `18px`                                     | Text line height for .frame-menu .menu-row > button.frame-button.                                                                                                                                                                                                 | `.frame-menu-popup .frame-menu-popup-row`                                                                                                                                                                                                            |
| `--frame-radius-medium`                 | `frame.radius.medium`                 | No declared default; supplied by context.  | Medium shared corner radius used by ordinary controls.                                                                                                                                                                                                            | `.frame-menu-popup .frame-menu-popup-row`                                                                                                                                                                                                            |
| `--frame-text`                          | `frame.text`                          | No declared default; supplied by context.  | Primary foreground for readable text and icons across shell and application content.                                                                                                                                                                              | `.frame-menu-popup .frame-menu-popup-row`                                                                                                                                                                                                            |
| `--frame-menu-hover`                    | `frame.menu.hover`                    | `#303336`                                  | Neutral hover and highlight fill for ordinary menu rows.                                                                                                                                                                                                          | `.frame-menu-popup .frame-menu-popup-row:is(:hover, [data-highlighted], [data-state=open]):not(:disabled):not([data-disabled]):not([aria-disabled=true]):not(.menu-item-active)`                                                                     |
| `--frame-accent`                        | `frame.accent`                        | `#0078d4`                                  | Shared interaction color for keyboard focus, active actions, and accent-filled controls.                                                                                                                                                                          | `.frame-menu-popup .frame-menu-popup-row:focus-visible`                                                                                                                                                                                              |
| `--frame-control-radius`                | `frame.control.radius`                | `var(--frame-radius-medium)`               | Corner radius for .frame-navigation-control.                                                                                                                                                                                                                      | `.frame-navigation-control`                                                                                                                                                                                                                          |
| `--frame-radius-medium`                 | `frame.radius.medium`                 | No declared default; supplied by context.  | Medium shared corner radius used by ordinary controls.                                                                                                                                                                                                            | `.frame-navigation-control`                                                                                                                                                                                                                          |
| `--frame-font-body`                     | `frame.font.body`                     | `sans-serif`                               | Font family for .frame-navigation-text.                                                                                                                                                                                                                           | `.frame-navigation-text`                                                                                                                                                                                                                             |
| `--frame-font-size-body`                | `frame.font.size.body`                | `13px`                                     | Text size for .frame-navigation-text.                                                                                                                                                                                                                             | `.frame-navigation-text`                                                                                                                                                                                                                             |
| `--frame-control-text`                  | `frame.control.text`                  | `var(--frame-text)`                        | Foreground for .frame-navigation-text.                                                                                                                                                                                                                            | `.frame-navigation-text`                                                                                                                                                                                                                             |
| `--frame-text`                          | `frame.text`                          | No declared default; supplied by context.  | Primary foreground for readable text and icons across shell and application content.                                                                                                                                                                              | `.frame-navigation-text`                                                                                                                                                                                                                             |
| `--frame-hover-background`              | `frame.hover.background`              | `rgba(127, 127, 127, 0.12)`                | Background for .frame-toolbar-button:hover, .frame-navigation-trigger:hover, .frame-navigation-link:hover, .frame-menubar-trigger:hover, .frame-menubar-item[data-highlighted], .frame-tree-item:hover.                                                           | `.frame-toolbar-button:hover, .frame-navigation-trigger:hover, .frame-navigation-link:hover, .frame-menubar-trigger:hover, .frame-menubar-item[data-highlighted], .frame-tree-item:hover`                                                            |
| `--frame-accent`                        | `frame.accent`                        | `#007acc`                                  | Foreground for .frame-menubar-trigger[data-state='open'], .frame-navigation-trigger[data-state='open'], .frame-tree-item[data-selected].                                                                                                                          | `.frame-menubar-trigger[data-state=open], .frame-navigation-trigger[data-state=open], .frame-tree-item[data-selected]`                                                                                                                               |
| `--frame-selection-background`          | `frame.selection.background`          | `rgba(0, 122, 204, 0.15)`                  | Background for .frame-menubar-trigger[data-state='open'], .frame-navigation-trigger[data-state='open'], .frame-tree-item[data-selected].                                                                                                                          | `.frame-menubar-trigger[data-state=open], .frame-navigation-trigger[data-state=open], .frame-tree-item[data-selected]`                                                                                                                               |
| `--frame-accent`                        | `frame.accent`                        | `#007acc`                                  | Foreground for .frame-navigation-focus:focus-visible.                                                                                                                                                                                                             | `.frame-navigation-focus:focus-visible`                                                                                                                                                                                                              |
| `--frame-focus-border`                  | `frame.focus.border`                  | `var(     --frame-accent,     #007acc   )` | Outline for .frame-navigation-focus:focus-visible.                                                                                                                                                                                                                | `.frame-navigation-focus:focus-visible`                                                                                                                                                                                                              |
| `--frame-disabled-opacity`              | `frame.disabled.opacity`              | `0.5`                                      | Opacity for .frame-tabs-trigger:disabled, .frame-toolbar-button:disabled, .frame-menubar-trigger:disabled, .frame-navigation-trigger:disabled, [aria-disabled='true'].frame-navigation-link, .frame-tree-item[data-disabled], .frame-stepper-item[data-disabled]. | `.frame-tabs-trigger:disabled, .frame-toolbar-button:disabled, .frame-menubar-trigger:disabled, .frame-navigation-trigger:disabled, [aria-disabled=true].frame-navigation-link, .frame-tree-item[data-disabled], .frame-stepper-item[data-disabled]` |
| `--frame-overlay-backdrop-filter`       | `frame.overlay.backdrop.filter`       | No declared default; supplied by context.  | Blur and saturation treatment behind shared translucent floating surfaces.                                                                                                                                                                                        | `.frame-overlay-surface`                                                                                                                                                                                                                             |

Expressions are preserved as written; their computed values depend on the active theme and component state.

<!-- /frame:generated -->
