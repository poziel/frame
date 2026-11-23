# MenuLinkItem

A typed variant of [MenuItem](MenuItem.md). See [menus](../../shell/navigation-bar.md) for registration, item behavior and cleanup.

## Reference

<!-- frame:generated type="MenuLinkItem" -->

```ts
export interface MenuLinkItem extends NamedMenuItem {

  /** Discriminant selecting the supported item behavior. */
  type: 'link';

  /** Host navigation destination for this link. */
  href: string;

  /** Optional host target for opening the link. */
  target?: string;

  /** Optional relationship attributes supplied to the host link adapter. */
  rel?: string;

  /** Optional application-owned navigation override for this link. */
  onNavigate?: (href: string) => void | Promise<void>;

  /** Static or reactive indication that this navigation destination is selected. */
  active?: boolean | (() => boolean);
}
```

| Name         | Type                                      | Description                                                                 |
| ------------ | ----------------------------------------- | --------------------------------------------------------------------------- |
| `type`       | `'link'`                                  | Discriminant selecting the supported item behavior.                         |
| `href`       | `string`                                  | Host navigation destination for this link.                                  |
| `target`     | `string`                                  | Optional host target for opening the link.                                  |
| `rel`        | `string`                                  | Optional relationship attributes supplied to the host link adapter.         |
| `onNavigate` | `(href: string) => void \| Promise<void>` | Optional application-owned navigation override for this link.               |
| `active`     | `boolean \| (() => boolean)`              | Static or reactive indication that this navigation destination is selected. |

<!-- /frame:generated -->
