# Unified shell layouts

`frame.placement` owns one reserved split tree and the attached, floating and parked placements around it. Panels, docks and menus retain their identities and content independently of geometry. Render the instance with `FrameRoot`; applications do not need DOM queries or their own shell layout store.

## Customize layout

Density offers Compact, Normal, and Comfortable. Comfortable increases control
spacing and target sizes while preserving Normal text sizes. UI zoom is a
separate preference, with 80%, 90%, 100%, 110%, 125%, and 150% presets. Both
preferences can be changed live without remounting retained panel or workspace
content. The playground's **Customize this example** button changes its own
Frame; the surrounding documentation shell keeps its independent preferences.

Nested Frames compose zoom with their containing UI. An inner Frame at 80%
inside a 125% outer Frame renders at 100% overall. Each Frame keeps its own
configured multiplier and bounded overlay host. Application canvas/document
zoom remains a separate application-owned setting.

Call `frame.openLayoutCustomizer()` or execute `frame.layout.customize` to open
the layout choice panel. `frame.closeLayoutCustomizer()` dismisses it. It shares
the quick-input surface, width, and `frame.layout.quickInputPosition`; opening
either presentation replaces the other and cancels a pending picker request.
Separate Frame instances retain independent presentations.

The application choices include available menu, status, navigation-history,
and banner visibility, layout density, and workspace centering. Each registered
panel, dock, and menu has a live category. Surface movement and
presentation use the same validated actions as right-click menus, including
dock attachment behaviors. Panel-bar and navigation-bar presentation choices
retain their host permissions and availability restrictions.

Customization uses flat icon rows, with a divider before each group and its
caption at the right of the first choice. Visibility rows have independent eye
actions, and Reset is in the title row. Each panel, dock, and menu has
one section. Panel and panel-bar visibility are adjacent direct toggles.
Presentation options and movement destinations open child menus instead of
adding sections.
Use Back or ArrowLeft to return to their parent, and Escape to dismiss
the surface. Choices stay open while
preferences change; Reset restores the captured host layout.

Reserved layouts fill their available bounds at every edge, keeping the normal
theme side insets and gutters. Content meets the title and status bars without
an outer top or bottom gap. Normal density uses `--frame-spacing-small` (4px by
default) for side insets and internal gutters; `--frame-workbench-body-gap`
overrides that spacing. Compact density removes the side insets and gutters.
Menus use their intrinsic content size and cannot be resized.
Pixel track sizes are preferences rather than maximum
sizes: when no weighted track can grow, remaining space goes to a content track
before navigation thickness. Explicit maximum constraints remain authoritative.
Resizing a divider exchanges space between its two adjacent tracks, preserving
their outside edges. Resetting that divider restores both host defaults.

Host calls can use `placement.resize(nodeId, index, pixels, pairPixels)` or a
`resize` operation with `pairPixels` to preserve the two tracks' combined solved
size, excluding the gutter. Omit it to change only one preferred track size.

Panels keep the same visual presentation on every edge: an inset rounded
container at default shell density, with the selected item's header and the
shared panel bar. The panel registration label is an accessible identity, not
an additional visible title. Compact shell density removes the outer inset
and rounding. Panel bars retain independent edge, icon/text, size, badge and
separator preferences, overflow menus and context menus. Drag a panel item
directly to reorder or transfer it. Enable `layout.user.resize` for live,
keyboard-accessible split resizing with the shared gutter grip; Escape cancels
a pointer resize, and Home or double-click restores the host track default.

## Build an editor layout

```ts
const frame = createFrame({layout: {user: {}}});
const parameters = frame.panels.register({
  id: 'parameters', label: 'Parameters', placement: {edge: 'right'},
}).controller;
const layers = frame.panels.register({
  id: 'layers', label: 'Layers',
}).controller;
parameters.registerItem({id: 'parameters.content', label: 'Parameters', component: ParametersView});
layers.registerItem({id: 'layers.content', label: 'Layers', component: LayersView});
parameters.open();
layers.open();
frame.placement.place({kind: 'panel', id: 'layers'}, {
  mode: 'reserved',
  target: {kind: 'node', id: frame.placement.nodeFor({kind: 'panel', id: 'parameters'})!},
  side: 'below',
});
frame.surfaces.docks.register({
  id: 'tools', label: 'Tools', component: ToolPalette,
  placement: {edge: 'left'},
});
frame.surfaces.menus.register({
  id: 'actions', label: 'Actions', placement: {edge: 'top'},
  items: [{id: 'save', type: 'action', label: 'Save', run: saveDocument}],
});
frame.captureLayoutDefaults();
```

