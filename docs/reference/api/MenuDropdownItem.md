# MenuDropdownItem

A typed variant of [MenuItem](MenuItem.md). See [menus](../../shell/navigation-bar.md) for registration, item behavior and cleanup.

## Reference

<!-- frame:generated type="MenuDropdownItem" -->

```ts
export interface MenuDropdownItem extends NamedMenuItem {

  /** Discriminant selecting the supported item behavior. */
  type: 'dropdown';

  /** Nested navigation contributions retained in their declared order. */
  items: readonly MenuItem[];
}
```

| Name    | Type                  | Description                                                       |
| ------- | --------------------- | ----------------------------------------------------------------- |
| `type`  | `'dropdown'`          | Discriminant selecting the supported item behavior.               |
| `items` | `readonly MenuItem[]` | Nested navigation contributions retained in their declared order. |

<!-- /frame:generated -->
