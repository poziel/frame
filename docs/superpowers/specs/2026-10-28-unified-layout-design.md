# Unified panels, docks, and navigation: design and migration

Implementation scope revision: after approval, the host explicitly waived all
backward compatibility and will migrate external applications personally. Legacy
facades, aliases, narrow-layout parity, legacy snapshot conversion and deferred
public-API removal are no longer implementation requirements. Sections describing
them below remain the historical audit, not tasks to implement. New layouts use
the recommended generic behavior and fixed user-layout defaults exclusively.

Status: approved; implemented with the breaking-migration scope revision above.
Audit baseline: clean detached checkout `40eae43`, 2026-10-28.
This document records the original design baseline. Subsequent host approval
authorized implementation and milestone commits, but no push or publishing.

## 1. Requirements and approach

The agreed direction is stable, host-named panels, arbitrary-content docks,
independent navigation bars, and one nested split tree for reserved shell space.
Hosts may keep layouts fixed or enable selected user operations. Identity,
registration, component state, availability, visibility, and placement are
distinct. Frame owns live shell state; hosts own persistence and domain resources.

Recommended approach: replace fixed shell geometry incrementally, retaining the
existing registration, commands, features, permissions, workspace, drag primitives,
and retained-content infrastructure. Legacy facades delegate to the new owners.
New applications declare no primary/secondary identities.

Alternatives considered:

| Approach                                                     | Assessment                                                                                 |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| Extend fixed left/right/bottom flags                         | Cannot represent arbitrary panels and corner ownership without competing state; reject.    |
| Add a separate layout controller beside the old controllers  | Easier initial demo, but creates synchronization and lifecycle ambiguity; reject.          |
| One placement authority with temporary compatibility facades | Recommended; more adapter work, but permits incremental verification and eventual removal. |

Recommendations below are design choices, not additional agreed requirements.
Floating is represented in the schema but delivered as a separately gated phase.
No native windows, cross-Frame movement, arbitrary dock nesting, navigation/view
conversion, persistence backend, or workspace document-model rewrite is proposed.

## 2. Current implementation audit

Paths in this document are repository-relative audit pointers.

| Owner                                                                           | Verified behavior and migration consequence                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `framework/frame.ts`                                                            | Class root coordinates focused services; `primarySidebar`, `secondarySidebar`, and `panel` expose shared presentation/view contracts. Public compatibility methods delegate to `ViewRegistry`. Keep root as coordinator.                                                                                                                                                                                        |
| `framework/views/viewRegistry.ts`                                               | Global view IDs, hierarchy, three region maps, selection repair, view command ownership, retained hosts, registration-token cleanup. `moveView` checks interaction flags even for host calls, detaches/inserts, repairs selection and opens destination. Generalize membership; explicitly preserve old host-call restrictions on old facade.                                                                   |
| `framework/views/shellViewContainer.ts`, `shellPresentation.ts`                 | Common availability, open/close/toggle and registration foundation exists. Extend it rather than duplicate it. `PanelDefinition` currently means a view definition, not a container. Avoid silently changing that exported meaning.                                                                                                                                                                             |
| `framework/layout/layout.ts`, `shellLayout.ts`                                  | Mutable reactive `Layout` preferences, feature-guarded writes, fixed geometry, paired sidebars, panel coverage, maximization, reset and Zen snapshots. Preferred sizes survive window clamps. Below 760px sidebars become overlays. No generic shell split tree or versioned layout export/restore exists here.                                                                                                 |
| `framework/views/{primaryViewBar,secondaryViewBar,panelViewBar}.ts`             | Primary selector visibility is independent of view visibility; secondary/panel selectors write view visibility. Side bars have independent positions; panel bar follows panel. Primary/secondary display and size locks reject controller changes, not just UI actions. Preserve this stronger legacy rule.                                                                                                     |
| `components/framework/FrameShell.vue`                                           | Fixed primary/workspace/secondary/panel rendering, measured bars and docks; content rendered through stable hosts and Teleports with ID keys and a parking area. Preserve these content roots while replacing destination geometry. Moving a Vue subtree between recursive split renderers alone would risk remounting.                                                                                         |
| `framework/layout/docks.ts`, `components/framework/DockRegion.vue`              | Nine string anchors; inside/outside/overlay, ordered entries, measurements and retained content. Outside sidebar attachments protect the sidebar/bar pair. Top/bottom lanes own corners. Crucially, hidden anchors convert non-overlay placement to outside and keep docks visible; hidden overlays hide. Disabled anchors suppress docks. Documentation's short hidden-anchor description omits this fallback. |
| `framework/views/navigationItems.ts`, `navigationBar.ts`                        | One independent action/link/dropdown/separator tree; root reorder, descendant uniqueness and ancestor activation guards. Collapse is retained separately from display. Generalize to bar registrations without changing semantics.                                                                                                                                                                              |
| `framework/layout/{pointerDrag,barDrag}.ts`, `framework/views/viewDrag.ts`      | Reusable pointer threshold (5px), preview/insertion, scroll/resize refresh, cancellation and click suppression exist. View registry also retains HTML drag handlers. Neither is the proposed generic surface placement transaction.                                                                                                                                                                             |
| `framework/workspace/`                                                          | Existing document-pane split tree, tabs, transaction revisions and retained content. Keep it encapsulated beneath one shell workspace leaf; it is not a competing shell placement store.                                                                                                                                                                                                                        |
| `framework/commands/{builtinCommands,shellCommandBindings,resourceCommands}.ts` | Built-in IDs, command bindings and generated view commands are already centralized. Extend dynamic feature resolution and aliases. Do not generate commands in renderers.                                                                                                                                                                                                                                       |
| `index.ts`                                                                      | Exports legacy definitions, controllers, geometry helpers and visual components. These are compatibility obligations, including direct component consumers.                                                                                                                                                                                                                                                     |

