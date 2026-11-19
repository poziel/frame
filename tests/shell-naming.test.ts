import {expect, test} from 'bun:test';
import {createFrame} from '../packages/core/src/framework/frame';
import {MenuSurface} from '../packages/core/src/framework/views/menuSurface';
import {NavigationBarSurface} from '../packages/core/src/framework/views/navigationBarsSurface';
import type {MenuItem} from '../packages/core/src/framework/views/menuItems';
import type {NavigationItem} from '../packages/core/src/framework/views/navigationItems';

test('canonical and deprecated menu APIs share registration, permissions and exact cleanup', async () => {
  const frame = createFrame();
  const other = createFrame();
  let calls = 0;
  const contribution: MenuItem & NavigationItem = {
    id: 'run',
    type: 'action',
    label: 'Run',
    run: () => {
      calls++;
    },
  };
  try {
    expect(NavigationBarSurface).toBe(MenuSurface);
    expect(frame.surfaces.navigationBars).toBe(frame.surfaces.menus);
    const remove = frame.surfaces.menus.register({
      id: 'tools',
      label: 'Tools',
      items: [contribution],
      placement: {edge: 'left'},
    });
    const menu = remove.controller;
    expect(menu).toBeInstanceOf(NavigationBarSurface);
    expect(frame.surfaces.navigationBars.get('tools')).toBe(menu);
    expect(other.surfaces.menus.get('tools')).toBeUndefined();
    expect(() =>
      frame.surfaces.navigationBars.register({id: 'tools', label: 'Duplicate'})
    ).toThrow();
    expect(await menu.activate('run')).toBe(true);
    menu.disable();
    expect(menu.show()).toBe(false);
    expect(await menu.activate('run')).toBe(false);
    menu.enable();
    expect(menu.visible.value).toBe(false);
    expect(menu.show()).toBe(true);
    remove();
    const replacement = frame.surfaces.navigationBars.register({
      id: 'tools',
      label: 'Replacement',
    });
    remove();
    expect(frame.surfaces.menus.get('tools')).toBe(replacement.controller);
    expect(calls).toBe(1);
    frame.dispose();
    expect(await menu.activate('run')).toBe(false);
    expect(frame.surfaces.menus.items.value).toEqual([]);
  } finally {
    frame.dispose();
    other.dispose();
  }
});

test('canonical menu registrations retain v2 saved layouts and dormant identity without conversion', () => {
  const source = createFrame();
  const restored = createFrame();
  try {
    const menu = source.surfaces.menus.register({
      id: 'tools',
      label: 'Tools',
      placement: {edge: 'right'},
      display: 'text',
      items: [{id: 'help', type: 'link', label: 'Help', href: '/help'}],
    }).controller;
    menu.hide();
    const snapshot = JSON.parse(JSON.stringify(source.exportLayout()));
    expect(snapshot.version).toBe(2);
    expect(
      snapshot.navigationBars.map((entry: {id: string}) => entry.id)
    ).toEqual(['tools']);
    expect(menu.ref).toEqual({kind: 'navigationBar', id: 'tools'});
    expect(restored.restoreLayout(snapshot)).toEqual({ok: true});
    const next = restored.surfaces.menus.register({
      id: 'tools',
      label: 'Restored',
    }).controller;
    expect(next.display.value).toBe('text');
    expect(next.visible.value).toBe(false);
    expect(restored.placement.nodeFor(next.ref)).toBeDefined();
    expect(restored.exportLayout().navigationBars).toEqual(
      snapshot.navigationBars
    );
    expect(restored.exportLayout().placement).toEqual(snapshot.placement);
  } finally {
    source.dispose();
    restored.dispose();
  }
});
