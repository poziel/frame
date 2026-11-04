import {createFrame} from '@frame/core';

const unified = createFrame({
  layout: {
    dragPreview: (source) =>
      source.kind === 'dock' ? {label: `Move ${source.label}`} : undefined,
  },
});
const preview: import('@frame/core').LayoutDragPreview = {
  component: {render: () => null},
};
unified.placement.configure({dragPreview: () => preview});
const tabSource: import('@frame/core').LayoutDragSource = {
  kind: 'workspaceTab',
  id: 'document',
  label: 'Document',
  paneId: 'pane-1',
};
unified.placement.resolveDragPreview(tabSource);
const pairResize: import('@frame/core').PlacementOperation = {
  kind: 'resize',
  nodeId: 'split',
  index: 0,
  pixels: 320,
  pairPixels: 800,
};
unified.placement.preview(pairResize);
const container = unified.panels.register({
  id: 'properties',
  label: 'Properties',
  placement: {edge: 'right'},
  bars: [{id: 'main', allowSizeChange: false, allowDisplayChange: true}],
}).controller;
const fixed: import('@frame/core').PanelItemContent = {
  component: {render: () => null},
  padding: false,
};
const item: import('@frame/core').PanelItemDefinition = {
  id: 'properties.main',
  label: 'Properties',
  component: {render: () => null},
  showHeader: true,
  maximizable: true,
  padding: false,
  titleColor: 'red',
  iconColor: 'blue',
  fixed: {top: fixed, bottom: fixed, left: fixed, right: fixed},
  actions: [{id: 'inspect', label: 'Inspect', run: () => {}}],
};
container.registerItem(item);
container.open(item.id);
container.maximize();
container.restore();
container.bars.get('main')!.requestSize('compact');
container.bars.get('main')!.requestDisplay('icons');
// @ts-expect-error Unified panels deliberately have no old registration alias.
container.registerView(item);
unified.dispose();
