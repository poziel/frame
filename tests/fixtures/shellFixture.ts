import {createFrame, type FrameOptions} from '@frame/core';

/** Explicit panel layout shared by shell browser scenarios. */
export function createShellFixture(options: FrameOptions = {}) {
  const frame = createFrame({
    ...options,
    layout: {
      user: {
        move: true,
        resize: true,
        hide: true,
        close: true,
        moveItems: true,
        reorder: true,
      },
      root: {
        id: 'fixture-body',
        kind: 'split',
        axis: 'x',
        children: [
          {
            size: {px: 250},
            min: 80,
            node: {
              id: 'primary-node',
              kind: 'surface',
              surface: {kind: 'panel', id: 'primary'},
            },
          },
          {
            size: {weight: 1},
            min: 120,
            node: {
              id: 'fixture-center',
              kind: 'split',
              axis: 'y',
              children: [
                {
                  size: {weight: 1},
                  min: 80,
                  node: {id: 'workspace', kind: 'workspace'},
                },
                {
                  size: {px: 240},
                  min: 60,
                  node: {
                    id: 'bottom-node',
                    kind: 'surface',
                    surface: {kind: 'panel', id: 'bottom'},
                  },
                },
              ],
            },
          },
          {
            size: {px: 300},
            min: 80,
            node: {
              id: 'secondary-node',
              kind: 'surface',
              surface: {kind: 'panel', id: 'secondary'},
            },
          },
        ],
      },
      ...options.layout,
    },
  });
  const primary = frame.panels.register({
    id: 'primary',
    label: 'Primary Sidebar',
    bars: [
      {id: 'main', edge: 'left', display: 'icons', allowAddSeparator: true},
    ],
  }).controller;
  const secondary = frame.panels.register({
    id: 'secondary',
    label: 'Secondary Sidebar',
    bars: [{id: 'main', edge: 'top', display: 'both', allowAddSeparator: true}],
  }).controller;
  const bottom = frame.panels.register({
    id: 'bottom',
    label: 'Panel',
    bars: [{id: 'main', edge: 'top', display: 'both', allowAddSeparator: true}],
  }).controller;
  return {frame, primary, secondary, bottom};
}

/** Changes the explicit preferred track containing a registered surface. */
export function resizeFixturePanel(
  frame: ReturnType<typeof createFrame>,
  panelId: string,
  pixels: number
): void {
  const target = frame.placement.nodeFor({kind: 'panel', id: panelId});
  const visit = (node: typeof frame.placement.root.value): boolean => {
    if (node.kind !== 'split') return false;
    const index = node.children.findIndex((child) => child.node.id === target);
    if (index >= 0) return frame.placement.resize(node.id, index, pixels).ok;
    return node.children.some((child) => visit(child.node));
  };
  if (!visit(frame.placement.root.value))
    throw new Error(`Panel track not found: ${panelId}`);
}
