import {
  createFrame,
  type FrameOptions,
} from '../../packages/core/src/framework/frame';

/** Explicit three-panel host setup shared by migrated shell workflow tests. */
export function createPanelTestFrame(options: FrameOptions = {}) {
  const frame = createFrame(options);
  for (const [id, edge] of [
    ['primary', 'left'],
    ['secondary', 'right'],
    ['bottom', 'bottom'],
  ] as const) {
    frame.panels.register({
      id,
      label: id,
      placement: {edge},
      bars: [{id: 'main', edge: id === 'bottom' ? 'top' : edge}],
    });
  }
  return frame;
}
