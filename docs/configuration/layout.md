# Layout and presentation

`FrameShell` renders the geometry owned by `frame.placement`. Named panels, docks and navigation bars share one reserved split tree. Attached docks are bounded to typed anchors; floating surfaces are a separate explicitly enabled mode. [Unified layouts](../shell/unified-layout.md) includes a complete editor example and live playground.

## Initial geometry

Pass `layout.root` for precise nested splits and preferred track sizes, or `layout.placements` for ordered shell-edge contributions. These options are mutually exclusive. Each tree contains exactly one workspace. Stable surface references may be declared before their registrations; unresolved surfaces remain dormant and consume no visible space.

```ts
const frame = createFrame({
  layout: {
    placements: [
      {surface: {kind: 'panel', id: 'project'}, edge: 'left'},
      {surface: {kind: 'panel', id: 'inspector'}, edge: 'right'},
    ],
    user: {move: true, resize: true},
  },
});
```

Register those panels explicitly, add their views, and open them. A placement is not a registration and does not create content.

## Change the live layout

`place` and `move` accept typed surfaces and reserved edge/relative destinations. `resize` updates a split track's preferred pixels within its declared bounds. Layout sizing preserves preferred values when available space shrinks. Content scrolls at its minima instead of automatically becoming a floating surface.

```ts
frame.placement.move({kind: 'panel', id: 'inspector'}, {edge: 'bottom'});
frame.panels.get('inspector')?.close();
frame.panels.get('inspector')?.open();
```

Visibility belongs to the controller and preserves registered component state. Feature availability suppresses presentation and dependent attachments. User grants control requests and UI affordances; host operations bypass gesture locks without bypassing structural validation.

Use `frame.exportLayout`, `restoreLayout`, `captureLayoutDefaults` and `resetLayout` for host-owned snapshots. The placement owner also provides geometry-only snapshot methods. No snapshot method reads or writes localStorage, files or application credentials.

## Application presentation

Theme, density, title controls, workspace centering and shared chrome preferences remain separate from surface geometry. Use shared `--frame-*` tokens for application content. Menus and status chrome are outside the reserved tree.

The fixed sidebar, secondary-sidebar and bottom-panel layout properties are obsolete for current `FrameShell` geometry. They do not provide a compatibility rendering path. Use named registries and the single placement owner for shell control.
