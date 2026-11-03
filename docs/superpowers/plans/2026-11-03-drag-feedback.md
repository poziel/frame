# Shared drag feedback

The host requested selection-free shell dragging and a universal way to show
what is being moved. Continue the authorized implementation with the existing
pointer helper and placement policies, preserving unrelated work.

Default feedback shows a compact label/icon card next to the pointer, including
panel item summaries for panel/bar movement. `layout.dragPreview(source)` may
return a label/icon override, custom Vue component/props, or false. Source types
cover panels, docks, navigation bars, panel bars and their draggable items.
Feedback is transient and never part of persisted geometry.

- [x] Test and implement document-wide selection suppression owned by active
      PointerDrag sessions. Clear selection on activation; release suppression on
      drop, Escape, blur, replacement, cancellation and unmount. Concurrent shells
      must not release each other's suppression.
- [x] Add typed drag source/preview contracts and a placement policy resolver;
      test per-instance configuration, default fallback and snapshot exclusion.
- [x] Render shared pointer feedback in UnifiedLayout for surface, floating,
      panel-item and navigation-item gestures, including invalid drop locations.
      Keep destination markers independent. Reuse inherited Frame theme/injection.
- [x] Verify previews and cleanup in a browser, including custom content,
      pointer bounds, retained selection behavior and policy cancellation.
- [x] Document the public callback, check formatting/types, tests, library and
      consumer declarations, and commit local milestones without pushing.

## Results

- Shared format/type checks and all 579 unit tests passed.
- Library build and consumer declarations passed; Docs production build passed
  with its existing syntax-highlighter/chunk warnings.
- Browser feedback checks passed in 12 groups, including live example modes;
  existing unified interaction checks also passed.
- Preview wrapper inherits Frame theme/injection, remains inert and never takes
  pointer events. Captured source feedback is independent from drop markers.
- Corrected the stale panel-item dataset lookup discovered while verifying
  insertion before another item; the browser regression now covers that path.
- Only local commits are authorized. Keep the live Docs server available.
