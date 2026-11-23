# MenuSeparatorItem

A typed variant of [MenuItem](MenuItem.md). See [menus](../../shell/navigation-bar.md) for registration, item behavior and cleanup.

## Reference

<!-- frame:generated type="MenuSeparatorItem" -->

```ts
export interface MenuSeparatorItem extends MenuItemBase {

  /** Discriminant selecting the supported item behavior. */
  type: 'separator';

  /** Human-readable and accessible name for this contribution. */
  label?: string;

  /** Whether user-facing removal of this separator is permitted. */
  allowRemove?: boolean;
}
```

| Name          | Type          | Description                                                 |
| ------------- | ------------- | ----------------------------------------------------------- |
| `type`        | `'separator'` | Discriminant selecting the supported item behavior.         |
| `label`       | `string`      | Human-readable and accessible name for this contribution.   |
| `allowRemove` | `boolean`     | Whether user-facing removal of this separator is permitted. |

<!-- /frame:generated -->
