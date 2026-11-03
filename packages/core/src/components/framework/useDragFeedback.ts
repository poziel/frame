import {shallowRef} from 'vue';
import type {PlacementLayout} from '../../framework/layout/placementLayout';
import type {
  DragPoint,
  PointerDragHandlers,
} from '../../framework/layout/pointerDrag';
import type {
  LayoutDragSource,
  LayoutDragPreview,
} from '../../framework/layout/dragPreview';

/** Source feedback shared by shell and workspace movement presentations. */
export function useDragFeedback(
  placement: PlacementLayout,
  project: (point: DragPoint) => DragPoint = (point) => point
) {
  const feedback = shallowRef<{
    source: Readonly<LayoutDragSource>;
    preview: LayoutDragPreview;
    point: DragPoint;
    key: number;
  }>();
  let generation = 0;
  /** Resolves the host callback once and releases only this gesture's card. */
  function sourceFeedback(
    source: LayoutDragSource | undefined
  ): PointerDragHandlers['preview'] {
    if (!source) return;
    const captured = Object.freeze(source);
    const key = ++generation;
    let resolved: LayoutDragPreview | false | undefined;
    let ended = false;
    return (point) => {
      if (!point) {
        ended = true;
        if (feedback.value?.key === key) feedback.value = undefined;
        return;
      }
      if (ended) return;
      resolved ??= placement.resolveDragPreview(captured);
      if (ended || resolved === false) return;
      feedback.value = {
        source: captured,
        preview: resolved,
        point: project(point),
        key,
      };
    };
  }
  return {feedback, sourceFeedback};
}
