import {
  createFrame,
  type PanelOptions,
  type PanelPosition,
  type PanelDisplay,
} from '@frame/core';

const options: PanelOptions = {position: 'top', alignment: 'justify'};
const frame = createFrame({
  panel: options,
  panelViewBar: {display: 'both', hidden: [], hiddenBadges: []},
});
frame.registerBottomTab({
  id: 'output',
  label: 'Output',
  component: {render: () => null},
  badge: 2,
});
const position: PanelPosition = frame.panel.position.value;
const display: PanelDisplay = frame.panelViewBar.display.value;
frame.panel.setPosition(position);
frame.panelViewBar.setDisplay(display);
frame.panel.setAlignment('center');
frame.panelViewBar.setVisible('output', false);
frame.panelViewBar.setBadgeVisible('output', false);
frame.panelViewBar.setBadge('output', 3);
const canAlign: boolean = frame.panel.canAlign.value;
void canAlign;
frame.openBottomPanel('output');
frame.panel.hide();
frame.dispose();
// @ts-expect-error Physical docking is limited to four positions.
frame.panel.setPosition('floating');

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
