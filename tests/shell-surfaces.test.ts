import {expect, test} from 'bun:test';
import {defineComponent, effectScope, ref, watch} from 'vue';
import {PlacementLayout} from '../packages/core/src/framework/layout/placementLayout';
import {ShellSurfaces} from '../packages/core/src/framework/views/shellSurfaces';

/** Creates an isolated shared geometry authority and contribution registry. */
function setup() {
  const placement = new PlacementLayout({kind: 'workspace', id: 'workspace'});
  const calls: string[] = [];
  const errors: unknown[] = [];
  const surfaces = new ShellSurfaces(placement, {
    navigate: (href) => {
      calls.push(href);
    },
    reportError: (_label, error) => {
      errors.push(error);
    },
  });
  return {placement, surfaces, calls, errors};
}

test('docks retain arbitrary component and input identity through presentation and movement', () => {
  const {placement, surfaces} = setup();
  const component = defineComponent({setup: () => () => null});
  const props = {value: 'retained'};
  const registration = surfaces.docks.register({
    id: 'tools',
    label: 'Tools',
    component,
    props,
    placement: {edge: 'left'},
  });
  const dock = registration.controller;
  expect(surfaces.docks.items.value).toEqual([dock]);
  expect(dock.component).toBe(component);
  expect(dock.props).toBe(props);
  const node = placement.nodeFor(dock.ref);
  dock.hide();
  expect(dock.visible.value).toBe(false);
  expect(placement.nodeFor(dock.ref)).toBe(node);
  dock.disable();
  expect(dock.show()).toBe(false);
  expect(dock.visible.value).toBe(false);
  dock.enable();
  expect(dock.visible.value).toBe(false);
  expect(dock.show()).toBe(true);
  expect(dock.visible.value).toBe(true);
  expect(placement.place(dock.ref, {edge: 'bottom'}).ok).toBe(true);
  expect(dock.component).toBe(component);
  expect(surfaces.docks.get('tools')).toBe(dock);
  dock.update({props: {value: 'updated'}, label: 'Updated'});
  expect(dock.props.value).toBe('updated');
  expect(dock.label).toBe('Updated');
  registration();
  expect(dock.available.value).toBe(false);
  expect(dock.update({label: 'stale'})).toBe(false);
  expect(surfaces.docks.items.value).toEqual([]);
});

test('surface registrations reject duplicates and stale cleanup cannot remove replacements', () => {
  const {surfaces} = setup();
  const component = defineComponent({});
  const remove = surfaces.docks.register({id: 'same', label: 'Old', component});
  expect(() =>
    surfaces.docks.register({id: 'same', label: 'Duplicate', component})
  ).toThrow();
  remove();
  const replacement = surfaces.docks.register({
    id: 'same',
    label: 'New',
    component,
  });
  remove();
  expect(surfaces.docks.get('same')).toBe(replacement.controller);
  const other = setup().surfaces;
  other.docks.register({id: 'same', label: 'Other Frame', component});
  surfaces.dispose();
  surfaces.dispose();
  expect(other.docks.get('same')?.available.value).toBe(true);
  expect(() =>
    surfaces.docks.register({id: 'late', label: 'Late', component})
  ).toThrow();
});

test('navigation bars reuse explicit actions, links, ancestor guards and error reporting', async () => {
  const {surfaces, calls, errors} = setup();
  const remove = surfaces.navigationBars.register({
    id: 'main',
    label: 'Main',
    items: [
      {
        id: 'action',
        type: 'action',
        label: 'Action',
        run: () => {
          calls.push('action');
        },
      },
      {id: 'link', type: 'link', label: 'Link', href: '/home'},
      {
        id: 'menu',
        type: 'dropdown',
        label: 'Menu',
        disabled: true,
        items: [{id: 'child', type: 'link', label: 'Child', href: '/child'}],
      },
      {id: 'separator', type: 'separator'},
      {
        id: 'error',
        type: 'action',
        label: 'Error',
        run: () => {
          throw new Error('expected');
        },
      },
    ],
  });
  const bar = remove.controller;
  expect(calls).toEqual([]);
  expect(await bar.activate('action')).toBe(true);
  expect(await bar.activate('link')).toBe(true);
  expect(await bar.activate('child')).toBe(false);
  expect(await bar.activate('menu')).toBe(false);
  expect(await bar.activate('separator')).toBe(false);
  expect(await bar.activate('error')).toBe(false);
  expect(errors).toHaveLength(1);
  bar.hide();
  expect(await bar.activate('action')).toBe(false);
  bar.show();
  bar.disable();
  expect(await bar.activate('action')).toBe(false);
  bar.enable();
  expect(bar.visible.value).toBe(false);
  bar.show();
  bar.setItemVisible('action', false);
  expect(await bar.activate('action')).toBe(false);
  expect(calls).toEqual(['action', '/home']);
  remove();
  expect(bar.items.value).toEqual([]);
  expect(await bar.activate('link')).toBe(false);
  expect(() => bar.registerItem({id: 'late', type: 'separator'})).toThrow();
});