Parameters and Layers occupy a vertical split on the right. Tools is independent content without a panel selector. The [live playground](../layouts/unified-layout.md) also supports custom movement and snapshot round trips.

For precise initial sizes, pass `layout.root` with a `LayoutNode`: workspace, surface, panelBar or split. A split has `axis: 'x' | 'y'` and tracks `{node, size: {px} | {weight}, min, max?}`. Exactly one workspace is required. Node IDs and surface placements must be unique. Repeated default placements on the same edge stack vertically on left/right and horizontally on top/bottom, preserving registration order. The owning track stores an optional `edgeGroup` marker so this behavior survives snapshot restore and intervening placements on other edges. Explicit relative movement leaves that default edge group. Unknown registrations are valid dormant references; they consume no visible space until registered. Alternatively use `layout.placements`, an ordered array of `{surface, edge}`. `root` and `placements` are mutually exclusive.

## Host operations and user requests

Host `place(surface, placement)` and `move(surface, placement)` validate structure and availability while bypassing gesture locks. Placement accepts an edge shorthand, a relative reserved destination, a typed attachment, floating bounds or `{mode:'parked'}`. `resize(nodeId, index, pixels)` changes a track's preferred pixels within its min/max. `resizeReset` restores its host default. `nodeFor(ref)` resolves a current reserved leaf.

User operations default to denied. Enable selected grants through `layout.user` or `frame.placement.configure({user})`: `move`, `resize`, `float`, `hide`, `close`, `moveItems` and `reorder`. Surface permissions can restrict a global grant. Availability and target acceptance apply to host operations too; restoring a snapshot never grants permission or enables a feature.

`request(operation)` is the user path. `apply(operation)` is the host path. `validate` and `preview` build the same candidate without mutation; pass `{source:'user'}` for a user preview. `can(action, nodeId?)` controls affordances. An operation can include `revision` to reject a stale preview. Denied operations return `{ok:false, code, reason}` and do not partially publish geometry.

Visibility belongs to the registered controller. Hide or close a presentation to retain its component state and preferred geometry. Unregistering and disposing are separate lifecycle operations. Attachments move with their anchor by reference; moving a panel gathers independently reserved selector rails into its local frame.

## Header and footer boundaries

The header, middle row and footer are sibling shell elements. The middle row contains the body and any protected side navigation. The title bar stays at the top and the status bar stays at the bottom. Neither accepts a surface beside it, above the title bar or below the status bar.

Docks, panels and menus can reserve a full-width lane below the title bar or above the status bar. These lanes live inside the body and span its full width, including the space above or below content panels. Protected shell navigation remains outside that body and cannot be flanked by a lane. Attaching to the workspace uses the workspace's own, potentially narrower rectangle.

Use an attached placement with `target: {kind: 'titleBar'}, edge: 'bottom', placement: 'outside'` or `target: {kind: 'statusBar'}, edge: 'top', placement: 'outside'`. Other edges and inside/overlay modes are rejected for these two anchors by API operations, previews and snapshot restore. Boundary lanes retain their surface identity, visibility and availability. Hiding a header or footer suppresses its lanes until it is shown again. Maximizing a panel temporarily uses the content area while retaining the saved lane placements.

`Below title bar` and `Above status bar` appear directly in surface movement menus and Customize Layout. Drag a surface to the top or bottom strip inside the content layout to use the same placements. Multiple lanes stack inward by placement order. Docks and menus use their measured content height; panels start with a 240px lane. Lane geometry is clamped to the available content height.

## Movement menus and dragging

Right-click a panel, dock or menu for its movement menu. The menu lists
each visible destination, followed by Left, Top, Right and Bottom. Docks have a
further choice under each direction: Split beside a region, Attach inside
content, Attach outside content, or Bound overlay. Unsupported destinations are
disabled by the same placement validator used for drag previews. Docks cannot
attach to other docks. Selector rails are additional typed attachment targets where available. The title and status bars offer the inward boundary placements described above for all three surface kinds.

Drag a panel by its selected-view header, or drag a dock or menu by its
noninteractive background. Panel items drag directly; there are no extra movement
icons or top-right destination chooser. A dock that is already attached keeps
its attachment behavior during dragging; use the menu to change that behavior.
Focus a surface and use the Context Menu key or Shift+F10 for keyboard access.
Navigation items support Alt+arrow keys for ordering.

Enable either movement method, both, or neither independently of action grants:

