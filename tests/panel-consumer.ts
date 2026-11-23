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

// Canonical and deprecated names remain assignable at the built package boundary.
const menus = unified.surfaces.menus;
const legacyMenus: typeof menus = unified.surfaces.navigationBars;
const menuItem: import('@frame/core').MenuItem = {
  id: 'help',
  type: 'link',
  label: 'Help',
  href: '/help',
};
const legacyMenuItem: import('@frame/core').NavigationItem = menuItem;
const menuDefinition: import('@frame/core').MenuSurfaceDefinition = {
  id: 'tools',
  label: 'Tools',
  items: [legacyMenuItem],
};
const legacyMenuDefinition: import('@frame/core').NavigationBarSurfaceDefinition =
  menuDefinition;
const menuController: import('@frame/core').MenuSurface =
  menus.register(legacyMenuDefinition).controller;
const legacyMenuController: import('@frame/core').NavigationBarSurface =
  menuController;
const itemBadge: import('@frame/core').ItemBadge = '1';
const legacyBadge: import('@frame/core').ViewBadge = itemBadge;
const panelDisplay: import('@frame/core').PanelBarDisplay = 'both';
const panelSize: import('@frame/core').PanelBarSize = 'compact';
void [legacyMenus, legacyMenuController, legacyBadge, panelDisplay, panelSize];
