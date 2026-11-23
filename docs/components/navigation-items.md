# Menu items

Actions, links, application destinations, dropdowns and separators in a registered movable menu. The host owns actions and destinations; Frame owns presentation and cleanup. Menu items do not register panel content.

## Features

### Basic usage

<!-- frame:example id="navigation-items.basic" -->

```ts
const registration = frame.surfaces.menus.register({
  id: 'application', label: 'Application', placement: {edge: 'top'},
});
const removeItem = registration.controller.registerItem({
  id: 'home', type: 'link', label: 'Home', href: '#/home',
});
// When this contribution ends:
removeItem();
registration();
```

### Composition and configuration

<!-- frame:example id="navigation-items.configured" -->

```ts
const registration = frame.surfaces.menus.register({
  id: 'tools', label: 'Tools', placement: {edge: 'left'},
  display: 'both', size: 'compact',
  items: [{id: 'help', type: 'link', label: 'Help', href: '/help'}],
});
registration.controller.hide(); // Retains item registration and preferences.
registration.controller.show();
```

Render the owning Frame with `FrameRoot`. No additional navigation component import is needed. See [menus](../shell/navigation-bar.md) and the [naming migration](../shell/naming.md).

## APIs

<!-- frame:generated api="navigation-items" -->

### bar.registerItem

Source: `packages/core/src/framework/views/menuItems.ts`

#### Properties

| Name        | Type       | Default  | Description                                                                                                                                                                                                                                  |
| ----------- | ---------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `type`      | `'action'` | Required | Discriminant selecting the supported item behavior. Identifies host-routed page navigation while retaining a real href. Selects a heading rather than an activatable command. Selects custom content without action or navigation semantics. |
| `label`     | `string`   | Omitted  | Human-readable and accessible name for this contribution. Visible heading text.                                                                                                                                                              |
| `id`        | `string`   | Required | Stable identifier within the owning registration collection.                                                                                                                                                                                 |
| `visible`   | `boolean`  | Omitted  | Initial visibility preference; hiding retains the registration.                                                                                                                                                                              |
| `available` | `boolean`  | Omitted  | Host availability; unavailable ancestors block their entire subtree.                                                                                                                                                                         |
| `draggable` | `boolean`  | Omitted  | Whether the user may reorder or move this contribution.                                                                                                                                                                                      |

#### Events

No declared entries.

#### Slots

No declared entries.

#### Exposed API

| Name               | Parameters       | Return type  | Description                                                       |
| ------------------ | ---------------- | ------------ | ----------------------------------------------------------------- |
| `bar.registerItem` | `item: MenuItem` | `() => void` | Adds an item tree with cleanup scoped to that exact registration. |

<!-- /frame:generated -->

## Styling

Use the shared theme variables in application content. Component-specific declarations and their defaults are listed below.

<!-- frame:generated styles="navigation-items" -->

No declared entries.

Expressions are preserved as written; their computed values depend on the active theme and component state.

<!-- /frame:generated -->
