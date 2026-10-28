import {expect, test} from 'bun:test';
import {Frame} from '../packages/core/src/framework/frame';
import {watch} from 'vue';

test('Frame owns generic panels and shared placement with isolated disposal', () => {
  const frame = new Frame({layout: {user: {move: true}}});
  const other = new Frame();
  const panel = frame.panels.register({
    id: 'explorer',
    label: 'Explorer',
    placement: {edge: 'left'},
  }).controller;
  panel.registerView({
    id: 'files',
    label: 'Files',
    component: {render: () => null},
  });
  panel.open('files');
  expect(
    frame.placement.nodeFor({kind: 'panel', id: 'explorer'})
  ).toBeDefined();
  expect(other.panels.get('explorer')).toBeUndefined();
  expect(frame.placement.root.value.kind).toBe('split');
  frame.dispose();
  other.dispose();
  expect(frame.panels.items.value).toEqual([]);
  expect(panel.open()).toBe(false);
});

test('full snapshots round trip without restoring grants or caller resources', () => {
  const frame = new Frame({layout: {floating: true, user: {move: true}}});
  const panel = frame.panels.register({
    id: 'layers',
    label: 'Layers',
    placement: {edge: 'right'},
  }).controller;
  panel.registerView({id: 'v', label: 'View', component: {render: () => null}});
  panel.open('v');
  const nav = frame.surfaces.navigationBars.register({
    id: 'main',
    label: 'Main',
    placement: {edge: 'top'},
    items: [{id: 'action', type: 'action', label: 'Run', run: () => {}}],
  }).controller;
  const dock = frame.surfaces.docks.register({
    id: 'tools',
    label: 'Tools',
    placement: {edge: 'left'},
    component: {render: () => null},
  }).controller;
  frame.captureLayoutDefaults();
  const snapshot = JSON.parse(JSON.stringify(frame.exportLayout()));
  nav.setDisplay('text');
  dock.hide();
  panel.close();
  expect(frame.restoreLayout(snapshot).ok).toBe(true);
  expect(panel.visible.value).toBe(true);
  expect(dock.visible.value).toBe(true);
  expect(nav.display.value).toBe('icons');
  panel.disable();
  expect(frame.restoreLayout(snapshot).ok).toBe(true);
  expect(panel.available.value).toBe(false);
  const before = frame.exportLayout();
  snapshot.panels.panels.push(snapshot.panels.panels[0]);
  expect(frame.restoreLayout(snapshot).ok).toBe(false);
  expect(frame.exportLayout()).toEqual(before);
  frame.dispose();
});

test('restore before registration retains late identities and feature gates', () => {
  const source = new Frame();
  const original = source.panels.register({
    id: 'p',
    label: 'Panel',
    placement: {edge: 'left'},
  }).controller;
  original.registerView({
    id: 'v',
    label: 'View',
    component: {render: () => null},
  });
  original.open('v');
  const snapshot = source.exportLayout();
  const destination = new Frame();
  expect(destination.restoreLayout(snapshot).ok).toBe(true);
  const late = destination.panels.register({
    id: 'p',
    label: 'Panel',
  }).controller;
  late.registerView({id: 'v', label: 'View', component: {render: () => null}});
  expect(late.selectedViewId.value).toBe('v');
  expect(late.visible.value).toBe(true);
  destination.features.setAvailable(late.featureId, false);
  expect(late.available.value).toBe(false);
  expect(late.open()).toBe(false);
  source.dispose();
  destination.dispose();
});

test('restored navigation preferences survive item registration after the bar', () => {
  const source = new Frame();
  const bar = source.surfaces.navigationBars.register({
    id: 'n',
    label: 'Nav',
    items: [{id: 'a', type: 'link', label: 'A', href: '/a'}],
  }).controller;
  bar.setItemVisible('a', false);
  bar.setBadge('a', 9);
  const snapshot = source.exportLayout();
  const destination = new Frame();
  destination.restoreLayout(snapshot);
  const late = destination.surfaces.navigationBars.register({
    id: 'n',
    label: 'Nav',
  }).controller;
  expect(destination.exportLayout().navigationBars[0]?.items[0]?.id).toBe('a');
  late.registerItem({id: 'a', type: 'link', label: 'A', href: '/a'});
  expect(late.getItemState('a')?.visible).toBe(false);
  expect(late.getItemState('a')?.badge).toBe(9);
  source.dispose();
  destination.dispose();
});

test('restore rolls geometry back if synchronous observers revoke panel acceptance', () => {
  const frame = new Frame();
  const definition = {
    id: 'target',
    label: 'Target',
    acceptsViews: true,
    placement: {edge: 'left' as const},
  };
  const target = frame.panels.register(definition).controller;
  const source = frame.panels.register({
    id: 'source',
    label: 'Source',
    placement: {edge: 'right'},
  }).controller;
  target.registerView({
    id: 'v',
    label: 'View',
    component: {render: () => null},
  });
  const saved = frame.exportLayout();
  frame.panels.moveView('v', {panelId: 'source'});
  frame.placement.place({kind: 'panel', id: 'target'}, {edge: 'bottom'});
  const before = frame.placement.exportSnapshot();
  const stop = watch(
    frame.placement.root,
    () => {
      definition.acceptsViews = false;
    },
    {flush: 'sync'}
  );
  expect(frame.restoreLayout(saved).ok).toBe(false);
  expect(frame.placement.exportSnapshot()).toEqual(before);
  expect(source.views.value[0]?.id).toBe('v');
  stop();
  frame.dispose();
});

