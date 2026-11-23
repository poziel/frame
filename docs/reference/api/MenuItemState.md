# MenuItemState

Read-only presentation and host-policy state returned by `frame.shell.navigation.getItemState(id)`. Active groups project a visible, available current descendant. State changes use the owning menu's methods; host routing state is not serialized into content layouts.

## Reference

<!-- frame:generated type="MenuItemState" -->

```ts
export interface MenuItemState {

  /** Requested visibility preference, independent of host availability. */
  readonly visible: boolean;

  /** Whether the host permits this contribution to be presented and activated. */
  readonly available: boolean;

  /** Whether activation is temporarily disabled. */
  readonly disabled: boolean;

  /** Host-projected current destination or current descendant group. */
  readonly active: boolean;

  /** Whether the item's badge is requested. */
  readonly badgeVisible: boolean;

  /** Effective badge override or registered value. */
  readonly badge: ItemBadge | undefined;
}
```

| Name           | Type                     | Description                                                               |
| -------------- | ------------------------ | ------------------------------------------------------------------------- |
| `visible`      | `boolean`                | Requested visibility preference, independent of host availability.        |
| `available`    | `boolean`                | Whether the host permits this contribution to be presented and activated. |
| `disabled`     | `boolean`                | Whether activation is temporarily disabled.                               |
| `active`       | `boolean`                | Host-projected current destination or current descendant group.           |
| `badgeVisible` | `boolean`                | Whether the item's badge is requested.                                    |
| `badge`        | `ItemBadge \| undefined` | Effective badge override or registered value.                             |

<!-- /frame:generated -->
