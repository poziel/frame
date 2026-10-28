# Panel view bars

A panel owns a collection and selection. Its view bars display that selection; they do not own separate views. Registering a panel creates one `main` bar by default. Pass `bars: []` for a selector-free panel.

```ts
const registration = frame.panels.register({
  id: 'inspector', label: 'Inspector', placement: {edge: 'right'},
  bars: [{id: 'main', edge: 'top', display: 'both', size: 'compact'}],
});
const inspector = registration.controller;
const main = inspector.bars.get('main');
main?.setEdge('left');
main?.setDisplay('icons');
main?.setVisible(false);
```

Bars have identities local to their panel. `bars.register(definition)` returns a disposer with its controller. `bars.items.value` lists the registered selectors. Additional bars mirror the same panel collection and selection; independent visibility, edge, density, badges and hidden-item preferences affect presentation.

Use `setAvailable`, `setVisible`, `setDisplay`, `setSize` and `setEdge` on a selector. `setItemVisible` hides an item in that selector without removing the underlying view. Badge overrides and separators also belong to that selector. Disabling a panel makes its selectors unavailable; it does not overwrite each selector's own restriction.

The physical `edge` is local to the panel frame and remains meaningful after a move. A panel move gathers independently reserved selector rails back into its local frame. The panel's selected view and retained content survive relocation.

Use a [dock](docks.md) for arbitrary content and a [navigation bar](navigation-bar.md) for application actions.