test('initial disabled panels retain intended placement without allowing movement', () => {
  const frame = new Frame();
  const panel = frame.panels.register({
    id: 'disabled',
    label: 'Disabled',
    available: false,
    placement: {edge: 'left'},
  }).controller;
  expect(frame.placement.nodeFor({kind: 'panel', id: panel.id})).toBeDefined();
  expect(panel.open()).toBe(false);
  expect(panel.move('workspace', 'below').ok).toBe(false);
  panel.enable();
  expect(panel.visible.value).toBe(false);
  frame.dispose();
});

test('shell availability closes every contribution and prevents navigation actions', async () => {
  const frame = new Frame();
  let calls = 0;
  const nav = frame.surfaces.navigationBars.register({
    id: 'n',
    label: 'Nav',
    items: [
      {
        id: 'run',
        type: 'action',
        label: 'Run',
        run: () => {
          calls++;
        },
      },
    ],
    placement: {edge: 'top'},
  }).controller;
  const dock = frame.surfaces.docks.register({
    id: 'd',
    label: 'Dock',
    component: {render: () => null},
    placement: {edge: 'left'},
  }).controller;
  frame.features.setAvailable('shell', false);
  expect(nav.available.value).toBe(false);
  expect(dock.available.value).toBe(false);
  expect(await nav.activate('run')).toBe(false);
  expect(calls).toBe(0);
  frame.features.setAvailable('shell', true);
  expect(nav.visible.value).toBe(false);
  expect(dock.visible.value).toBe(false);
  frame.dispose();
});

test('trusted snapshot order is restored while user item locks stay authoritative', () => {
  const frame = new Frame({layout: {user: {reorder: true}}});
  const bar = frame.surfaces.navigationBars.register({
    id: 'n',
    label: 'Nav',
    items: [
      {id: 'a', type: 'action', label: 'A', draggable: false, run: () => {}},
      {id: 'b', type: 'action', label: 'B', run: () => {}},
    ],
  }).controller;
  const snapshot = frame.exportLayout();
  snapshot.navigationBars[0]!.order = ['b', 'a'];
  expect(frame.restoreLayout(snapshot).ok).toBe(true);
  expect(bar.items.value.map((item) => item.id)).toEqual(['b', 'a']);
  expect(bar.requestMoveItem('a', 'b')).toBe(false);
  frame.dispose();
});

test('dormant navigation items do not undo later live reordering', () => {
  const frame = new Frame();
  const bar = frame.surfaces.navigationBars.register({
    id: 'n',
    label: 'Nav',
    items: [
      {id: 'a', type: 'link', label: 'A', href: '/a'},
      {id: 'b', type: 'link', label: 'B', href: '/b'},
    ],
  }).controller;
  const saved = frame.exportLayout();
  saved.navigationBars[0]!.order.push('c');
  saved.navigationBars[0]!.items.push({
    id: 'c',
    visible: false,
    badgeVisible: true,
  });
  expect(frame.restoreLayout(saved).ok).toBe(true);
  expect(bar.moveItem('b', 'a')).toBe(true);
  expect(bar.items.value.map((item) => item.id)).toEqual(['b', 'a']);
  bar.registerItem({id: 'c', type: 'link', label: 'C', href: '/c'});
  expect(bar.items.value.map((item) => item.id)).toEqual(['b', 'a', 'c']);
  expect(bar.getItemState('c')?.visible).toBe(false);
  frame.dispose();
});

test('split resize and typed attachments enforce participating surface locks', () => {
  const frame = new Frame({layout: {user: {resize: true, move: true}}});
  const panel = frame.panels.register({
    id: 'locked',
    label: 'Locked',
    permissions: {resize: false, move: false},
    placement: {edge: 'left'},
  }).controller;
  const dock = frame.surfaces.docks.register({
    id: 'tools',
    label: 'Tools',
    component: {render: () => null},
    placement: {edge: 'top'},
  }).controller;
  const root = frame.placement.root.value;
  expect(
    frame.placement.request({
      kind: 'resize',
      nodeId: root.id,
      index: 0,
      pixels: 333,
    }).ok
  ).toBe(false);
  expect(
    frame.placement.request({
      kind: 'place',
      surface: dock.ref,
      placement: {
        mode: 'attached',
        target: {kind: 'panel', id: panel.id},
        edge: 'top',
        placement: 'inside',
      },
    }).ok
  ).toBe(false);
  expect(
    frame.placement.place(dock.ref, {
      mode: 'attached',
      target: {kind: 'panel', id: panel.id},
      edge: 'top',
      placement: 'inside',
    }).ok
  ).toBe(true);
  frame.dispose();
});

test('user closing is independent from hiding and never unregisters content', () => {
  const frame = new Frame({layout: {user: {close: true, hide: false}}});
  const panel = frame.panels.register({
    id: 'p',
    label: 'P',
    placement: {edge: 'right'},
  }).controller;
  panel.registerView({id: 'v', label: 'V', component: {render: () => null}});
  panel.open();
  expect(
    frame.requestPresentation({kind: 'panel', id: 'p'}, false, 'hide')
  ).toBe(false);
  expect(
    frame.requestPresentation({kind: 'panel', id: 'p'}, false, 'close')
  ).toBe(true);
  expect(panel.visible.value).toBe(false);
  expect(panel.views.value).toHaveLength(1);
  frame.dispose();
});