Existing tests cover much of the behavior: `sidebar-parity`, `panel-state`,
`panel-docking`, `panel-maximize`, `view-bar*`, `view-drag`, `pointer-drag`,
`bar-drag`, `docks`, `navigation-items`, `layout*` and browser fixtures.
They are useful characterization tests, not evidence that the proposed model
already works.

Docs examples live in `packages/docs/src/layouts/` and `examples/DockPlayground.vue`
plus fixture/consumer sources under `tests/`. Documentation drift: `docs/README.md`
still calls `.use(feature)` unimplemented, while the module installer and editor
descriptor are implemented, as `docs/reference/packages.md` correctly states.
Correct that in the documentation migration, separately from layout claims.

Known external consumers inspected read-only:

- Pixen `src/App.vue` registers primary views and a nonmovable matrix bottom view,
  locks primary selector display/size, and coordinates selector visibility with
  `layout.panelVisible`. `StructureList.vue` and `TimelineMatrix.vue` read legacy
  visibility/selection fields. This is behavioral migration work, not just imports.
- Reflet `ui/App.vue` uses `registerNavigationItem`, commands and status APIs;
  retain the singleton navigation facade until explicit migration.
- Frame Native example source search found no matching sidebar/layout calls in
  the searched TS/Vue files; generated bundles were excluded from conclusions.
  It still requires built-package compatibility checks; this is not an exhaustive
  audit of consumers outside the available checkouts.

## 3. Domain and ownership

| Concept        | Owner and semantics                                                                                                                     |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Panel          | Registered container with host ID/label, ordered view roots, one selected root, optional grouped sections, bars and presentation state. |
| Panel view bar | Panel-local registration with stable ID; selects the panel's views. No separate content controller.                                     |
| Dock           | Registered arbitrary Vue content; either independent or explicitly attached. No required selector.                                      |
| Navigation bar | Registered item tree and presentation; actions remain actions.                                                                          |
| Layout node    | Stable split/leaf ID with geometry and references only.                                                                                 |
| Workspace      | Exactly one mandatory shell leaf, containing the existing workspace subsystem.                                                          |
| Attachment     | One dock's placement relative to a typed stable anchor; separate from reserved shell leaves.                                            |

Use typed references `{kind, id}`; IDs are unique within each kind per Frame.
Node IDs are unique across a snapshot. View IDs remain Frame-wide unique.
Bar IDs are unique within their owning panel; anchor references include panel ID.
Recommended extension: a panel view bar can have a reserved presentation leaf
referencing `{kind: 'panelViewBar', panelId, id}`. It stays owned by its panel,
sharing selection, with no independent content controller. A bar is either local
to its panel or placed once in the tree. This preserves full-height rails even
when sidebar content participates in a shorter split.
Registration tokens prevent old disposers from removing replacements.

Extend `framework/layout/` for placement state, validation, geometry and snapshots;
`framework/views/` for panel/view/bar registries; `components/framework/` for tree,
panel, bar, sash, previews and retained hosts. Shared theme tokens stay in
`themes/`. Optional modules only contribute explicit views; Core imports none.
Use focused classes, one per file; root Frame exposes their public coordination.

### Invariants

1. Exactly one workspace leaf; no cycle, duplicate node or duplicate surface
   placement. Every registered surface has at most one placement: reserved,
   attached (docks only), floating, or parked. Unplaced registrations are legal.
2. A split has at least two children after normalization. Remove empty branches,
   promote sole children, retain surviving node IDs. Do not flatten multi-child
   splits automatically: that can change sizing and future insertion behavior.
3. Hiding/unavailability changes effective geometry, not intended tree membership
   or preferred sizes. Missing registrations are dormant references, not content.
4. A mutation validates a candidate and commits once or changes nothing, including
   selection, focus plan, commands and attachment associations.
5. Feature availability gates presentation and operations; enable does not open.
   Disabling closes requested presentation, retains placement/selection, and
   suppresses dependent bars/attachments. Restore cannot re-enable features.
6. Moving/hiding/orienting/restoring never changes registration tokens or content
   mount keys. Unregister/dispose explicitly ends presentation lifetime.

### Split geometry and insertion

`axis: 'x'` arranges left-to-right; `axis: 'y'` top-to-bottom. Each child track has
preferred pixels or positive weight, minimum and optional maximum pixels. Cross
axis minima aggregate by maximum; main axis minima sum including separators.
Workspace defaults to flexible weight; bars default to intrinsic thickness.
Pointer and keyboard resizing use the same solver, update adjacent tracks and
retain valid preferred dimensions. Home resets to host track defaults.

Shrink preferred allocations toward minima deterministically and distribute
remaining flexible space by weight, with rounding remainder assigned in child
order. If minima cannot fit, expose scrollable reserved content at minimum sizes;
do not silently hide panels or convert them to floating surfaces. This new default
differs from legacy narrow sidebars, whose adapter retains the 760px responsive
overlay policy. The responsive projection references the same placement state.

Edge convenience configuration compiles to the tree once. Process edges in
declared placement-array order; first insertion wraps the current root at the
application boundary. Later insertion on that occupied edge appends to its
identified generated edge-group: left/right groups use `y`, top/bottom use `x`.
Persist `edgeGroups`, a map from edge to generated group node ID. Validate its
axis/reference and clear an entry atomically when restructuring removes or
repurposes that group. Keep the group node ID as insertion target; after restructuring,
if that group no longer exists, an edge request wraps the root again. Relative
placement is recommended once a layout has been customized.

Relative before/after/above/below inserts adjacent to a leaf or split node. Reuse
its parent only when axes match; otherwise wrap target and source in a new split.
Remove source before insertion; reject targeting self/descendants. Application
boundary placement wraps the complete reserved root. A public “span application
width” action relocates the surface to a top/bottom root split; no coverage flags.

Corner ownership is explicit:

```text
Bottom spans width: Y[X[Explorer, Workspace], Output]
Left spans height:  X[Explorer, Y[Workspace, Output]]
Photoshop:         Y[MainNav, X[Tools, Workspace, Y[Parameters, Layers]]]
```

