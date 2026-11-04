# Navigation bar

Register application actions, links, dropdowns, and separators in an independent
shell surface. Navigation history remains a separate Frame service.

## Features

Each registered bar owns an isolated item tree. Placement defines its shell edge;
orientation can follow that edge or be explicit. Hiding retains registrations,
while disabling prevents presentation. Registration creates no application views
or backend work. The playground uses an independent Frame instance.

## APIs

```ts
import {createFrame} from '@frame/core';

const frame = createFrame();
const registration = frame.surfaces.navigationBars.register({
  id: 'app.actions', label: 'Application actions',
  placement: {edge: 'top'}, display: 'both',
  items: [{id: 'app.refresh', type: 'action', label: 'Refresh',
    run: () => frame.status.set('Refresh requested')}],
});
const bar = registration.controller;
frame.placement.move(bar.ref, {edge: 'left'});
bar.setDisplay('both');
bar.setCollapsed(true);
bar.show();
registration();
frame.dispose();
```

Use `bar.registerItem` for later contributions and call its returned disposer
when they end. Item visibility, badges, ancestor availability, and activation
belong to the bar controller. Read [navigation bars](../shell/navigation-bar.md).

## Styling

Use `setDisplay`, `setSize`, and `setOrientation` for presentation. Application
content and controls share [theme variables](../styling/theme-variables.md).
Change shell placement through `frame.placement`.
