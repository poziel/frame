import {expect, test} from 'bun:test';
import {PanelRegistry} from '../packages/core/src/framework/views/panelRegistry';
import type {PanelViewDefinition} from '../packages/core/src/framework/views/panelTypes';

/** Stable component contribution used by membership tests. */
function leaf(id: string): PanelViewDefinition {
  return {id, label: id, component: {render: () => null}};
}

test('groups register atomic global identities and retain child ownership across moves', () => {
  const registry = new PanelRegistry();
  const a = registry.register({id: 'a', label: 'A'}).controller;
  const b = registry.register({id: 'b', label: 'B'}).controller;
  const remove = a.registerView({
    id: 'group',
    label: 'Group',
    children: [
      leaf('x'),
      {id: 'nested', label: 'Nested', children: [leaf('y')]},
    ],
  });
  expect(registry.allViews.value.map((view) => view.id)).toEqual(['x', 'y']);
  expect(a.open('y')).toBe(true);
  expect(a.selectedViewId.value).toBe('group');
  const original = registry.getView('y');
  expect(registry.moveView('group', {panelId: 'b'})).toBe(true);
  expect(registry.getViewPanel('y')).toBe(b);
  expect(registry.getView('y')).toBe(original);
  expect(registry.moveView('y', {panelId: 'a'})).toBe(true);
  expect(registry.getView('nested')?.children).toEqual([]);
  expect(a.selectedViewId.value).toBe('y');
  expect(registry.moveView('group', {panelId: 'b', parentId: 'nested'})).toBe(
    false
  );
  remove();
  expect(registry.allViews.value).toEqual([]);
  expect(a.views.value).toEqual([]);
  expect(b.views.value).toEqual([]);
});

test('group registration rejects mixed content, cycles and duplicate descendants atomically', () => {
  const registry = new PanelRegistry();
  const panel = registry.register({id: 'p', label: 'Panel'}).controller;
  expect(() =>
    panel.registerView({
      id: 'mixed',
      label: 'Mixed',
      component: {},
      children: [],
    } as unknown as PanelViewDefinition)
  ).toThrow();
  expect(() =>
    panel.registerView({
      id: 'group',
      label: 'Group',
      children: [leaf('same'), leaf('same')],
    })
  ).toThrow();
  expect(registry.getView('group')).toBeUndefined();
  expect(registry.allViews.value).toEqual([]);
  panel.registerView({id: 'group', label: 'Group', children: [leaf('child')]});
  panel.setViewCollapsed('group', true);
  expect(registry.getView('group')?.collapsed).toBe(true);
  panel.setViewAvailable('group', false);
  expect(panel.open('child')).toBe(false);
  panel.setViewAvailable('group', true);
  expect(panel.open('child')).toBe(true);
  panel.setViewVisible('child', false);
  expect(registry.getView('child')?.visible).toBe(false);
  panel.setViewVisible('group', false);
  expect(panel.open('child')).toBe(true);
  expect(registry.getView('group')?.visible).toBe(true);
  expect(registry.getView('group')?.collapsed).toBe(false);
});

test('presentation round trips membership, groups and independent selector preferences', () => {
  const registry = new PanelRegistry();
  const a = registry.register({
    id: 'a',
    label: 'A',
    bars: [{id: 'first', allowAddSeparator: true}, {id: 'second'}],
  }).controller;
  const b = registry.register({id: 'b', label: 'B'}).controller;
  a.registerView({
    id: 'group',
    label: 'Group',
    children: [leaf('one'), leaf('two')],
  });
  a.registerView(leaf('other'));
  a.open('group');
  a.setViewCollapsed('group', true);
  a.setViewVisible('two', false);
  const bar = a.bars.get('first')!;
  bar.setDisplay('icons');
  bar.setSize('compact');
  bar.setItemVisible('other', false);
  bar.setBadge('group', 4);
  bar.setBadgeVisible('group', false);
  const separator = bar.addSeparator('other');
  expect(separator).toBeDefined();
  const saved = registry.exportState();
  expect(registry.validateState(saved)).toEqual([]);
  expect(JSON.stringify(saved)).not.toContain('component');
  expect(JSON.stringify(saved)).not.toContain('available');
  expect(registry.setDefault(saved)).toBe(true);
  registry.moveView('one', {panelId: 'b'});
  a.setViewCollapsed('group', false);
  bar.setDisplay('text');
  expect(registry.reset()).toBe(true);
  expect(registry.getViewPanel('one')).toBe(a);
  expect(registry.getView('group')?.children?.map((view) => view.id)).toEqual([
    'one',
    'two',
  ]);
  expect(bar.getItemState('group')).toEqual({
    visible: true,
    badgeVisible: false,
    badge: 4,
  });
  expect(bar.separators.value[0]?.id).toBe(separator);
  expect(registry.exportState()).toEqual(saved);
  expect(b.views.value).toEqual([]);
});