Title/menu/status chrome stays outside the reserved root initially. “Application
boundary” means the shell content rectangle below title/menu and above status;
it does not include native chrome. Status remains a supported attachment anchor.
Banner/centered workspace are workspace decorations. Maximization and Zen are
temporary projections over saved placement, not destructive tree rewrites.

## 4. Panels, views, and bars

Recommended v1: multiple bars mirror the same ordered root-view collection and
same selection. Each has independent display, size, edge, visibility, badges,
item-hidden preferences and local separators. No filtering/assignment API yet.
Reordering a view changes panel order for all bars; separators remain local,
anchored before a view ID (or end). A departing anchor view moves its separators
to the next surviving item, then end. Bars cannot host independent selections.

New bar item hiding affects selector visibility only. View visibility and
availability are explicit separate view operations. Hidden items can still be
opened by command/API. Bar placement defaults to a local edge on its panel frame;
orientation follows that edge, independent of panel location. Default top bar.
Clicking the active item selects without closing by default; explicit
`activation: 'select-or-toggle'` supports legacy vertical rail behavior.

Panel presentation has `contentVisible` and per-bar `visibleWhenClosed` (default
false). A legacy vertical rail sets the latter true, preserving access while
content is closed. Hiding all bars leaves content untouched. No implicit view
creation or selection controller per bar.

Legacy rail example: `X[PrimaryBar, Y[X[PrimaryContent, Workspace,
SecondaryContent], Output], SecondaryBar]` preserves both rails while Output
spans sidebar content. Bar leaves are explicitly linked to panel identity.
Whole-panel movement atomically gathers its external bars, removes those leaves,
and moves them into the destination panel frame at their configured physical
edges; no bar is left behind. Legacy alignment transforms can place the mapped
bars back into external rail leaves. Local/external placement is authoritative
tree/presentation data, not a parallel geometry store. Attached docks continue
to resolve typed panel/bar anchors. Legacy outside attachments resolve the
protected panel-plus-rail envelope through the compatibility anchor resolver.

`open(viewId?)` selects/reveals an available view, expands ancestors and opens
content. `select` changes selection without opening; unavailable/unknown IDs fail.
Closing content preserves selection; hiding selected view selects next visible
available sibling, then previous, otherwise null. Empty panels remain registered
with an accessible placeholder when open.

Move-view is distinct from move-panel. Specify destination panel, optional parent
group and `before` sibling; invalid targets fail rather than silently append.
Default append and activate/reveal destination; option `activate: false` preserves
destination selection. Move a group with descendants atomically; reject cycles.
View availability and hidden/collapsed state follow the view. Source repairs
selection next/previous; empty source stays registered, with unchanged open state.
Generated command identity remains stable; feature resolver follows membership.
View cleanup still removes its original registration after moves.

Panel removal defaults to reject while it owns views. Explicit `parkViews` removes
membership, preserving views/commands/content in parking; commands become disabled
until reassignment. Explicit `moveViewsTo` transfers before removal. Attached docks
become unresolved/parked, never disposed or silently moved. Panel cleanup uses the
safe parking policy; explicit removal can use stricter rejection. Frame disposal
releases Frame-owned presentation, not caller backend resources.

## 5. Docks, attachment frames and floating

Targets: workspace, panel, panel view bar, navigation bar, status bar. No dock-to-
dock target, arbitrary view target or recursive attachment graph in v1. Validate
cycles/self-reference even when decoding snapshots; reject duplicate placement.

- Inside reserves space in target content; for panels this excludes selector bars.
- Outside reserves adjacent space around target frame; for panels includes bars.
- Overlay reserves nothing and is clipped to target content; never a free window.
- Bar anchors use their complete bar box. Workspace excludes outer decorations.

Attachment lanes use top/bottom corner ownership, then left/right in the remainder.
Sort same-lane entries by numeric order, then stable ID; order increases from
outer edge toward content. Explicit dimensions can intentionally shorten a lane.
Physical edges stay physical when owner moves. An attached surface cannot also
appear in the reserved tree. Detach requires an explicit next placement or parks
the dock; reattach atomically replaces placement, preserving registration/state.

New default anchor-loss policy is `hide`: hidden anchor suppresses attachment;
disabled/missing/unregistered anchor suppresses it as well. Keep reference and
report reason through `resolve`. Late registration reactivates when visible and
available. Never select another anchor by position. Legacy `collapsed-outside`
preserves current non-overlay fallback and sidebar/bar protected pairs; overlay
still hides. This policy is limited to compatibility aliases, not automatic
retargeting of arbitrary missing anchors.

Floating is a separate placement union, initially disabled. Recommended first
delivery: panels, standalone docks and navigation bars can float within the owning
shell overlay boundary; attached docks must explicitly detach first. No native
windows, cross-shell moves, or workspace floating. Store logical CSS-pixel bounds,
z-order and a return placement. Clamp restored bounds to current boundary with a
reachable title/drag handle; if smaller than minima, boundary wins and content
scrolls. Floating permission is independent of moving/resizing. Bounded overlays
remain usable without enabling floating. Deliver only if its phase is approved.

## 6. Proposed contracts

All identifiers and examples below are proposed, not runnable current APIs.
Declaration excerpts define the key discriminants; existing view/component,
feature, reactive-ref and disposer contracts remain in use.

