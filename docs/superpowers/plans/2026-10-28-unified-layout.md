# Unified layout implementation plan

Goal: implement the approved unified shell layout incrementally.

Architecture: one placement tree, retained content hosts, generic registrations,
and direct breaking integration. Existing shell stays in service until the
replacement renderer can consume the new owners; never activate two writers.

Tech stack: TypeScript, Vue, Bun, existing Frame controllers.

Spec: [approved design](../specs/2026-10-28-unified-layout-design.md).

## Constraints

Preserve unrelated work. Commit verified milestones; do not push or publish.
Keep host resources caller-owned. New user movement defaults off. All code
remains per Frame instance. No legacy compatibility or consumer edits.

## Review focus

- Attachments follow stable owner identities.
- Independently reserved bars require linked presentation leaves.
- Late registration must not change restored insertion behavior.
- Invalid operations must not mutate source state.
- Content must not remount during tree transformations.

## Tasks

- [x] Audit existing shell contracts and approve the domain model.
- [x] Implement validated split data, stable identities and normalization.
- [x] Implement sizing, atomic placement operations and revision validation.
- [x] Implement generic panel/bar registries, grouped views and exact cleanup.
- [x] Wire Frame owners and replace fixed shell rendering with retained hosts.
- [x] Integrate typed attachments and multiple independent navigation bars.
- [x] Add policy-validated pointer and keyboard movement, transfer and ordering.
- [x] Add separate shell-bounded floating move/resize and docking return.
- [x] Add versioned full-layout snapshots, dormant references and explicit defaults.
- [x] Migrate Docs and add meaningful API, geometry and browser regression checks.

Backward compatibility, legacy-state conversion and external consumer edits are
excluded by the host's explicit breaking-migration instruction. Legacy independent
controls remain source-compatible implementation support; they do not place
views in the new shell. No public migration adapter has been introduced.

Each milestone uses targeted tests, shared formatting/types and review. Build
library declarations before consumer checks; verify module boundaries and Docs.
No push or publishing is authorized.

## Execution ledger

- Scope revision: the host approved a breaking migration and explicitly removed
  backward compatibility requirements. Do not implement legacy facades, geometry
  parity, persisted-state converters, reserved legacy IDs or consumer migrations.
  Replace old APIs at integration; the host will update external applications.
  Preserve retained content, per-instance ownership and all new-model invariants.

- Design approved 2026-10-28; executing inline using recommended defaults.
- Initial dependency check: Vue and Prettier are missing in this worktree.
  Offline Bun install failed with EBADF; checking normal locked installation.
- Locked installation succeeded outside the filesystem sandbox; package-link
  access also requires that context for Vue-based tests and shared checks.
- Existing characterization suites: 25 tests passed across panel-state,
  sidebar-parity, docks, view-drag, layout and navigation-items.
- Internal foundation: tree contracts, validation, normalization and immutable
  relative relocation implemented; 10 tests pass. Shared format/check passed.
  No live renderer, public export or Frame placement writer has changed.
- Remaining gates: exact compatibility inventory, allocation solver, transaction
  owner and linked-bar integration precede generic registry/rendering migration.
- Breaking-migration milestone: added preferred/min/max sizing solver and an
  internal immutable PlacementLayout transaction owner for host/user relative
  moves, current availability/acceptance policies, revision rejection, disposal
  and reentrancy guards. Reviewed numeric overflow and added regression coverage.
  Scoped formatting, shared check and 48 tests across 10 files pass.
- The earlier compatibility inventory and converter tasks are superseded by the
  host's scope revision. Next: generic panel/view/bar registration and renderer
  integration, including linked bars, effective hidden/unavailable geometry,
  resizing and expanded transaction operations. PlacementLayout is not yet
  installed on Frame; the old live shell has not been replaced.
- Generic registration milestone: internal PanelRegistry/PanelContainer with
  exact-registration disposers, leaf component views, shared selection, independent
  selectors, transfer/reordering, reactive visibility/availability and explicit
  parking on panel cleanup. Panel moves delegate to PlacementLayout and commands
  integrate through the existing command registrar. Synchronous cleanup during
  transfer is deferred until membership changes complete.
- Not yet wired to Frame/FrameShell or public exports. Grouped views, bar
  separators/badges, external bar gathering, user transfer policies and dynamic
  feature integration remain for shell integration. No claim of retained Vue
  component mounts yet; this milestone proves stable definition/controller tokens.
- Final integration: Frame and FrameShell now own the unified renderer, generic
  panels and grouped views, independent bars, docks, navigation surfaces, typed
  attachments, bounded floating surfaces and versioned layout snapshots. Stable
  presentation hosts retain mounted content across hiding, transfer and restore.
  User actions share live policy validation with the public controller APIs.
- Docs registrations, guides and the unified-layout playground use the new API.
  External application migrations remain explicitly excluded by the host.
- Completion checks: 566 unit tests passed, shared formatting and type checks
  passed, library and Docs production builds passed, and consumer declarations
  and all seven isolated module bundles passed. Browser regression scripts
  passed 16 checks covering retained state, transfers, floating bounds, keyboard
  and pointer controls, permissions, portals, scaled input and instance isolation.
  The Docs playground also passed export/restore interaction checks.
- Milestones are committed locally only. No push or publication is authorized.