test('navigation registration is atomic and item cleanup remains exact across bar replacements', () => {
  const {surfaces} = setup();
  expect(() =>
    surfaces.navigationBars.register({
      id: 'invalid',
      label: 'Invalid',
      items: [
        {id: 'a', type: 'separator'},
        {id: 'a', type: 'separator'},
      ],
    })
  ).toThrow();
  expect(surfaces.navigationBars.items.value).toEqual([]);
  const remove = surfaces.navigationBars.register({id: 'bar', label: 'Bar'});
  const bar = remove.controller;
  const clean = bar.registerItem({id: 'a', type: 'separator'});
  clean();
  const fresh = bar.registerItem({id: 'a', type: 'separator'});
  clean();
  expect(bar.find('a')).toBeDefined();
  fresh();
  remove();
  expect(surfaces.navigationBars.get('bar')).toBeUndefined();
});

test('navigation orientation and effective collapse follow placement while retaining preferences', () => {
  const {surfaces, placement} = setup();
  const bar = surfaces.navigationBars.register({
    id: 'tools',
    label: 'Tools',
    placement: {edge: 'left'},
    display: 'both',
    collapsed: true,
  }).controller;
  expect(bar.orientation.value).toBe('vertical');
  expect(bar.effectiveDisplay.value).toBe('icons');
  expect(placement.place(bar.ref, {edge: 'top'}).ok).toBe(true);
  expect(bar.orientation.value).toBe('horizontal');
  expect(bar.effectiveDisplay.value).toBe('both');
  expect(bar.collapsed.value).toBe(true);
  bar.setOrientation('vertical');
  expect(bar.effectiveDisplay.value).toBe('icons');
  bar.setOrientation('auto');
  bar.setSize('compact');
  expect(bar.snapshot()).toMatchObject({
    id: 'tools',
    orientation: 'auto',
    display: 'both',
    size: 'compact',
    collapsed: true,
  });
});

test('independent bars scope item IDs, reorder and retained badges to each bar', () => {
  const {surfaces} = setup();
  const first = surfaces.navigationBars.register({
    id: 'first',
    label: 'First',
    items: [
      {id: 'one', type: 'link', label: 'One', href: '/one'},
      {id: 'two', type: 'separator'},
    ],
  }).controller;
  const second = surfaces.navigationBars.register({
    id: 'second',
    label: 'Second',
    items: [{id: 'one', type: 'link', label: 'Other', href: '/other'}],
  }).controller;
  first.moveItem('two', 'one');
  first.setBadge('one', 3);
  expect(first.items.value.map((item) => item.id)).toEqual(['two', 'one']);
  expect(first.getItemState('one')?.badge).toBe(3);
  expect(second.getItemState('one')?.badge).toBeUndefined();
  surfaces.dispose();
  expect(first.setVisible(true)).toBe(false);
  expect(first.setDisplay('text')).toBe(false);
});

test('surface projection retains intended geometry when hidden, disabled and unregistered', () => {
  const {surfaces, placement} = setup();
  const registration = surfaces.docks.register({
    id: 'retained',
    label: 'Retained',
    component: defineComponent({}),
    placement: {edge: 'right'},
  });
  const dock = registration.controller;
  const original = placement.snapshot();
  expect(placement.projectedRoot.value.kind).toBe('split');
  dock.hide();
  expect(placement.projectedRoot.value.kind).toBe('workspace');
  expect(placement.snapshot()).toEqual(original);
  dock.show();
  expect(placement.projectedRoot.value.kind).toBe('split');
  registration();
  expect(placement.projectedRoot.value.kind).toBe('workspace');
  expect(placement.snapshot()).toEqual(original);
  surfaces.docks.register({
    id: 'retained',
    label: 'Replacement',
    component: defineComponent({}),
  });
  expect(placement.projectedRoot.value.kind).toBe('split');
});

