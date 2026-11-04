import {createFrame, type PanelBarDefinition} from '@frame/core';

const options: PanelBarDefinition = {
  id: 'main',
  display: 'icons',
  size: 'compact',
  hidden: ['chat'],
  hiddenBadges: ['chat'],
};
const frame = createFrame();
const panel = frame.panels.register({
  id: 'assistant',
  label: 'Assistant',
  placement: {edge: 'right'},
  bars: [options],
}).controller;
const remove = panel.registerItem({
  id: 'chat',
  label: 'Chat',
  badge: 3,
  component: {render: () => null},
});
const bar = panel.bars.get('main')!;
const display: NonNullable<PanelBarDefinition['display']> = bar.display.value;
const size: NonNullable<PanelBarDefinition['size']> = bar.size.value;
bar.setDisplay(display);
bar.setSize(size);
bar.setItemVisible('chat', false);
bar.setBadgeVisible('chat', false);
bar.setBadge('chat', 0);
bar.setEdge('left');
panel.open('chat');
remove();
frame.dispose();
// @ts-expect-error Display is a closed set.
bar.setDisplay('flex');
