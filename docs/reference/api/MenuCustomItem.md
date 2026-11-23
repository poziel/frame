# MenuCustomItem

An application-owned Vue component inside a shared menu. Supply its behavior, template and styles through `component`, with host-owned data in `props`. Custom content does not activate as a command or destination. Root content retains its instance when hidden; nested custom content follows its dropdown's mount lifetime.

Import this contract from `@frame/core`; see [menus](../../shell/navigation-bar.md) for lifecycle and keyboard behavior.

## Reference

<!-- frame:generated type="MenuCustomItem" -->

```ts
export interface MenuCustomItem extends Omit<NamedMenuItem, 'icon' | 'badge'> {

  /** Selects custom content without action or navigation semantics. */
  type: 'custom';

  /** Vue component owning its template, behavior and styles. */
  component: Component;

  /** Host-owned component inputs; keep durable popup state here. */
  props?: Record<string, unknown>;
}
```

| Name        | Type                      | Description                                                    |
| ----------- | ------------------------- | -------------------------------------------------------------- |
| `type`      | `'custom'`                | Selects custom content without action or navigation semantics. |
| `component` | `Component`               | Vue component owning its template, behavior and styles.        |
| `props`     | `Record<string, unknown>` | Host-owned component inputs; keep durable popup state here.    |

<!-- /frame:generated -->
