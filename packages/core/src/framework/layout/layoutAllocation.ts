import type {LayoutTrack} from './layoutTree';

/** Axis allocation preferences without the referenced subtree. */
export type LayoutAllocation = Pick<LayoutTrack, 'size' | 'min' | 'max'>;

/** Solved CSS-pixel sizes and scrollable main-axis extent. */
export interface LayoutAllocationResult {

  /** Main-axis size of each child in declared order. */
  sizes: number[];

  /** Minimum extent needed, including separators. */
  extent: number;
}

/**
 * Fits preferences to a main-axis extent, preserving input data. Flexible tracks
 * share extra space above their minima by weight. Preferred tracks shrink toward
 * minima proportionally when necessary. Insufficient space produces overflow;
 * it never hides surfaces. Preferred pixel tracks absorb remaining space when
 * flexible tracks cannot; unused space remains only when every maximum is met.
 * @param fillIndex - Preferred fallback recipient when weighted growth is exhausted.
 */
export function allocateLayoutTracks(
  tracks: readonly LayoutAllocation[],
  available: number,
  gap: number,
  fillIndex = tracks.length - 1
): LayoutAllocationResult {
  if (
    !Number.isFinite(available) ||
    available < 0 ||
    !Number.isFinite(gap) ||
    gap < 0
  ) {
    throw new Error('Invalid layout extent');
  }
  for (const track of tracks) {
    const size = 'px' in track.size ? track.size.px : track.size.weight;
    if (
      !Number.isFinite(track.min) ||
      track.min < 0 ||
      (track.max !== undefined &&
        (!Number.isFinite(track.max) || track.max < track.min)) ||
      !Number.isFinite(size) ||
      size < 0 ||
      ('weight' in track.size && size === 0)
    ) {
      throw new Error('Invalid track allocation');
    }
  }
  const gaps = Math.max(0, tracks.length - 1) * gap;
  const space = Math.max(0, available - gaps);
  const sizes = tracks.map((track) =>
    Math.min(
      track.max ?? Infinity,
      Math.max(track.min, 'px' in track.size ? track.size.px : track.min)
    )
  );
  const sum = () => sizes.reduce((total, size) => total + size, 0);
  if (!Number.isFinite(gaps) || !Number.isFinite(sum() + gaps)) {
    throw new Error('Aggregate layout extent exceeds numeric limits');
  }
  let remainder = space - sum();
  if (remainder < 0) {
    const shrinkable = sizes.reduce(
      (total, size, index) => total + size - tracks[index]!.min,
      0
    );
    if (shrinkable > 0) {
      const fraction = Math.min(1, -remainder / shrinkable);
      sizes.forEach((size, index) => {
        sizes[index] = size - (size - tracks[index]!.min) * fraction;
      });
    }
  } else {
    let active = tracks
      .map((track, index) => ('weight' in track.size ? index : -1))
      .filter((index) => index >= 0);
    while (remainder > 0.000001 && active.length) {
      const scale = Math.max(
        ...active.map(
          (index) => (tracks[index]!.size as {weight: number}).weight
        )
      );
      const weight = active.reduce(
        (total, index) =>
          total + (tracks[index]!.size as {weight: number}).weight / scale,
        0
      );
      const budget = remainder;
      for (const index of active) {
        const track = tracks[index]!;
        const addition = Math.min(
          (track.max ?? Infinity) - sizes[index]!,
          budget * ((track.size as {weight: number}).weight / scale / weight)
        );
        sizes[index]! += addition;
        remainder -= addition;
      }
      active = active.filter(
        (index) => sizes[index]! < (tracks[index]!.max ?? Infinity)
      );
    }
    // Pixel sizes are preferences, not hard caps. Keep reserved layouts full
    // after gestures have replaced their last flexible track with pixels.
    const preferred = [fillIndex, ...tracks.map((_, index) => index).reverse()];
    for (const index of new Set(preferred)) {
      if (remainder <= 0.000001) break;
      const track = tracks[index];
      if (!track) continue;
      const addition = Math.min(
        remainder,
        (track.max ?? Infinity) - sizes[index]!
      );
      sizes[index]! += addition;
      remainder -= addition;
    }
  }
  // Integer allocations conserve extent when possible; fractional hard bounds
  // remain valid. Hand residual pixels out in child order without crossing max.
  const solvedTotal = sum();
  const unrounded = [...sizes];
  sizes.forEach((size, index) => {
    sizes[index] = Math.max(tracks[index]!.min, Math.floor(size));
  });
  let residual = Math.max(0, solvedTotal - sum());
  for (let index = 0; index < sizes.length && residual > 0; index++) {
    if (sizes[index] === unrounded[index]) continue;
    const room = (tracks[index]!.max ?? Infinity) - sizes[index]!;
    const addition = Math.min(1, residual, room);
    sizes[index]! += addition;
    residual -= addition;
  }
  return {sizes, extent: Math.max(available, sum() + gaps)};
}
