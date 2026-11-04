import {expect, test} from 'bun:test';
import {
  defaultLayout,
  layoutGeometry,
  maximizedRegionBounds,
} from '../packages/core/src/framework/layout/layout';
import {createFrame} from '../packages/core/src/framework/frame';

test('maximized panel coverage follows alignment and preserves the activity rail on either side', () => {
  for (const primarySide of ['left', 'right'] as const)
    for (const panelAlignment of [
      'left',
      'right',
      'center',
      'justify',
    ] as const) {
      const layout = {
        ...defaultLayout(),
        primarySide,
        panelAlignment,
        primarySidebarVisible: true,
        secondarySidebarVisible: true,
        panelVisible: true,
        maximizedRegion: 'bottom' as const,
      };
      const g = layoutGeometry(layout, 1280, 800);
      const bounds = maximizedRegionBounds(layout, 1280, 800)!;
      expect(bounds.top).toBe(0);
      expect(bounds.height).toBe(800);
      expect(bounds.primary).toBe(
        panelAlignment === 'left' || panelAlignment === 'justify'
      );
      expect(bounds.secondary).toBe(
        panelAlignment === 'right' || panelAlignment === 'justify'
      );
      expect(
        primarySide === 'left' ? bounds.left : bounds.right
      ).toBeGreaterThanOrEqual(g.rail);
      expect(layout.panelHeight).toBe(240);
    }
});
test('secondary maximizes across all regions, and disabling the view bar removes its reserved space', () => {
  const layout = {
    ...defaultLayout(),
    maximizedRegion: 'secondary' as const,
    secondarySidebarVisible: true,
  };
  expect(maximizedRegionBounds(layout, 1000, 800)?.width).toBe(954);
  layout.primaryViewBarVisible = false;
  expect(maximizedRegionBounds(layout, 1000, 800)?.width).toBe(1000);
  layout.secondarySidebarVisible = false;
  expect(maximizedRegionBounds(layout, 1000, 800)).toBeUndefined();
});
test('closing, disabling or resetting a maximized panel restores unchanged placement', () => {
  const frame = createFrame();
  const panel = frame.panels.register({
    id: 'detail',
    label: 'Detail',
    placement: {edge: 'right'},
  }).controller;
  panel.registerItem({
    id: 'one',
    label: 'One',
    maximizable: true,
    component: {render: () => null},
  });
  panel.open('one');
  frame.captureLayoutDefaults();
  const geometry = frame.placement.exportSnapshot();
  expect(panel.maximize()).toBe(true);
  panel.close();
  expect(panel.maximized.value).toBe(false);
  panel.open();
  panel.maximize();
  panel.disable();
  expect(panel.maximized.value).toBe(false);
  panel.enable();
  panel.open();
  panel.maximize();
  frame.resetLayout();
  expect(panel.maximized.value).toBe(false);
  expect(frame.placement.exportSnapshot()).toEqual(geometry);
  frame.dispose();
});
