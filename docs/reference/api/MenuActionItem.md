# MenuActionItem

A typed variant of [MenuItem](MenuItem.md). See [menus](../../shell/navigation-bar.md) for registration, item behavior and cleanup.

## Reference

<!-- frame:generated type="MenuActionItem" -->

```ts
export interface MenuActionItem extends NamedMenuItem {

  /** Discriminant selecting the supported item behavior. */
  type: 'action';

  /** Action invoked when this contribution is activated. */
  run: () => void | Promise<void>;

  /** Static or reactive indication that this navigation destination is selected. */
  active?: boolean | (() => boolean);
}
```

| Name     | Type                          | Description                                                                 |
| -------- | ----------------------------- | --------------------------------------------------------------------------- |
| `type`   | `'action'`                    | Discriminant selecting the supported item behavior.                         |
| `run`    | `() => void \| Promise<void>` | Action invoked when this contribution is activated.                         |
| `active` | `boolean \| (() => boolean)`  | Static or reactive indication that this navigation destination is selected. |

<!-- /frame:generated -->
