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

- [ ] Characterize existing feature/bar/dock/movement contracts and record an
      exact public contract inventory. Run existing targeted suites before migration.
- [ ] Add `framework/layout/layoutTree.ts` data types and pure validation,
      normalization and relative relocation. Test in `tests/layout-tree.test.ts`:
      duplicate identities, cycles, mandatory workspace, bar links, minima, corner
      hierarchy, source immutability and deterministic normalization.
- [ ] Add sizing solver and transaction owner in separate files; test bounded
      allocation, insufficient space, revision invalidation and isolated instances.
- [ ] Add generic panel/bar registries and dynamic view membership; preserve
      existing facade restrictions and command/disposer identities.
- [ ] Replace fixed shell renderer using retained hosts; test mount counters,
      rail geometry, narrow windows, focus, Zen and maximization.
- [ ] Integrate typed attachments and multiple navigation bars; exercise every
      legacy anchor, hidden fallback, root-item ordering and orientation.
- [ ] Integrate surface drag and keyboard operations through shared validation;
      cover the approved compatibility matrix and cancellation/revalidation cases.
- [ ] Implement approved optional floating phase within shell bounds.
- [ ] Add versioned snapshot export/restore, edge-group identity and explicit
      legacy conversion; test late IDs, invalid data and preserved permissions.
- [ ] Update Docs and known consumers after their local guidance; build library
      before consumer checks. Remove internal legacy paths only after parity passes.

Each code task uses a failing test, implementation, targeted green tests,
format/check, review, and milestone commit. Build/module/consumer/browser gates
follow section 11 of the approved spec. Public alias removal requires a separate
breaking-release approval.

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