test('surface user grants stay restrictive while trusted construction remains available', () => {
  const placement = new PlacementLayout(
    {kind: 'workspace', id: 'workspace'},
    {user: {move: true}}
  );
  const surfaces = new ShellSurfaces(placement);
  const allowed = surfaces.docks.register({
    id: 'allowed',
    label: 'Allowed',
    component: defineComponent({}),
    placement: {edge: 'left'},
  }).controller;
  const denied = surfaces.docks.register({
    id: 'denied',
    label: 'Denied',
    component: defineComponent({}),
    placement: {edge: 'right'},
    permissions: {move: false},
  }).controller;
  expect(allowed.can('move')).toBe(true);
  expect(denied.can('move')).toBe(false);
  expect(allowed.can('float')).toBe(false);
  allowed.disable();
  expect(allowed.can('move')).toBe(false);
  expect(placement.place(denied.ref, {edge: 'bottom'}).ok).toBe(true);
});

test('external feature availability closes surfaces and blocks activation without reopening on enable', async () => {
  const available = ref(true);
  const placement = new PlacementLayout({kind: 'workspace', id: 'workspace'});
  let calls = 0;
  const surfaces = new ShellSurfaces(
    placement,
    undefined,
    () => available.value
  );
  const caller = effectScope();
  const registration = caller.run(() =>
    surfaces.navigationBars.register({
      id: 'nav',
      label: 'Navigation',
      placement: {edge: 'top'},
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
    })
  )!;
  const dock = surfaces.docks.register({
    id: 'alpha/tools',
    label: 'Tools',
    component: defineComponent({}),
    placement: {edge: 'left'},
  }).controller;
  caller.stop();
  expect(registration.controller.featureId).toBe('frame.navigationBar.nav');
  expect(dock.featureId).toBe('frame.dock.alpha%2Ftools');
  const before = placement.revision;
  available.value = false;
  expect(placement.revision).toBeGreaterThan(before);
  expect(registration.controller.available.value).toBe(false);
  expect(dock.available.value).toBe(false);
  expect(registration.controller.visible.value).toBe(false);
  expect(dock.snapshot().visible).toBe(false);
  expect(registration.controller.show()).toBe(false);
  expect(dock.show()).toBe(false);
  expect(await registration.controller.activate('run')).toBe(false);
  expect(calls).toBe(0);
  available.value = true;
  expect(dock.available.value).toBe(true);
  expect(dock.visible.value).toBe(false);
  expect(registration.controller.visible.value).toBe(false);
  registration.controller.show();
  expect(await registration.controller.activate('run')).toBe(true);
  expect(calls).toBe(1);
  surfaces.dispose();
  const disposedRevision = placement.revision;
  available.value = false;
  expect(placement.revision).toBe(disposedRevision);
});

test('disabled initial surfaces start closed and invalid updates cannot partially mutate state', () => {
  const available = ref(false);
  const placement = new PlacementLayout({kind: 'workspace', id: 'workspace'});
  const surfaces = new ShellSurfaces(
    placement,
    undefined,
    () => available.value
  );
  const dock = surfaces.docks.register({
    id: 'tools',
    label: 'Tools',
    component: defineComponent({}),
    props: {count: 1},
    placement: {edge: 'left'},
  }).controller;
  expect(placement.nodeFor(dock.ref)).toBeDefined();
  expect(dock.snapshot().visible).toBe(false);
  expect(
    dock.update({label: 'Changed', visible: true, props: {count: 2}})
  ).toBe(false);
  expect(dock.label).toBe('Tools');
  expect(dock.props.count).toBe(1);
  available.value = true;
  expect(dock.visible.value).toBe(false);
  expect(dock.show()).toBe(true);
  expect(dock.update({label: 'Changed', available: false, visible: true})).toBe(
    false
  );
  expect(dock.label).toBe('Tools');
  expect(dock.available.value).toBe(true);
  expect(dock.visible.value).toBe(true);
  expect(dock.update({available: false})).toBe(true);
  dock.enable();
  expect(dock.visible.value).toBe(false);
});

test('synchronous registry observers cannot revive disposed surface controllers', () => {
  const {placement, surfaces} = setup();
  const stop = watch(surfaces.docks.items, () => surfaces.dispose(), {
    flush: 'sync',
  });
  expect(() =>
    surfaces.docks.register({
      id: 'tools',
      label: 'Tools',
      component: defineComponent({}),
    })
  ).toThrow();
  expect(surfaces.docks.items.value).toEqual([]);
  const revision = placement.revision;
  stop();
  expect(placement.revision).toBe(revision);
});