```ts
type SurfaceRef =
  | {kind: 'panel'; id: string}
  | {kind: 'dock'; id: string}
  | {kind: 'navigationBar'; id: string};

type AnchorRef =
  | {kind: 'workspace'}
  | {kind: 'panel'; id: string}
  | {kind: 'panelViewBar'; panelId: string; id: string}
  | {kind: 'navigationBar'; id: string}
  | {kind: 'statusBar'};

type LayoutNode =
  | {id: string; kind: 'workspace'}
  | {id: string; kind: 'surface'; surface: SurfaceRef}
  | {id: string; kind: 'panelViewBar'; panelId: string; barId: string}
  | {id: string; kind: 'split'; axis: 'x' | 'y'; children: LayoutTrack[]};

interface LayoutTrack {

  /** Referenced subtree; content registrations live elsewhere. */
  node: LayoutNode;

  /** Preferred allocation, retained when the viewport clamps it. */
  size: {px: number} | {weight: number};

  /** Lower allocation bound in logical CSS pixels. */
  min: number;

  /** Optional upper allocation bound. */
  max?: number;
}

type ReservedPlacement = {
  mode: 'reserved';
  target: {kind: 'boundary'} | {kind: 'node'; id: string};
  side: 'before' | 'after' | 'above' | 'below';
};

type PlacementRequest =
  | ReservedPlacement
  | {mode: 'edge'; edge: 'left' | 'right' | 'top' | 'bottom'}
  | {mode: 'attached'; target: AnchorRef;
      edge: 'left' | 'right' | 'top' | 'bottom';
      placement: 'inside' | 'outside' | 'overlay'; order?: number}
  | {mode: 'floating'; bounds: {x: number; y: number;
      width: number; height: number}}
  | {mode: 'parked'};

type LayoutAction = 'move' | 'resize' | 'float' | 'hide' | 'close'
  | 'moveViews' | 'reorder';

type OperationResult =
  | {ok: true; revision: number}
  | {ok: false; code: 'unknown-id' | 'unavailable' | 'permission-denied'
      | 'target-rejected' | 'invalid-layout' | 'stale' | 'disposed';
      reason: string};
```

Registration surfaces: proposed `frame.panels.register({id, label, bars?,
permissions?, acceptsViews?})`, `frame.navigationBars.register({id, label,
items?, presentation?, permissions?})`; `frame.docks.register` gains a new
definition variant with explicit placement. All return a callable disposer with
an attached readonly `controller` property (existing plain-disposer contracts
remain callable). `get(id)` returns controller or undefined. Panel registration
creates a default bar `main` unless `bars: []`; no view is created.

Panel controller exposes readonly refs `views`, `selectedViewId`, `visible`,
`available`; `registerView`, `open`, `select`, `close`, `toggle`, `setViewVisible`,
`setViewAvailable`, `setAvailable`, `enable`, `disable`, `move`, and `bars` registry.
Bar controller exposes presentation setters, item preferences and separators.
Navigation controller retains existing item APIs scoped to its bar. Dock
controller retains existing display/appearance/update controls. All controllers
delegate placement to the same authority; they store no second geometry.

Proposed root layout operations on the existing `frame.layout`:

| Method                                                   | Contract                                                                           |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `validate(operation, {source})`                          | Pure shared validation; returns result plus valid candidate preview.               |
| `apply(operation)`                                       | Trusted host operation; atomic, validates current revision/availability/structure. |
| `request(operation)`                                     | User operation; same validator plus interaction permissions; commands/UI use this. |
| `move(surface, placement)`                               | Host convenience over apply; attached variant accepts dock refs only.              |
| `moveView(id, {panelId, parentId?, before?, activate?})` | Host transfer; user counterpart is a request operation.                            |
| `exportSnapshot()` / `restore(snapshot)`                 | Serializable validated snapshot and transactional restore report.                  |
| `reset()` / `setDefault(snapshot)`                       | Restore or explicitly replace host default; no persistence side effect.            |
| `setCustomizeMode(boolean)`                              | Enables interaction affordances under existing policy; grants no extra rights.     |

Operation discriminants cover moveSurface, resizeSplit, setVisibility,
closePresentation, moveView, reorderView, reorderNavigationItem, reorderSeparator,
and detachDock. `apply` and `request` share candidate construction and commit;
there is no public caller-supplied flag to make a user request trusted.

### Policies

`FrameOptions.layout` gains `{root?, placements?, user?: Partial<Record<
LayoutAction, boolean>>, floating?: boolean}`. `root` and edge `placements` are
mutually exclusive. Surface definitions accept restrictive user overrides and
target acceptance constraints. Default all seven user permissions false. Once a
global action is true, omitted surface policy inherits true; explicit false
restricts it. Acceptance supports typed source kinds and allowed split/attach
operations; domain callbacks stay outside serialized snapshots.

Compatibility exception: absent an explicit new `layout.user` policy, legacy
view operations inherit their existing `interaction.dragging/region` flags and
per-view restrictions, scoped to legacy memberships and legacy entry points.
They do not require the new default-false grant and do not grant whole-surface
movement. Supplying `layout.user` explicitly makes its relevant action grants
authoritative for UI requests, including legacy controls. Old host `moveView`
continues enforcing its historical flags through its compatibility validator.
New host APIs bypass interaction flags as specified below. New registrations
always use the new default-false policy; snapshot restore cannot grant rights.

User operation = global permission AND source permission AND applicable view/item
permission AND target acceptance/permission AND availability AND structural
validity. Moving views requires source and destination panel consent. Reordering
requires bar and item consent. Trusted host operations bypass interaction locks,
but respect availability, structural constraints and target acceptance. Legacy
display/size locks remain hard constraints on their adapters.

Hide toggles requested visibility. Close ends the current presentation, preserving
registration; panels close content, navigation/docks close their presentation.
Neither disposes resources. Separate permissions allow different UI entry points;
hosts should disable both if users must always see a surface. Focus returns to
the initiating control or nearest surviving shell control when content disappears.

## 7. Proposed host examples

These examples use the proposed options/operations above. Components are imported
host-owned Vue components; examples omit ordinary registration cleanup collection.

