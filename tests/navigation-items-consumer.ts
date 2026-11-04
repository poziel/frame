import {createFrame, type NavigationItem} from '@frame/core';

const frame = createFrame();
const bar = frame.surfaces.navigationBars.register({
  id: 'actions',
  label: 'Actions',
  placement: {edge: 'left'},
  display: 'both',
  size: 'compact',
  collapsed: true,
}).controller;
const panel = frame.panels.register({
  id: 'tools',
  label: 'Tools',
  placement: {edge: 'left'},
}).controller;
const selector = panel.bars.get('main')!;
const item: NavigationItem = {
  id: 'menu',
  type: 'dropdown',
  label: 'Menu',
  items: [
    {
      id: 'link',
      type: 'link',
      label: 'Link',
      href: '#/home',
      onNavigate: async () => {},
    },
    {id: 'divider', type: 'separator'},
    {id: 'action', type: 'action', label: 'Action', run: async () => {}},
  ],
};
bar.registerItem(item);
frame.placement.move(bar.ref, {edge: 'bottom'});
bar.moveItem('menu');
bar.activate('link');
selector.setItemVisible('view', true);
selector.setSize('compact');
selector.setVisible(false);
// @ts-expect-error Navigation links require a destination.
bar.registerItem({id: 'bad-link', type: 'link', label: 'Bad'});
bar.registerItem({
  id: 'bad-view',
  type: 'action',
  label: 'Bad',
  // @ts-expect-error Navigation items cannot contain view content.
  component: {render: () => null},
  run() {},
});
// @ts-expect-error Separators cannot execute.
bar.registerItem({id: 'bad-divider', type: 'separator', run() {}});
bar.registerItem({
  id: 'bad-menu',
  type: 'dropdown',
  label: 'Bad',
  // @ts-expect-error Navigation items cannot contain view content.
  component: {render: () => null},
});
bar.setCollapsed(true);
const removeDivider = selector.registerSeparator({
  id: 'divider',
  before: 'view',
  allowRemove: true,
});
selector.moveSeparator('divider');
removeDivider();
frame.dispose();
