# Panel bars

A panel owns its items and selection. **Panel bars** display that shared selection; each visible button is a panel bar item. Registering a panel creates one `main` bar by default. Pass `bars: []` for a bar-free panel.

```ts
const inspector = frame.panels.register({
  id: 'inspector', label: 'Inspector', placement: {edge: 'right'},
  bars: [{
    id: 'main', edge: 'top', display: 'both', size: 'compact',
    allowSizeChange: false, allowDisplayChange: true,
  }],
}).controller;
const main = inspector.bars.get('main')!;
main.setEdge('left');
main.setDisplay('icons'); // Trusted host operation.
main.requestSize('default'); // False: user size changes are locked.
```

`PanelBar` is the public controller. IDs are local to their panel. `bars.register(definition)` returns a disposer with its controller; `bars.items.value` lists registered bars. Mirrored bars share selection and order but keep independent edge, density, display, visibility, badges, separators and hidden-item preferences.

`allowSizeChange` and `allowDisplayChange` independently control user customization and default to true. Context menus use `requestSize` and `requestDisplay`, which recheck the grant. Trusted `setSize` and `setDisplay` remain available. Layout snapshots restore presentation values but cannot restore host permissions. Disposal makes all requests ineffective.

Use `setAvailable`, `setVisible`, `setEdge` and `setItemVisible` for presentation. Hiding an item in one bar does not remove its content. `setBadge`, `setBadgeVisible` and separator registration affect only that bar. Disabling a panel makes bars unavailable without overwriting their own restrictions.

Closing content keeps visible bars available to reopen it. Explicit bar visibility remains independent. An edge is local to the panel frame; a panel move gathers independently reserved bars back into the frame. Selection and contributed content survive relocation.

Use a [dock](docks.md) for arbitrary shell content or a [navigation bar](navigation-bar.md) for application actions.