```ts
// 1. Fixed: all user actions disabled by default.
const fixed = new Frame({layout: {placements: [
  {surface: {kind: 'panel', id: 'explorer'}, edge: 'left'},
]}});
fixed.panels.register({id: 'explorer', label: 'Explorer'});
fixed.panels.get('explorer')!.registerView({
  id: 'files', label: 'Files', component: Files,
});

// 2. Customizable: globally enable only these actions.
const editable = new Frame({layout: {user: {
  move: true, resize: true, hide: true, close: true,
  moveViews: true, reorder: true, float: false,
}}});
editable.panels.register({id: 'layers', label: 'Layers',
  permissions: {close: false}});
editable.layout.setCustomizeMode(true);

// 3. Photoshop: equivalent to the tree in section 3.
const photo = new Frame({layout: {placements: [
  {surface: {kind: 'dock', id: 'tools'}, edge: 'left'},
  {surface: {kind: 'panel', id: 'parameters'}, edge: 'right'},
  {surface: {kind: 'panel', id: 'layers'}, edge: 'right'},
  {surface: {kind: 'navigationBar', id: 'main'}, edge: 'top'},
]}});
photo.docks.register({id: 'tools', label: 'Tools', component: Tools});
photo.panels.register({id: 'parameters', label: 'Parameters'});
photo.panels.register({id: 'layers', label: 'Layers'});
photo.navigationBars.register({id: 'main', label: 'Main', items: []});
// Register appropriate views in each panel; Tools needs no view bar.

// 4. Additional right panels stack by default; explicit x arrangement:
const parametersNode = photo.layout.nodeFor({kind: 'panel', id: 'parameters'});
if (parametersNode) {
  photo.layout.move({kind: 'panel', id: 'layers'}, {
    mode: 'reserved', target: {kind: 'node', id: parametersNode},
    side: 'after',
  });
}

// 5. A dock follows named Layers, including moves to another edge.
photo.docks.register({id: 'layer-controls', label: 'Layer controls',
  component: LayerControls, placement: {
    mode: 'attached', target: {kind: 'panel', id: 'layers'},
    edge: 'bottom', placement: 'inside',
  }});

// 6. Multiple navigation bars retain independent trees/state.
photo.navigationBars.register({id: 'documents', label: 'Documents', items: [
  {id: 'open', type: 'action', label: 'Open', run: openDocument},
]});
photo.layout.move({kind: 'navigationBar', id: 'documents'}, {
  mode: 'edge', edge: 'bottom',
});
```

For runnable implementation examples, expose `layout.nodeFor(surface)` returning
the current node ID or undefined; example 4 must resolve it before applying.
The placement-array schema is `{surface: SurfaceRef, edge, size?, min?, max?}`.
Pending initial references reserve no space until registration. Host panel IDs
carry no positional meaning. `layout.root` exposes a readonly tree; hosts use
operations rather than mutating children arrays.

Navigation orientation defaults to auto: top/bottom horizontal, left/right
vertical; explicit relative placement derives from the allocated track, with an
optional explicit orientation override. Floating retains last orientation.
Labels/order/active callbacks/collapse survive orientation changes. Justification
becomes start/center/end along the main axis; legacy left/right map to start/end.
Dropdown opening direction adapts to bounds. Reuse bar buttons, overflow,
separators and roving focus, preserving navigation links/action semantics.

## 8. Drag compatibility and transactions

| Source                          | Reserved leaf/split edge | Application edge     | Supported anchor              | Panel item gap                              | Nav root gap             |
| ------------------------------- | ------------------------ | -------------------- | ----------------------------- | ------------------------------------------- | ------------------------ |
| Entire panel                    | Split/move               | Move                 | Reject                        | Reject                                      | Reject                   |
| Independent dock                | Split/move               | Move                 | Attach inside/outside/overlay | Reject                                      | Reject                   |
| Attached dock                   | Explicit detach+split    | Explicit detach+move | Reattach                      | Reject                                      | Reject                   |
| Navigation bar                  | Split/move               | Move                 | Reject                        | Reject                                      | Reject                   |
| Panel root/group/child view     | Reject                   | Reject               | Reject                        | Reorder or explicit transfer to panel/group | Reject                   |
| View-bar separator              | Reject                   | Reject               | Reject                        | Same bar only                               | Reject                   |
| Navigation root item/separator  | Reject                   | Reject               | Reject                        | Reject                                      | Same navigation bar only |
| Workspace leaf, nested nav item | Reject                   | Reject               | Reject                        | Reject                                      | Reject                   |

View-to-panel transfer uses a labeled content target, distinct from a split edge.
An item gap in another panel means transfer; same-panel means reorder. No
navigation item transfer between bars in v1; explicit unregister/re-register or a
future typed transfer API is separate scope. All omitted source/target pairs fail.

Extend PointerDrag/BarDrag/ViewDrag around a shared operation validator. Explicit
surface handles, 5px threshold and pointer capture avoid native document drag and
text selection without blocking content interactions before activation. Disable
legacy HTML cross-Frame drag acceptance using instance token validation; retain
old entry points as guarded adapters until removal.

Target precedence: explicit attachment handle zone, explicit item gap, surface
split zone, application boundary zone. Within a class choose deepest target,
then stable ID. Only show zones compatible with the drag source; never interpret
one zone as both attach and split. Preview the exact candidate geometry and
operation label; an invalid higher-priority explicit target shows denial rather
than silently selecting a different operation behind it.

Drag captures instance/registration tokens and revision. Revalidate on commit
against current permissions, targets and registrations; stale candidates are
rebuilt and validated or rejected without partial mutation. Escape, pointercancel,
blur, source/target removal and Frame disposal cancel and remove listeners,
previews/cursor state and click suppression. Scroll/resize/zoom refresh hit tests;
convert viewport coordinates once to shell-local CSS pixels using actual bounds
and scale. Portals use the owning clipped overlay host and theme scope.

Keyboard move commands open the same destination/operation picker and use
`request`; item menus provide earlier/later and transfer, surface menus provide
edges/splits/attachments and optional float, sashes offer arrow resizing. Announce
result or denial, retain focus by stable registration/item identity after moves,
and restore focus to the source handle after cancellation. No cross-Frame query
selectors for focus restoration; maintain instance-scoped host references.

## 9. Snapshot and lifetime

Proposed `LayoutSnapshotV1`: `{version: 1, root, edgeGroups, surfaces, attachments, floating,
views, bars, navigation}`. All fields are JSON data. Surface records contain typed
references, requested visibility, preferred sizes and return placement; view
records contain ID, panel/group membership, order, selection and hidden/collapsed
state; bar records contain ID, presentation preferences, local item overrides and
serializable user-created separators; navigation records contain bar ID and root
item order/preferences. Registrations, components, labels/getters, callbacks,
adapters, feature availability and permission grants are excluded. Host-registered
separators cannot be deleted by restore. Workspace pane/tab content and domain
history remain under their existing subsystem, not duplicated here.

