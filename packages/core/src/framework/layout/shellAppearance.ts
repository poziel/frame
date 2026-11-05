/** Spacing preferences independent of interface magnification. */
export type LayoutDensity = 'default' | 'compact' | 'comfortable';

/** Supported user-facing zoom presets; the host may choose intermediate factors. */
export const UI_ZOOM_LEVELS = [0.8, 0.9, 1, 1.1, 1.25, 1.5] as const;

/** Rejects invalid presentation state before a setter or snapshot can mutate it. */
export function validAppearance(density: unknown, zoom: unknown): boolean {
  return (
    ['default', 'compact', 'comfortable'].includes(density as string) &&
    typeof zoom === 'number' &&
    Number.isFinite(zoom) &&
    zoom >= 0.8 &&
    zoom <= 1.5
  );
}

/** Moves to the next preset in one direction, clamping at the supported endpoints. */
export function stepUIZoom(current: number, direction: -1 | 1): number {
  return direction > 0
    ? (UI_ZOOM_LEVELS.find((value) => value > current + 0.0001) ?? 1.5)
    : ([...UI_ZOOM_LEVELS]
        .reverse()
        .find((value) => value < current - 0.0001) ?? 0.8);
}
