# Framework presentation

This folder contains FrameShell and the components that render framework services:
bars, sidebars, panels, settings surfaces, overlays, and workspace presentation.
Shared application presentation styles live in `styles/`.

FrameShell's content body uses UnifiedLayout. Its keyed retained hosts render
workspace content, grouped panel views, docks and navigation bars independently
of split reparenting. `unifiedGeometry.ts` derives effective rectangles from the
authoritative placement tree without overwriting preferred sizes. UnifiedPanel,
UnifiedPanelBar, UnifiedViewSections and UnifiedNavigationItems render their
corresponding framework controllers. Pointer and keyboard actions share the
placement/registration validation paths; LayoutSettings provides policy-gated
presentation recovery and host-default reset.

Coordinate behavior through the controllers in `../../framework/`; keep rendering
and presentation helpers here. Independent controls belong in their component
group rather than depending on these application surfaces.
