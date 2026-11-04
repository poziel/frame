# Layout implementation

Frame separates common chrome preferences from contribution geometry.
`ShellLayout` owns `frame.layout`: menu/status/banner visibility, quick input
position, density, centered workspace presentation and Zen Mode. `frame.placement`
is the single geometry authority for panels, arbitrary docks and navigation bars.

| Implementation                        | Responsibility                                                                         |
| ------------------------------------- | -------------------------------------------------------------------------------------- |
| `PlacementLayout`                     | Reserved split trees, attachments, floating bounds, parking and revision-checked moves |
| `ShellLayout`                         | Feature-guarded chrome preferences and temporary Zen presentation                      |
| `layoutTree.ts` / `layoutTreeMove.ts` | Plain tree validation and immutable relative relocation                                |
| `layoutAllocation.ts`                 | Preferred/minimum/maximum track allocation without changing stored preferences         |
| `BarSeparators`                       | Presentation separators and explicit editing grants                                    |
| `BarDrag` / `PointerDrag`             | Pointer threshold, insertion feedback, event ownership and cleanup                     |
| `DragClickSuppression`                | Preventing release-generated clicks from activating dragged content                    |

Register contributions through `frame.panels` and `frame.surfaces`. Their
controllers own registration, availability and visibility; placement owns their
reserved, attached, floating or parked position. Unresolved registrations retain
intended placement but consume no displayed space. There is no positional
sidebar registration adapter.

## Retention and persistence

UnifiedLayout keeps keyed component hosts as geometry or visibility changes.
Closing content retains registration; unregistering ends that registration.
Frame layout snapshots contain placement and presentation preferences, without
application callbacks, resource instances or feature/interaction grants. Restore
validates the complete snapshot before mutation. Explicitly capture host layout
defaults after registering contributions when reset should restore that state.

## Drag lifecycle

Pointer sessions activate after five pixels, ignore other pointers and refresh
on scroll or resize. Completion, Escape, pointer cancellation, blur, replacement
and `PointerDrag.cancelFor(workbench)` release listeners and feedback. Opening a
modal cancels only that shell's pointer session. Drag-click suppression briefly
survives release so the generated click cannot activate content.

## Pure helpers

`barInsertion.ts` measures rendered insertion gaps; `dropInsertion.ts` defines
viewport insertion markers and sibling boundaries. `barTypes.ts` contains shared
presentation types. Geometry functions remain stateless. The older fixed-region
calculations in `layout.ts` are internal reference helpers; FrameShell does not
use them to position contributions, and the package does not export their Layout
class. Active callers use its bounded `clamp` helper where needed.
