# MenuItem

A shared menu contribution used by movable menus, protected navigation and web header menus. Actions and links invoke work; titles and custom components provide menu content independently of panel selection.

Import this contract from `@frame/core`. See [menus](../../shell/navigation-bar.md) for registration, item behavior and cleanup.

## Reference

<!-- frame:generated type="MenuItem" -->

```ts
export type MenuItem =
  | MenuActionItem
  | MenuLinkItem
  | MenuDestinationItem
  | MenuDropdownItem
  | MenuSeparatorItem
  | MenuTitleItem
  | MenuCustomItem;
```

No declared entries.

<!-- /frame:generated -->
