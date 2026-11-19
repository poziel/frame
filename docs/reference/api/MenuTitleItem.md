# MenuTitleItem

A noninteractive heading inside a menu or dropdown category. Import this contract from `@frame/core`; see [menus](../../shell/navigation-bar.md) for the shared item model.

## Reference

<!-- frame:generated type="MenuTitleItem" -->

```ts
export interface MenuTitleItem extends MenuItemBase {

  /** Selects a heading rather than an activatable command. */
  type: 'title';

  /** Visible heading text. */
  label: string;
}
```

| Name    | Type      | Description                                           |
| ------- | --------- | ----------------------------------------------------- |
| `type`  | `'title'` | Selects a heading rather than an activatable command. |
| `label` | `string`  | Visible heading text.                                 |

<!-- /frame:generated -->
