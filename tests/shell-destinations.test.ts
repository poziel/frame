import {expect, test} from 'bun:test';
import {ref} from 'vue';
import {createFrame} from '../packages/core/src/framework/frame';

test('destinations project host routing and active state without changing workspace', async () => {
  const active = ref('home');
  const routes: string[] = [];
  const frame = createFrame({
    shell: {
      mode: 'web',
      navigation: {
        adapter: {
          navigate(destination) {
            routes.push(destination.href);
            active.value = destination.id;
          },
        },
        items: [
          {
            id: 'home',
            type: 'destination',
            label: 'Home',
            href: '?page=home',
            active: () => active.value === 'home',
          },
          {
            id: 'group',
            type: 'dropdown',
            label: 'Pages',
            items: [
              {
                id: 'reports',
                type: 'destination',
                label: 'Reports',
                href: '?page=reports',
                active: () => active.value === 'reports',
              },
            ],
          },
        ],
      },
    },
  });
  try {
    const workspace = frame.workspace;
    const snapshot = frame.workspace.panes.value;
    expect(routes).toEqual([]);
    expect(frame.shell.navigation.getItemState('home')?.active).toBe(true);
    expect(await frame.shell.navigation.activate('reports')).toBe(true);
    expect(routes).toEqual(['?page=reports']);
    expect(frame.shell.navigation.getItemState('reports')?.active).toBe(true);
    expect(frame.shell.navigation.getItemState('group')?.active).toBe(true);
    active.value = 'home'; // Host direct-route/Back/Forward synchronization.
    expect(frame.shell.navigation.getItemState('reports')?.active).toBe(false);
    expect(frame.workspace).toBe(workspace);
    expect(frame.workspace.panes.value).toBe(snapshot);
  } finally {
    frame.dispose();
  }
});

test('menu updates remain atomic and exact cleanup survives callback replacement', async () => {
  const frame = createFrame({shell: {mode: 'web', navigation: {items: []}}});
  const navigation = frame.shell.navigation;
  const calls: string[] = [];
  const remove = navigation.register({
    id: 'run',
    type: 'action',
    label: 'Old',
    run() {
      calls.push('old');
    },
  });
  try {
    expect(
      navigation.update('run', {
        label: 'New',
        run() {
          calls.push('new');
        },
      })
    ).toBe(true);
    expect(await navigation.activate('run')).toBe(true);
    expect(calls).toEqual(['new']);
    expect(() => {
      navigation.update('run', {href: '/invalid'});
    }).toThrow();
    expect(navigation.find('run')?.label).toBe('New');
    remove();
    expect(await navigation.activate('run')).toBe(false);
    const next = navigation.register({
      id: 'run',
      type: 'action',
      label: 'Replacement',
      run() {
        calls.push('replacement');
      },
    });
    remove();
    expect(await navigation.activate('run')).toBe(true);
    expect(calls).toEqual(['new', 'replacement']);
    next();
  } finally {
    frame.dispose();
  }
  expect(navigation.update('run', {label: 'Late'})).toBe(false);
});

test('destination state and ancestor availability are isolated and never optimistically selected', async () => {
  const first = createFrame({shell: {mode: 'web', navigation: {items: []}}});
  const second = createFrame({shell: {mode: 'web', navigation: {items: []}}});
  let calls = 0;
  for (const frame of [first, second])
    frame.shell.navigation.register({
      id: 'group',
      type: 'dropdown',
      label: 'Pages',
      items: [
        {
          id: 'page',
          type: 'destination',
          label: 'Page',
          href: '/page',
          onNavigate() {
            calls++;
          },
        },
      ],
    });
  try {
    const navigation = first.shell.navigation;
    navigation.setItemAvailable('group', false);
    expect(await navigation.activate('page')).toBe(false);
    expect(await second.shell.navigation.activate('page')).toBe(true);
    expect(second.shell.navigation.getItemState('page')?.active).toBe(false);
    navigation.setItemAvailable('group', true);
    navigation.setItemDisabled('page', true);
    expect(await navigation.activate('page')).toBe(false);
    navigation.setItemDisabled('page', false);
    navigation.setItemActive('page', true);
    expect(navigation.getItemState('page')?.active).toBe(true);
    expect(second.shell.navigation.getItemState('page')?.active).toBe(false);
    expect(calls).toBe(1);
  } finally {
    first.dispose();
    second.dispose();
  }
});
