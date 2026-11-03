# Complete migration from sidebars to panels

Status: implementation authorized by the host's November 2 corrections and
maximization decision. This document describes the target; implementation
progress is tracked in the accompanying plan.

## Purpose

Close the capability gaps between the previous primary/secondary sidebar
system and unified panels. Keep the existing panel appearance and retained
component lifecycle. Migrate the new public panel vocabulary directly; do not
add backward-compatibility aliases, legacy rendering adapters or saved-state
converters. External application source migrations are a separate step.

## Terminology and approach

Use these terms consistently in the public contracts, implementation and Docs:

| Term               | Meaning                                                                                 |
| ------------------ | --------------------------------------------------------------------------------------- |
| Panel              | Position-independent container, holding registered items and bars.                      |
| Panel bar          | Selector strip, configurable on any panel edge.                                         |
| Panel item         | Registered selectable entry, including label, icon and behavior.                        |
| Panel item content | Vue content contributed by an item.                                                     |
| Panel content      | Presentation area occupied by the selected item's header, fixed areas and main content. |
| Panel menu         | Context menu for placement and presentation commands.                                   |

Rename panel-specific view registrations, definitions, collections, selection
and transfer operations to item terminology. For example, the intended public
shape is `panel.registerItem(...)`, `panel.items`, `panel.selectedItemId`, and
registry item-transfer operations. Workspace views and unrelated Vue concepts
are outside this rename.

Keeping the old names would retain vocabulary the host explicitly rejected.
Changing only labels would leave documentation and public code inconsistent.
The proposed approach is a direct contract migration with no aliases.

## Item header and presentation

- Header actions render beside the selected item's title using the existing
  action-button/menu presentation. They support availability/disabled state,
  overflow and explicit callbacks or existing command integration.
- `showHeader: false` hides the item's title-and-actions row. It does not hide
  the panel bar, fixed top content or the item's main component. Presentation
  commands remain available through the panel menu and instance APIs.
- Padding is internal spacing around content. It is independent of the rounded
  container's outer inset. A boolean selects normal theme spacing or no added
  spacing; host content still owns its own layout.
- Title color affects title/label text; a distinct icon-color option affects
  the item glyph. Neither implicitly changes the header background.
- Nested items use the same header, action and color contracts. Existing
  expansion state, global item identities and transfer ownership are preserved.

## Fixed content areas

Each item can contribute fixed content at top, bottom, left and right. The
central main content scrolls independently; these are item-owned regions, not
separately registered shell docks. Each region accepts a Vue component, props
and its own padding preference.

Top and bottom span the content frame; left and right occupy the middle row
around the central content. Hiding the header does not remove these regions.
All contributed components retain identity and local state when switching
items, collapsing a panel, moving items or restoring layout presentation.
Registration cleanup must release every retained region host.

## Panel-bar locks

Keep size and display settings, adding independent host locks for user changes.
Defaults allow changes. A locked size does not lock display, and vice versa.
Trusted host setters can update either setting; user menu/request paths must
recheck the corresponding lock. Restoring presentation cannot restore or grant
host permissions.

## Maximization

An item-level boolean permits maximization. The selected eligible item exposes
a Maximize/Restore button beside Close when its header is shown. The panel menu
and instance API provide the same operation, including when the header is
hidden. This is shell-local maximization, not browser/native-window fullscreen.

Maximization is a presentation projection over the intended layout. It must
not rewrite split sizes, placements or mounted content. Restore returns to the
same geometry. Closing/disabling/removing the maximized item or selecting an
ineligible item restores the normal presentation without reopening hidden
surfaces.

The host selected the complete area between the title bar and status bar.
Nav bars, docks, workspace content and other panels are temporarily covered.
Their placements, requested visibility and mounted state remain intact.

## Collapsing panel content

Closing collapses panel content while leaving its visible panel bars usable.
Selecting an item in a collapsed bar reopens its content. Explicitly hidden
bars stay hidden. With all bars hidden, reopening remains available through
host APIs and shell presentation commands.

Collapsed geometry reserves only the remaining bars, respecting their edge,
orientation, density, mirrored selection and external placements. Reopening
restores preferred content dimensions and retained component state. Hiding or
disposing the entire feature remains distinct from collapsing its content.

## Verification and completion

Verify both host APIs and UI paths: headers/actions, four fixed regions,
padding/color rules, independent bar locks, maximization/restore, collapsed
bars and reopening. Include disabled features, multiple Frame instances,
item transfers, repeated registration, snapshots and disposal. Test retained
state for main and fixed content, not only controller identity.

Update consumer declaration checks, Docs examples and terminology. Run shared
format/check, relevant/full tests, library build before consumer checks,
module boundaries, Docs production build and focused browser checks. Commit
completed milestones locally; do not push or publish.
