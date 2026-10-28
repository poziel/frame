import {expect, test} from 'bun:test';
import {watch} from 'vue';
import {PanelRegistry} from '../packages/core/src/framework/views/panelRegistry';
import {PlacementLayout} from '../packages/core/src/framework/layout/placementLayout';
import type {CommandOptions} from '../packages/core/src/framework/commands/command';

test('generated commands follow view membership and registration cleanup', () => {
  const commands = new Map<string, CommandOptions>();
  const panels = new PanelRegistry(undefined, {
    registerCommand: (command) => {
      if (commands.has(command.id)) throw new Error('Duplicate command');
      commands.set(command.id, command);
      return () => {
        commands.delete(command.id);
      };
    },
  });
  const source = panels.register({id: 'source', label: 'Source'}).controller;
  const removeTarget = panels.register({id: 'target', label: 'Target'});
  const cleanup = source.registerView({
    id: 'v',
    label: 'View',
    component: {render: () => null},
  });
  const id = panels.getViewCommand('v')!;
  const command = commands.get(id)!;
  panels.moveView('v', {panelId: 'target', activate: false});
  expect(panels.getViewCommand('v')).toBe(id);
  command.run();
  expect(removeTarget.controller.selectedViewId.value).toBe('v');
  expect(removeTarget.controller.visible.value).toBe(true);
  removeTarget();
  expect(typeof command.enabled === 'function' && command.enabled()).toBe(
    false
  );
  cleanup();
  expect(commands.has(id)).toBe(false);
  source.registerView({
    id: 'new',
    label: 'New',
    component: {render: () => null},
  });
  panels.dispose();
  expect(commands.size).toBe(0);
});

test('panel movement delegates geometry and preserves content and selector identity', () => {
  const layout = new PlacementLayout({
    id: 'root',
    kind: 'split',
    axis: 'x',
    children: [
      {
        node: {
          id: 'panel-leaf',
          kind: 'surface',
          surface: {kind: 'panel', id: 'explorer'},
        },
        size: {px: 250},
        min: 100,
      },
      {node: {id: 'workspace', kind: 'workspace'}, size: {weight: 1}, min: 200},
    ],
  });
  const panels = new PanelRegistry(layout);
  const panel = panels.register({id: 'explorer', label: 'Explorer'}).controller;
  panel.registerView({
    id: 'files',
    label: 'Files',
    component: {render: () => null},
  });
  panel.open('files');
  const content = panel.views.value[0],
    bar = panel.bars.get('main')!;
  bar.setDisplay('icons');
  expect(panel.move('workspace', 'below').ok).toBe(true);
  expect(layout.root.value.kind === 'split' && layout.root.value.axis).toBe(
    'y'
  );
  expect(panel.views.value[0]).toBe(content);
  expect(panel.selectedViewId.value).toBe('files');
  expect(panel.bars.get('main')).toBe(bar);
  expect(bar.display.value).toBe('icons');
  panel.disable();
  const revision = layout.revision;
  expect(panel.move('workspace', 'above').ok).toBe(false);
  expect(layout.revision).toBe(revision);
});

const view = (id: string) => ({id, label: id, component: {render: () => null}});

test('panels have stable host identities and isolated state', () => {
  const panels = new PanelRegistry(),
    other = new PanelRegistry();
  const remove = panels.register({id: 'explorer', label: 'Explorer'});
  const panel = remove.controller;
  expect(panel.id).toBe('explorer');
  expect(panel.label).toBe('Explorer');
  expect(panel.bars.items.value.map((bar) => bar.id)).toEqual(['main']);
  expect(panel.visible.value).toBe(false);
  expect(other.get('explorer')).toBeUndefined();
  expect(() => panels.register({id: 'explorer', label: 'Duplicate'})).toThrow();
  remove();
  panels.register({id: 'explorer', label: 'New'});
  remove();
  expect(panels.get('explorer')?.label).toBe('New');
});

