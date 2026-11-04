/** Viewport rectangle describing a pending insertion or content drop. */
export interface DropMarker {

  /** Horizontal position of the insertion preview in pixels. */
  left: number;

  /** Vertical position of the insertion preview in pixels. */
  top: number;

  /** Width of the insertion preview in pixels. */
  width: number;

  /** Height of the insertion preview in pixels. */
  height: number;

  /** Discriminant selecting text-only or actionable status behavior. */
  kind: 'insert' | 'inside';
}

/** Resolves a sibling insertion boundary on either side of an item. */
export function insertionBefore(
  ids: readonly string[],
  hovered: string,
  after: boolean
) {
  const index = ids.indexOf(hovered);
  return index < 0 ? undefined : after ? ids[index + 1] : hovered;
}