Reject unknown versions, cycles, duplicate placement, nonfinite/out-of-range
geometry, invalid kinds, invalid selections and excessive depth/node counts
(recommended limits 64/4096). Validate external data as unknown. Structural failure
rejects the entire restore with diagnostics; never partially apply a corrupt file.
Unavailable capabilities remain dormant; restore never creates features/content.

Unknown IDs are retained as dormant references and consume zero space. Late
registration activates only if constraints/availability allow; otherwise leave
parked with diagnostics. Removed registration generations cannot inherit pending
gesture tokens. Restore before/after registration produces the same placement for
the same host configuration. Constraints are reapplied on every registration.

Merge rule: validated restored placements win for matching IDs; new host-default
surfaces are appended in host declaration order using their default edge/relative
placement. Missing restored targets remain dormant, never opportunistically
redirected. Current host hard constraints and availability win; incompatible
placements park and report, while revoked user movement permission alone does not
invalidate a structurally legal saved placement. User permissions are never
restored. `reset` drops dormant restored entries and reapplies the captured host
default, preserving current registrations and domain state. Default changes after
startup require explicit `setDefault`.

Attach/floating records are mutually exclusive with tree leaves. Validate current
floating support; when absent, use a valid saved return placement or park with a
diagnostic. Clamp viewport bounds only in effective geometry; preserve preferred
bounds. Zen/maximize/customize/drag transient state is not persisted; export the
underlying arrangement. `restore` cancels active gestures/pending mutations,
commits once and reconciles retained hosts. Registering once and restoring many
times must keep the component instance and subscriptions stable.

Frame disposal cancels gestures and pending operations, clears registries,
subscriptions, measurements, owned commands and retained hosts. Dock attachment
does not transfer the dock's registration ownership to its panel. Host services,
documents and backend connections require their own explicit cleanup.

## 10. Legacy mapping and compatibility boundary

Compatibility IDs are reserved internal defaults only: `legacy.primary`,
`legacy.secondary`, `legacy.panel`, `legacy.navigation`; bar `main` per panel.
Do not export them as requirements for new applications. Lazily create compatible
defaults when legacy options/API use demands them; legacy no-option FrameShell
must preserve its existing shell defaults during the compatibility period.