test('opening, selection, hiding and availability remain separate', () => {
  const panels = new PanelRegistry();
  const panel = panels.register({id: 'layers', label: 'Layers'}).controller;
  panel.registerView(view('one'));
  panel.registerView(view('two'));
  expect(panel.selectedViewId.value).toBe('one');
  expect(panel.select('two')).toBe(true);
  expect(panel.visible.value).toBe(false);
  expect(panel.open()).toBe(true);
  panel.setViewVisible('two', false);
  expect(panel.selectedViewId.value).toBe('one');
  expect(panel.open('two')).toBe(true);
  panel.disable();
  expect(panel.open()).toBe(false);
  expect(panel.views.value).toHaveLength(2);
  panel.enable();
  expect(panel.visible.value).toBe(false);
  expect(panel.selectedViewId.value).toBe('two');
  panel.setViewAvailable('two', false);
  expect(panel.open('two')).toBe(false);
  expect(panel.selectedViewId.value).toBe('one');
});

test('multiple bars mirror one selection with independent visibility', () => {
  const panels = new PanelRegistry();
  const panel = panels.register({id: 'p', label: 'Panel'}).controller;
  panel.registerView(view('a'));
  panel.registerView(view('b'));
  const first = panel.bars.get('main')!;
  const second = panel.bars.register({id: 'footer', edge: 'bottom'}).controller;
  first.setItemVisible('a', false);
  expect(first.items.value.map((item) => item.id)).toEqual(['b']);
  expect(second.items.value.map((item) => item.id)).toEqual(['a', 'b']);
  second.select('b');
  expect(first.selectedViewId.value).toBe('b');
  expect(second.selectedViewId.value).toBe('b');
  first.setVisible(false);
  second.setVisible(false);
  expect(panel.visible.value).toBe(true);
  expect(panel.views.value).toHaveLength(2);
});

test('view movement preserves definition and cleanup ownership', () => {
  const panels = new PanelRegistry();
  const source = panels.register({id: 'source', label: 'Source'}).controller;
  const target = panels.register({id: 'target', label: 'Target'}).controller;
  const remove = source.registerView(view('moving'));
  source.registerView(view('remaining'));
  const original = source.views.value[0];
  source.open('moving');
  expect(panels.moveView('moving', {panelId: 'target'})).toBe(true);
  expect(target.views.value[0]).toBe(original);
  expect(source.selectedViewId.value).toBe('remaining');
  expect(source.visible.value).toBe(true);
  expect(target.selectedViewId.value).toBe('moving');
  expect(target.visible.value).toBe(true);
  remove();
  expect(target.views.value).toHaveLength(0);
  target.registerView(view('moving'));
  remove();
  expect(target.views.value).toHaveLength(1);
});

test('invalid transfers and duplicate view IDs are atomic', () => {
  const panels = new PanelRegistry();
  const one = panels.register({id: 'one', label: 'One'}).controller;
  const two = panels.register({id: 'two', label: 'Two'}).controller;
  one.registerView(view('v'));
  two.disable();
  expect(() => two.registerView(view('v'))).toThrow();
  expect(panels.moveView('v', {panelId: 'two'})).toBe(false);
  two.enable();
  expect(panels.moveView('v', {panelId: 'two', before: 'missing'})).toBe(false);
  expect(one.views.value.map((item) => item.id)).toEqual(['v']);
  expect(two.views.value).toEqual([]);
});

test('panel removal parks views while registry disposal releases them', () => {
  const panels = new PanelRegistry();
  const remove = panels.register({id: 'p', label: 'Panel'});
  const panel = remove.controller;
  const cleanup = panel.registerView(view('v'));
  expect(panels.remove('p')).toBe(false);
  remove();
  expect(panels.getView('v')).toBeDefined();
  expect(panel.open()).toBe(false);
  panels.register({id: 'q', label: 'Destination'});
  expect(panels.moveView('v', {panelId: 'q'})).toBe(true);
  cleanup();
  expect(panels.getView('v')).toBeUndefined();
  panels.dispose();
  expect(panels.items.value).toEqual([]);
  expect(() => panels.register({id: 'late', label: 'Late'})).toThrow();
});

