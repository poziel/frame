# MenuDestinationItem

A real link representing an application page, delegated to the shell navigation adapter on ordinary activation. The host supplies its href and active state; Frame does not create routes or workspace tabs.

## Reference

<!-- frame:generated type="MenuDestinationItem" -->

```ts
export interface MenuDestinationItem extends Omit<MenuLinkItem, 'type'> {

  /** Identifies host-routed page navigation while retaining a real href. */
  type: 'destination';
}
```

| Name   | Type            | Description                                                         |
| ------ | --------------- | ------------------------------------------------------------------- |
| `type` | `'destination'` | Identifies host-routed page navigation while retaining a real href. |

<!-- /frame:generated -->
