# Navigation Items

Actions, links, menus and separators in the navigation bar.

## Features

### Basic usage

Navigation items are independent of sidebar and panel views. Register them explicitly; the host owns actions and destinations. The navigation bar can dock on any edge.

<!-- frame:example id="navigation-items.basic" -->

```vue
frame.registerNavigationItem({ id: 'home', type: 'link', label: 'Home', href: '#/home' });
```

### Composition and configuration

Compose this API with application-owned content. Use the actions in this example to inspect the behavior.

<!-- frame:example id="navigation-items.configured" -->

```vue
<script setup lang="ts">
import { h, ref, shallowRef, onBeforeUnmount } from 'vue';
import { NavigationBar } from '@frame/core';

</script>
<template>
<NavigationBar  />
</template>
```

## APIs

<!-- frame:generated api="navigation-items" -->

### bar.registerItem

Source: `packages/core/src/framework/views/navigationItems.ts`

#### Properties

| Name        | Type       | Default  | Description                                                     |
| ----------- | ---------- | -------- | --------------------------------------------------------------- |
| `type`      | `'action'` | Required | Discriminant selecting the supported item behavior.             |
| `label`     | `string`   | Omitted  | Human-readable and accessible name for this contribution.       |
| `id`        | `string`   | Required | Stable identifier within the owning registration collection.    |
| `visible`   | `boolean`  | Omitted  | Initial visibility preference; hiding retains the registration. |
| `draggable` | `boolean`  | Omitted  | Whether the user may reorder or move this contribution.         |

#### Events

No declared entries.

#### Slots

No declared entries.

#### Exposed API

| Name               | Parameters             | Return type  | Description                                                       |
| ------------------ | ---------------------- | ------------ | ----------------------------------------------------------------- |
| `bar.registerItem` | `item: NavigationItem` | `() => void` | Adds an item tree with cleanup scoped to that exact registration. |

<!-- /frame:generated -->

## Styling

Use the shared theme variables in application content. Component-specific declarations and their defaults are listed below.

<!-- frame:generated styles="navigation-items" -->

No declared entries.

Expressions are preserved as written; their computed values depend on the active theme and component state.

<!-- /frame:generated -->