test('stale panels and selectors cannot observe or change replacement registrations', () => {
  const panels = new PanelRegistry();
  const remove = panels.register({id: 'p', label: 'Old'});
  const old = remove.controller;
  old.registerView(view('old-view'));
  const bar = old.bars.get('main')!;
  remove();
  const replacement = panels.register({id: 'p', label: 'New'}).controller;
  replacement.registerView(view('new-view'));
  expect(old.views.value).toEqual([]);
  expect(bar.items.value).toEqual([]);
  expect(bar.select('new-view')).toBe(false);
  expect(old.open('new-view')).toBe(false);
  expect(replacement.visible.value).toBe(false);
});

test('bar cleanup cannot remove a later bar with the same identity', () => {
  const panels = new PanelRegistry();
  const panel = panels.register({id: 'p', label: 'Panel', bars: []}).controller;
  const remove = panel.bars.register({id: 'tools'});
  remove();
  const current = panel.bars.register({id: 'tools'}).controller;
  remove();
  expect(panel.bars.get('tools')).toBe(current);
});

test('view availability is reactive in definitions and shared selectors', () => {
  const panels = new PanelRegistry();
  const panel = panels.register({id: 'p', label: 'Panel'}).controller;
  panel.registerView(view('a'));
  panel.registerView(view('b'));
  const original = panel.views.value[0];
  const bar = panel.bars.get('main')!;
  panel.setViewAvailable('a', false);
  expect(original?.available).toBe(false);
  expect(bar.items.value.map((item) => item.id)).toEqual(['b']);
  panel.setViewAvailable('a', true);
  expect(bar.items.value.map((item) => item.id)).toEqual(['a', 'b']);
  panel.setViewVisible('a', false);
  expect(original?.visible).toBe(false);
  expect(bar.items.value.map((item) => item.id)).toEqual(['a', 'b']);
});

test('selector availability depends on its panel without changing explicit bar visibility', () => {
  const panels = new PanelRegistry();
  const panel = panels.register({id: 'p', label: 'Panel'}).controller;
  panel.registerView(view('v'));
  const bar = panel.bars.get('main')!;
  panel.disable();
  expect(bar.available.value).toBe(false);
  expect(bar.select('v')).toBe(false);
  panel.enable();
  expect(bar.available.value).toBe(true);
  bar.setVisible(false);
  expect(bar.available.value).toBe(true);
});

test('command hooks cannot revive a disposed registry or leak their command', () => {
  let cleaned = 0;
  const panels = new PanelRegistry(undefined, {
    registerCommand: () => {
      panels.dispose();
      return () => {
        cleaned++;
      };
    },
  });
  const panel = panels.register({id: 'p', label: 'Panel'}).controller;
  expect(() => panel.registerView(view('v'))).toThrow();
  expect(panels.getView('v')).toBeUndefined();
  expect(panels.items.value).toEqual([]);
  expect(cleaned).toBe(1);
});

test('nonactivating transfer preserves an empty destination selection', () => {
  const panels = new PanelRegistry();
  const source = panels.register({id: 'source', label: 'Source'}).controller;
  const target = panels.register({id: 'target', label: 'Target'}).controller;
  source.registerView(view('v'));
  expect(panels.moveView('v', {panelId: 'target', activate: false})).toBe(true);
  expect(target.selectedViewId.value).toBeNull();
  expect(target.visible.value).toBe(false);
});

test('synchronous observer cleanup cannot interrupt a view transfer', () => {
  const panels = new PanelRegistry();
  const source = panels.register({id: 'source', label: 'Source'}).controller;
  const removeTarget = panels.register({id: 'target', label: 'Target'});
  const cleanup = source.registerView(view('v'));
  const stop = watch(
    () => source.views.value.length,
    () => removeTarget(),
    {flush: 'sync'}
  );
  expect(panels.moveView('v', {panelId: 'target'})).toBe(true);
  expect(panels.get('target')).toBeUndefined();
  expect(source.views.value).toEqual([]);
  expect(panels.getView('v')).toBeDefined();
  cleanup();
  expect(panels.getView('v')).toBeUndefined();
  stop();
});