test('invalid presentation restore is atomic and cannot restore host grants', () => {
  const registry = new PanelRegistry();
  const panel = registry.register({id: 'p', label: 'P'}).controller;
  panel.registerView(leaf('v'));
  panel.open('v');
  const before = registry.exportState();
  const broken = structuredClone(before);
  broken.views[0]!.children = ['v'];
  broken.views[0]!.parentId = 'v';
  expect(registry.validateState(broken).length).toBeGreaterThan(0);
  expect(registry.restoreState(broken)).toBe(false);
  expect(registry.exportState()).toEqual(before);
  panel.disable();
  panel.setViewAvailable('v', false);
  expect(registry.restoreState(before)).toBe(true);
  expect(panel.available.value).toBe(false);
  expect(registry.getView('v')?.available).toBe(false);
  expect(panel.open('v')).toBe(false);
});

test('restore before registration retains dormant hierarchy, selection and selector preferences', () => {
  const source = new PanelRegistry();
  const original = source.register({id: 'p', label: 'P'}).controller;
  original.registerView({id: 'g', label: 'Group', children: [leaf('c')]});
  original.open('g');
  original.setViewCollapsed('g', true);
  original.bars.get('main')!.setDisplay('icons');
  const saved = source.exportState();
  const late = new PanelRegistry();
  expect(late.restoreState(saved)).toBe(true);
  expect(late.exportState()).toEqual(saved);
  const panel = late.register({id: 'p', label: 'Late'}).controller;
  panel.registerView({id: 'g', label: 'Late group', children: [leaf('c')]});
  expect(panel.selectedViewId.value).toBe('g');
  expect(panel.visible.value).toBe(true);
  expect(panel.bars.get('main')!.display.value).toBe('icons');
  expect(late.getViewPanel('c')).toBe(panel);
  expect(late.getView('g')?.collapsed).toBe(true);
  expect(late.exportState()).toEqual(saved);
});

test('late selected roots and late selector identities consume their saved preferences', () => {
  const source = new PanelRegistry();
  const panel = source.register({
    id: 'p',
    label: 'P',
    bars: [{id: 'late', display: 'icons'}],
  }).controller;
  panel.registerView(leaf('first'));
  panel.registerView(leaf('second'));
  panel.open('second');
  const saved = source.exportState();
  const late = new PanelRegistry();
  late.restoreState(saved);
  const current = late.register({id: 'p', label: 'P', bars: []}).controller;
  current.registerView(leaf('first'));
  current.registerView(leaf('second'));
  expect(current.selectedViewId.value).toBe('second');
  const bar = current.bars.register({id: 'late'}).controller;
  expect(bar.display.value).toBe('icons');
  expect(late.validateState(late.exportState())).toEqual([]);
});

test('snapshot preserves an intentionally empty selection after a nonactivating transfer', () => {
  const registry = new PanelRegistry();
  const source = registry.register({id: 'source', label: 'Source'}).controller;
  const target = registry.register({id: 'target', label: 'Target'}).controller;
  source.registerView(leaf('v'));
  registry.moveView('v', {panelId: 'target', activate: false});
  const snapshot = registry.exportState();
  target.open('v');
  expect(registry.restoreState(snapshot)).toBe(true);
  expect(target.selectedViewId.value).toBeNull();
  expect(target.visible.value).toBe(false);
  expect(registry.exportState()).toEqual(snapshot);
});

test('selector snapshots cannot restore separator removal grants or replace host ownership', () => {
  const source = new PanelRegistry();
  const original = source.register({id: 'p', label: 'P'}).controller;
  original.bars
    .get('main')!
    .registerSeparator({id: 'fixed', allowRemove: true});
  const saved = source.exportState();
  expect(JSON.stringify(saved)).not.toContain('allowRemove');
  const destination = new PanelRegistry();
  const current = destination.register({id: 'p', label: 'P'}).controller;
  const cleanup = current.bars
    .get('main')!
    .registerSeparator({id: 'fixed', allowRemove: false});
  expect(destination.restoreState(saved)).toBe(true);
  expect(current.bars.get('main')!.removeSeparator('fixed')).toBe(false);
  cleanup();
  expect(current.bars.get('main')!.separators.value).toEqual([]);
});
