# Panel items and sections

Panel item content that moves between panels and nested collections.

## Features

### Basic usage

A panel item contributes custom content or child panel items. Collections share height between expanded sections and preserve preferred sizes. Drag policies control which items may move.

<!-- frame:example id="views.basic" -->

```vue
const panel = frame.panels.register({id: 'collection.panel', label: 'Collection', placement: {edge: 'left'}}).controller;
panel.registerItem({ id: 'collection', label: 'Collection', children: [{ id: 'outline', label: 'Outline', component: Outline }] });
panel.open('collection');
```

### Visual variants

Set region explicitly to override its default. The interactive demo exposes every public property.

<!-- frame:example id="views.configured" -->

```vue
<script setup lang="ts">
import { h, ref, shallowRef, onBeforeUnmount } from 'vue';
import { SidePanel } from '@frame/core';

</script>
<template>
<SidePanel :title="&quot;Example dialog&quot;" :region="&quot;secondary&quot;">
  <template #default><span v-text="&quot;Example content&quot;" /></template>
</SidePanel>
</template>
```

## APIs

<!-- frame:generated api="views" -->

### panel.registerItem

Source: `packages/core/src/framework/views/panelTypes.ts`

#### Properties

| Name          | Type                                                                                | Default  | Description                                                               |
| ------------- | ----------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------- |
| `showHeader`  | `boolean`                                                                           | Omitted  | Shows the title/action row; fixed regions and panel bars remain separate. |
| `actions`     | `readonly PanelAction[]`                                                            | Omitted  | Action buttons and menus displayed beside this item's title.              |
| `padding`     | `boolean`                                                                           | Omitted  | Adds theme content spacing; defaults to true.                             |
| `titleColor`  | `string`                                                                            | Omitted  | Header and selector text color, without changing the background.          |
| `iconColor`   | `string`                                                                            | Omitted  | Selector and section glyph color, independent of title text.              |
| `maximizable` | `boolean`                                                                           | Omitted  | Allows this selected item to fill the shell between title and status.     |
| `fixed`       | `Partial<     Record<'top' \| 'bottom' \| 'left' \| 'right', PanelItemContent>   >` | Omitted  | Stationary regions surrounding the independently scrolling main content.  |
| `id`          | `string`                                                                            | Required | Unique identity across all panels of a Frame.                             |
| `label`       | `string`                                                                            | Required | Host-provided accessible name; reactive getters remain supported.         |
| `collapsed`   | `boolean`                                                                           | Omitted  | Retained expansion preference for grouped section content.                |
| `badge`       | `ItemBadge`                                                                         | Omitted  | Optional selector badge.                                                  |
| `props`       | `Record<string, unknown>`                                                           | Omitted  | Properties passed to the application component.                           |
| `icon`        | `Component`                                                                         | Omitted  | Optional selector icon.                                                   |
| `visible`     | `boolean`                                                                           | Omitted  | Initial content visibility, independent of selector preferences.          |
| `available`   | `boolean`                                                                           | Omitted  | Initial feature availability.                                             |
| `movable`     | `boolean`                                                                           | Omitted  | Restricts user transfers without blocking trusted host APIs.              |
| `reorderable` | `boolean`                                                                           | Omitted  | Restricts user item ordering.                                             |
| `component`   | `Component`                                                                         | Omitted  | Source description pending.                                               |
| `children`    | `never`                                                                             | Omitted  | Source description pending.                                               |

#### Events

No declared entries.

#### Slots

No declared entries.

#### Exposed API

| Name                 | Parameters                  | Return type  | Description                                                              |
| -------------------- | --------------------------- | ------------ | ------------------------------------------------------------------------ |
| `panel.registerItem` | `item: PanelItemDefinition` | `() => void` | Registers content; cleanup remains valid even after moving it elsewhere. |

<!-- /frame:generated -->

## Styling

Use the shared theme variables in application content. Component-specific declarations and their defaults are listed below.

<!-- frame:generated styles="views" -->

No declared entries.

Expressions are preserved as written; their computed values depend on the active theme and component state.

<!-- /frame:generated -->
