# Panel migration completeness implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Replace sidebar capabilities with complete item-based panels without compatibility aliases.

**Architecture:** PanelRegistry/PanelContainer own item registration and presentation. PlacementLayout retains preferred geometry. Retained component hosts render item content and fixed edges; collapse and maximization are presentation projections.

**Tech Stack:** TypeScript, Vue, Reka, Bun, browser regression fixtures.

**Spec:** ../specs/2026-11-02-panel-migration-completeness.md

## Constraints

- Preserve unrelated work and the current panel appearance.
- Rename only unified-panel view contracts; keep workspace and unrelated controls intact.
- Maximize between title/status chrome, covering nav bars and docks without changing their state.
- No compatibility aliases, external application migrations, push or publication.
- Commit verified milestones locally.

## Review focus

- Fixed-region and central components retain state through selection, transfers and reopening.
- Hidden headers and hidden bars retain API/context access to presentation commands.
- User bar locks do not constrain trusted host setters or come from snapshots.
- Maximization ends safely on disable/remove/ineligible selection without reopening hidden surfaces.
- Collapsed bars reserve the correct cross-axis thickness, including multiple bars and changed edges.

## Tasks

### 1. Item contracts and naming

- [x] Rename unified PanelViewDefinition, registration, selection and transfer contracts to PanelItem terminology in controllers, exports, renderer, Docs and tests.
- [x] Preserve global item IDs, exact cleanup, grouped items and snapshot validation.
- [x] Verify types and targeted registry/snapshot tests; commit.

### 2. Item presentation and fixed content

- [x] Add showHeader, actions, padding, titleColor, iconColor and four fixed component regions to item definitions.
- [x] Reuse PanelActions and shared bar visuals; give nested items matching presentation.
- [x] Keep keyed retained hosts for every content region, with independent center scrolling and cleanup.
- [x] Add API/browser coverage and a Docs example; verify and commit.

### 3. Independent panel-bar locks

- [x] Add allowSizeChange/allowDisplayChange with trusted setters and restricted user request methods.
- [x] Route context menus through request methods and expose disabled settings accurately.
- [x] Test independent locks, snapshot non-escalation and disposal; commit.

### 4. Collapse and maximization

- [x] Collapse content while retaining visible local/external bars and preferred track sizes.
- [x] Add item-level maximizable capability and panel maximize/restore state, API and menu/header commands.
- [x] Project the maximized panel over the full content boundary above status chrome, retaining all underlying components and geometry.
- [x] Test lifecycle repair, instance isolation, menu/API parity and all bar edges; commit.

### 5. Completion gates

- [x] Update migration guides, generated contracts and consumer declaration coverage.
- [x] Run shared format/check, full unit suite, library then consumers/modules, and Docs build.
- [x] Run focused browser checks for content retention, presentation actions, collapse and full-boundary maximization.
- [x] Record actual results, commit final changes and leave the app available locally.

## Implementation rulings

- Maximization is transient, excluded from snapshots, and cleared by successful restore/reset.
- Collapsed geometry projects preferred tracks without rewriting them; collapsed boundaries cannot resize saved content tracks.
- `allItems` includes groups and descendants as well as component leaves.
- Movement interaction switches govern placement commands; panel presentation commands remain available for headerless items.

## Verification evidence

- Shared `bun run format` and `bun run check` passed.
- Full unit suite: 577 passed, 0 failed.
- Library build, consumer declarations, module isolation checks and Docs production build passed.
- Browser checks passed for completeness (14 groups), retained layout (8), interaction (8), movement menus (13), and presentation styling/resizing.
- Final review completed; unavailable bar requests, nested collapsed sashes, and floating collapse findings were corrected and verified.
- Existing Docs bundler warning about the shared syntax highlighter's static/dynamic import remains non-blocking.
