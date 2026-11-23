# ShellHeaderMenusOptions

Initial shared-menu contributions for the leading and trailing regions of a web header. Supply this through `shell.headerMenus` when creating Frame, or register later through `frame.shell.headerMenus.leading` and `.trailing`.

Header navigation replaces the configured leading menu while its items remain registered. The trailing menu stays available in every web navigation placement. See [shell configuration](../../configuration/frame-options.md).

## Reference

<!-- frame:generated type="ShellHeaderMenusOptions" -->

```ts
export interface ShellHeaderMenusOptions {

  /** Actions shown with side navigation; retained while header navigation is active. */
  leading?: readonly MenuItem[];

  /** Actions and custom controls shown at the trailing edge in all web placements. */
  trailing?: readonly MenuItem[];
}
```

| Name       | Type                  | Description                                                                     |
| ---------- | --------------------- | ------------------------------------------------------------------------------- |
| `leading`  | `readonly MenuItem[]` | Actions shown with side navigation; retained while header navigation is active. |
| `trailing` | `readonly MenuItem[]` | Actions and custom controls shown at the trailing edge in all web placements.   |

<!-- /frame:generated -->