```ts
const frame = createFrame({
  layout: {
    user: {move: true, resize: true, moveItems: true, reorder: true},
    interactions: {drag: true, contextMenu: true},
  },
});
frame.placement.configure({interactions: {drag: false}}); // Menu only.
frame.placement.configure({interactions: {contextMenu: false}}); // Neither.
```

Omitted input methods default to enabled; omitted action grants still deny.
Partial interaction updates preserve the other method's current setting.
`placement.canInteract(method, action?, nodeId?)` combines these gates for host
affordances. Turning off a method cancels its in-progress gestures, and menu
execution rechecks current grants and the captured revision. These host policies
are not part of a layout snapshot.

## Drag source feedback

Shell movement uses a compact source card beside the pointer. Panels include
their visible item labels and icons; individual panel/navigation items use
their own identity. Destination highlights remain independent, so the source
card stays visible over invalid targets. A document-wide interaction shield
prevents background hover effects, tooltips, menus, control activation and
scrolling while the drag is active. Only Frame's explicit drop-target feedback
responds to the pointer; hit testing looks through the shield without sending
events to underlying controls. Text selection and native browser drags are
also blocked for the active pointer gesture and restored on completion,
Escape, blur, cancellation and unmount. Ordinary clicks and text selection
outside active dragging retain their normal behavior.

Configure `layout.dragPreview` initially or through `frame.placement.configure`:

```ts
frame.placement.configure({
  dragPreview: (source) => {
    if (source.kind === 'dock') {
      return {component: ToolDragPreview, props: {compact: true}};
    }
    return {label: source.label, icon: source.icon};
  },
});
```

The readonly `LayoutDragSource` identifies the source kind, ID, label, optional
icon, owning panel/bar IDs and visible panel items. Return undefined for the
default card, false to hide it, or a `LayoutDragPreview` with label/icon or a
Vue component and props. Custom components additionally receive `source` and
inherit the owning Frame's theme and injection context. They mount at drag
activation and unmount when the gesture ends. Keep previews presentational:
their wrapper is inert, ignores pointer events, and stays within shell bounds.
The callback resolves once per activated gesture. This policy and its transient
preview are excluded from snapshots; disabling the card still blocks selection.

The same lifecycle covers every content-movement path:

| Movement                                           | Preview                                          | Interaction isolation                                     |
| -------------------------------------------------- | ------------------------------------------------ | --------------------------------------------------------- |
| Panels, docks, menus and floating surfaces         | Label/icons through `layout.dragPreview`         | Shared pointer guard                                      |
| Panel bar and nav bar items                        | Item identity through the same callback          | Shared pointer guard                                      |
| Workspace document tabs                            | `kind: 'workspaceTab'`, with owning `paneId`     | Shared pointer guard; existing workspace move permissions |
| Bar separators                                     | Separator label                                  | Shared pointer guard                                      |
| `FrameReorderList` items                           | Existing `drag-preview` slot and selection count | Shared pointer guard; no Frame instance required          |
| Movable dialogs                                    | Dialog title or its `drag-preview` slot          | Shared pointer guard                                      |
| Layout and workspace dividers, dialog resize edges | Live geometry feedback                           | Shared pointer guard; Escape restores geometry            |

Workspace tabs use pointer dragging rather than depending on native browser
drag images. Same-Frame transfer, pinned ordering, destination validation and
retained tab content still go through the workspace controller. Background
hover remains blocked when crossing another Frame shell, and SVG icons are
valid item hit targets. Preview content is always inert and ignores pointer
events, including custom descendants.

## Snapshots and reset

```ts
const saved = frame.exportLayout();
const result = frame.restoreLayout(saved);
if (!result.ok) console.error(result.reason);
frame.resetLayout();
```

The version 2 Frame snapshot includes density and UI zoom, geometry and panel
presentation, item membership, selection, expansion and panel bars. Older full
snapshot versions are rejected before applying changes. Capture defaults after
completing host registrations with `captureLayoutDefaults()`. `resetLayout()`
restores those defaults. The host owns serialization, files, storage,
synchronization and credentials; Frame performs no persistence I/O.

For geometry alone, use `placement.exportSnapshot()`, `restore(data)`, `setDefault(data)` and `reset()`. The versioned geometry snapshot carries `root`, `attachments`, `floating` and `parked`. Unsupported versions, invalid bounds, duplicate placements and recursive attachment targets are rejected transactionally. Unknown surface references remain dormant. If floating is unavailable, a saved floating placement returns to a valid saved destination or parks.

See [panels](panels.md), [panel bars](panel-bars.md), [docks](docks.md) and [menus](navigation-bar.md) for their registration contracts.