| Legacy contract/field family                                                                                                                                        | Proposed destination / preservation rule                                                                                                                                                                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `registerSidePanel`, `registerSecondaryTab`, `registerBottomTab`; `registerView(def, region)`; `registerMenu`                                                       | Generic view registry membership in mapped panel. Existing disposer semantics retained.                                                                                                                                                               |
| `sidePanels`, `secondaryTabs`, `bottomTabs`, region readers and `state.activeSidePanel/activeSecondaryTab/activeBottomTab`                                          | Computed facade of mapped panel membership/selection, with setters routed through commands where currently supported.                                                                                                                                 |
| `open/close/toggleSidePanel`, secondary/bottom counterparts; `selectSideView`, `selectSecondaryView`, bottom selection                                              | Mapped panel presentation and selection, preserving existing toggle/open semantics.                                                                                                                                                                   |
| `openView`, `setViewVisible`, hierarchy/collapse/size accessors, `getViewCommand`                                                                                   | Same global view registry keyed by view ID; owning panel resolved at call time.                                                                                                                                                                       |
| `moveView(id, region, before?, parentId?)`, `canMoveView`, `viewKey`, `dragView/dropView`, interaction dragging/region flags                                        | Adapter builds move/reorder request with legacy restrictions; new trusted host API is separate.                                                                                                                                                       |
| `primarySidebar`, `secondarySidebar`, `panel` shared presentation methods                                                                                           | Generic panel controller facade; old `panel` placement helpers retained.                                                                                                                                                                              |
| `primaryViewBar`, `secondaryViewBar`, `panelViewBar` options and setters                                                                                            | Mapped panel bar; defaults, hidden lists, badges, separators, size/display locks and reset preserved. Primary hidden remains selector-only; secondary/panel hidden delegates to view visibility.                                                      |
| `showInRail`, view `visible`, `draggable`, `movable`, `children`, actions/header/slots                                                                              | Selector preference, view visibility, user move/reorder restrictions and existing view content contract respectively. Preserve old stronger host restrictions through old methods.                                                                    |
| `panel.position`, `panelPosition`, `setPosition`                                                                                                                    | Move mapped panel via tree transform; preserve last dimensions per axis.                                                                                                                                                                              |
| `panel.alignment`, `panelAlignment`, `setAlignment`                                                                                                                 | Hierarchy transform: center excludes both sidebar frames; left/right include the physical named side's content; justify includes both. Legacy full-height rails remain protected. Reject on vertical panel as today.                                  |
| `primarySide`, `movePrimarySide`, secondary `moveSide`                                                                                                              | Atomic swap of mapped sidebar frame subtrees; includes bars/attached docks; no new public paired-panel concept.                                                                                                                                       |
| `primaryWidth`, `secondaryWidth`, `panelWidth`, `panelHeight`                                                                                                       | Preferred track dimensions plus legacy last-axis preferences.                                                                                                                                                                                         |
| `primarySidebarVisible`, `secondarySidebarVisible`, `panelVisible`, mirrored state visibility                                                                       | Mapped requested content visibility; feature guard semantics preserved.                                                                                                                                                                               |
| `*ViewBarVisible`, `*ViewBarPosition`, `*ViewBarSize`, `*ViewBarDisplay`                                                                                            | Mapped bar preferences; default vertical bars can remain visible when content closed. Hidden position maps to visible false plus saved position.                                                                                                      |
| `maximizedRegion: secondary/bottom`                                                                                                                                 | Transient maximize target ref, with protected legacy rails.                                                                                                                                                                                           |
| `navigationBar` option/controller; `registerNavigationItem`                                                                                                         | Singleton facade over legacy navigation registration. All existing position/display/size/collapse/hidden/badge/separator/justification fields retained.                                                                                               |
| `navigation` / `navigationVisible`, Back/Forward                                                                                                                    | Existing history service/title controls; never repurposed as navigation-bar visibility.                                                                                                                                                               |
| Dock anchors `primarySidebar`, `secondarySidebar`, `panel`                                                                                                          | Typed mapped panel anchors, compatibility collapsed-outside policy.                                                                                                                                                                                   |
| Dock anchors `primaryViewBar`, `secondaryViewBar`, `panelViewBar`                                                                                                   | Typed mapped panel/main-bar anchors; preserve fallback to protected parent frame when hidden.                                                                                                                                                         |
| Dock anchors `workspace`, `navigationBar`, `statusBar`                                                                                                              | Workspace, mapped navigation ID, status typed anchors.                                                                                                                                                                                                |
| Dock `edge`, `placement`, `order`, width/height, visible, appearance/padding, update/resolve/measure/host methods                                                   | Attachment record, preferred sizes and existing registration/presentation. Keep immutable snapshot and exact-registration cleanup; measurement methods delegate to new geometry projection.                                                           |
| `menuBarVisible`, `statusBarVisible`, manage/toolbar fields                                                                                                         | Existing chrome controller preferences; outside shell split tree.                                                                                                                                                                                     |
| `bannerVisible/Alignment/Height`                                                                                                                                    | Workspace decoration geometry; same coverage projection for compatibility. No banner-as-panel conversion.                                                                                                                                             |
| `density`, `quickInputPosition`, `centered`, `centeredRatio`, `zenMode`                                                                                             | Existing presentation/overlay/workspace preferences; retained, not competing placement.                                                                                                                                                               |
| `defaultLayout`, `LayoutState`, exported geometry helpers                                                                                                           | Preserve legacy plain-data calculations as deprecated utilities; live facade derives from authoritative placement. Never use them as a second live geometry engine.                                                                                   |
| Feature IDs `primarySidebar`, `secondarySidebar`, `panel`; their three bar IDs; `navigationBar`                                                                     | Aliases to mapped surface/bar availability. New dynamic keys allocated by registry using typed ref lookup, not host string concatenation. Bar depends on panel; explicit bar restrictions survive parent enable.                                      |
| Other built-in IDs: menu/status/navigation/settings/notifications/banner/theme/workspace/shell and existing keybindings                                             | Existing feature ownership unchanged. Dynamic surfaces additionally depend on shell availability.                                                                                                                                                     |
| `frame.sidebar.*`, `frame.secondary.*`, `frame.panel.*` including maximize                                                                                          | Alias to typed mapped-panel operations; retain shortcuts and enabled-state rules.                                                                                                                                                                     |
| `frame.layout.primary.{left,right}`, `frame.layout.panel.{alignment}`, `frame.layout.panel.position.{edge}`, `frame.layout.{visibilityKey}`                         | Alias to adapter transforms/preferences, with existing feature ownership.                                                                                                                                                                             |
| `frame.{primaryViewBar,secondaryViewBar,panelViewBar,menuBar,navigationBar}.{action/display/size/position}` families                                                | Same command IDs delegate to mapped controllers; keep valid existing combinations only.                                                                                                                                                               |
| `frame.side.<id>`, `frame.tab.<id>`, `frame.secondary.<id>`, `frame.view.<id>`                                                                                      | Retain generated ID for lifetime of existing registration; new views use ID-independent command lookup and dynamic feature ownership.                                                                                                                 |
| `frame.layout.customize/reset`, Zen/density/banner/quick/centering/fullscreen commands                                                                              | Existing behavior routed through new placement reset/projection; layout reset command still exits fullscreen while instance reset does not.                                                                                                           |
| `FrameShell`, `DockRegion`, `ViewBar`, `PanelViewBar`, `SidePanel`, `BottomPanel`, `PanelSections`, `PanelActions`, `LayoutCustomizer`, drag overlays and shell CSS | FrameShell uses recursive layout renderer plus retained hosts; shared generic panel/bar renderers. Public standalone component props/events remain adapters or unchanged wrappers until an approved major boundary. Preserve `@frame/core/style.css`. |

This table covers audited affected families; phase 0 generates a symbol/command/
field inventory from current exports, definitions and usages and checks every
member against it. The inventory is a removal gate, avoiding accidental omissions
from family-level migration planning.

There is no audited public persisted-layout format to automatically migrate.
For hosts that saved plain `LayoutState`, provide explicit
`migrateLegacyLayout({layout, viewState?, bars?, navigation?, docks?})` returning
a snapshot and diagnostics. Without optional state, retain current registrations
and host defaults; do not invent omitted selection/order. Parse allowlisted fields
only, map all LayoutState fields above, preserve dock IDs, bar overrides and view
membership, and generate deterministic node IDs. Cover all primary-side/panel-edge/
alignment combinations, narrow projection and protected rails with golden tests.
Do not read localStorage or guess a host's storage keys.

Adapter lifetime: additive release keeps all audited old contracts and no runtime
deprecation spam. Remove implementation-specific paths once rendering is migrated;
retain public wrappers until a separately approved major release, completed Docs,
Pixen/Reflet/native consumers, passing compatibility inventory and migration guide.
No date or implicit removal is approved here. Nonrepresentable new layouts return
documented lossy legacy reads; legacy transforms operate only on mapped surfaces,
preserve unrelated surfaces, and return a denial if hard constraints prevent the
requested arrangement. Never silently discard new surfaces to make old flags fit.

## 11. Phases and completion gates

Snapshot data types/validation start early because transaction validation depends
on them; public restore remains later. Retained rendering precedes interaction.

| Phase                                | Affected areas / prerequisite                                                                                                               | Gate and checks                                                                                                                                                                                                                                              |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0. Characterize                      | View/layout/bar/dock/feature/command tests, exports and consumer inventory; no behavior change                                              | Exact API/command/field list, hidden-anchor fallback and rail characterization, legacy geometry golden cases; relevant existing tests pass or failures documented.                                                                                           |
| 1. Approve contracts                 | This spec, core declarations proposal, constraints and adapter decisions                                                                    | Host approval; resolve section 12. No product implementation before approval.                                                                                                                                                                                |
| 2. Placement foundation              | `framework/layout`, registration refs, pure split solver, transaction/revision validation, snapshot decoder, feature/permission integration | Duplicate/cycle/size/property tests; independent Frame instances; deterministic normalization/insertion/corners; no new rendering yet. Legacy facade must be the only live writer once connected.                                                            |
| 3. Generic panels and retained shell | Generalize ViewRegistry and ShellViewContainer; replace fixed FrameShell geometry; bars and legacy adapters                                 | API/UI parity, retained mount counters and inputs through move/hide/orientation, selection repair, narrow compatibility, Zen/maximize/rails; panel/sidebar/view browser fixtures. No parallel old renderer as live fallback.                                 |
| 4. Docks and navigation registries   | Placement union, attachments, existing DockRegistry/NavigationItems and renderer primitives                                                 | All nine anchor migrations, hidden/disabled fallback, owner movement/removal, bar orientation/collapse/keyboard/activation; dock overlay and navigation browser checks.                                                                                      |
| 5. User movement                     | Shared validator, drag adapters, commands, customization policy, keyboard picker                                                            | Matrix allowed/rejected cases, permission changes during drag, Escape/blur/disposal, portal/scroll/zoom, two Frames, focus continuity and exact previews. Atomic denial assertions.                                                                          |
| 6. Optional floating                 | Requires explicit scope approval; overlay-bound surfaces and return placements                                                              | Separate floating/resize permission, clipping, z-order, viewport shrink, keyboard actions and overlay distinction. May ship later without blocking reserved layouts.                                                                                         |
| 7. Persistence integration           | Foundation decoder + stable registries; export/restore/reset and explicit legacy converter                                                  | Round trips, unknown/late IDs, missing modules, before/after registration equivalence, changed constraints, malicious/invalid snapshots, bounds and retention. No I/O.                                                                                       |
| 8. Docs and consumers                | Working APIs and library artifacts                                                                                                          | Six runnable examples, contract extraction, Docs layout/docks playgrounds, Pixen visibility/locked bars/matrix behavior, Reflet navigation and native host smoke. Consumer edits require their repository guidance and authorization at implementation time. |
| 9. Compatibility removal             | Separately approved breaking boundary                                                                                                       | All inventory entries migrated, consumers and migration guide complete; remove deprecated public aliases only with approval.                                                                                                                                 |

For each implementation phase, run targeted unit tests, `bun run format -- <paths>`
and `bun run check`; explicit formatting/check scope must exclude unrelated work.
Use `bun run check:format -- <paths>` plus `bun run check:types` if unrelated
changes make the shared default scope inappropriate. Run `bun run build:library`
before `bun run check:consumer`, then `bun run check:modules` and Docs build when
public exports/rendering/examples change. Focus browser fixtures on the behavior
changed, rather than all suites. Full `bun test` at foundation integration and
release gates; report current failures without inheriting old failure claims.

Core acceptance cases: two isolated Frames; duplicate IDs/invalid targets; multiple
same-edge panels in both axes; corner transforms; all matrix cells; source/target
policy precedence; disabled surfaces; group/view/whole-panel movement; stable
command cleanup; bar-only rails; missing anchor and late re-registration; caller
ownership; navigation semantics; bounded overlay versus float; snapshot and legacy
round trips; resize under insufficient space; pointer/keyboard parity; focus and
portal boundaries; cleanup after repeated register/move/restore/dispose.

Photoshop acceptance: tools remains selector-free; Parameters above Layers on
right; optional top navigation; moving Layers below workspace retains its selected
view, local input and attached controls; independent tools do not move with it.
Repeat with all user actions disabled: host construction still works and all
user movement paths deny without mutation.

## 12. Decisions for approval

Only consequential recommendations remain; the overall model is already agreed.

| Decision                          | Recommendation and consequence                                                                                                                                                                                                |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| New attachments when anchor hides | Hide with anchor; preserve collapsed-outside only on legacy facade. Clear ownership semantics, but deliberate difference from existing docks.                                                                                 |
| Multiple selector bars            | Mirror one collection/selection, with independent presentation; defer filtered/assigned collections. Prevents conflicting controllers.                                                                                        |
| Reserved bar presentation leaves  | Permit linked panel-view-bar leaves for full-height rails; default new bars stay local. Whole-panel moves gather them atomically. This extends the originally enumerated leaf categories without adding a content controller. |
| Insufficient space                | New layouts scroll at minima; retain legacy 760px overlay projection only through adapters. A generalized responsive overlay policy would be additional scope.                                                                |
| Panel removal with views          | Explicit removal rejects by default; disposer parks views and unresolved docks. Caller resources survive; hosts must deliberately reassign or remove them.                                                                    |
| Floating delivery                 | Schema/validation now; implement in optional phase 6 only after approval. Reserved splits and bounded overlays can ship first.                                                                                                |
| Public compatibility removal      | Additive migration now; separate approved major boundary after known consumers migrate.                                                                                                                                       |

## 13. Verification of this design-only change

Source, exports, documentation, tests and available consumer sources were inspected.
A fresh builder review identified rail representation, legacy movement policy and
edge-group snapshot gaps; this revision explicitly resolves all three.

Actual checks attempted:

- `bun run format -- docs/superpowers/specs/2026-10-28-unified-layout-design.md`
  failed before formatting: cannot find package `prettier` from `scripts/format.ts`.
- `bun run check` failed at the same dependency resolution step in check:format;
  its TypeScript step did not run.

Dependencies were not installed for this design-only task. No runtime claims for
proposed behavior are made. Implementation tests, browser checks and builds
belong to the phase gates above. No application implementation begins until
design approval.
