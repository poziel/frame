import {expect, test} from 'bun:test';
import {defineComponent} from 'vue';
import {createFrame} from '../packages/core/src/framework/frame';

const content = defineComponent({setup: () => () => null});

test('header menus own isolated registrations and do not activate custom content or titles', async () => {
  let calls = 0;
  const options = {
    shell: {
      mode: 'web' as const,
      navigation: {items: []},
      headerMenus: {
        leading: [
          {
            id: 'same',
            type: 'action' as const,
            label: 'Run',
            run: () => {
              calls++;
            },
          },
        ],
        trailing: [
          {
            id: 'same',
            type: 'custom' as const,
            label: 'Profile',
            component: content,
            props: {value: 'before'},
          },
        ],
      },
    },
  };
  const first = createFrame(options);
  const second = createFrame(options);
  try {
    expect(calls).toBe(0);
    expect(await first.shell.headerMenus.leading.activate('same')).toBe(true);
    expect(calls).toBe(1);
    expect(await first.shell.headerMenus.trailing.activate('same')).toBe(false);
    first.shell.headerMenus.leading.setItemVisible('same', false);
    expect(second.shell.headerMenus.leading.getItemState('same')?.visible).toBe(
      true
    );
    const remove = first.shell.headerMenus.trailing.register({
      id: 'title',
      type: 'title',
      label: 'Account',
    });
    expect(await first.shell.headerMenus.trailing.activate('title')).toBe(
      false
    );
    expect(
      first.shell.headerMenus.trailing.update('same', {props: {value: 'after'}})
    ).toBe(true);
    expect(first.shell.headerMenus.trailing.find('same')).toMatchObject({
      component: content,
      props: {value: 'after'},
    });
    remove();
    expect(first.shell.headerMenus.trailing.find('title')).toBeUndefined();
  } finally {
    first.dispose();
    second.dispose();
  }
  expect(first.shell.headerMenus.trailing.items.value).toEqual([]);
  expect(() =>
    first.shell.headerMenus.trailing.register({
      id: 'late',
      type: 'title',
      label: 'Late',
    })
  ).toThrow('Frame is disposed');
  expect(first.shell.headerMenus.trailing.items.value).toEqual([]);
});

test('nested custom menu items follow ancestor gates and reject mixed contracts atomically', async () => {
  const frame = createFrame();
  const menu = frame.shell.headerMenus.leading;
  try {
    menu.register({
      id: 'group',
      type: 'dropdown',
      label: 'Category',
      items: [
        {id: 'custom', type: 'custom', label: 'Input', component: content},
        {id: 'title', type: 'title', label: 'Heading'},
      ],
    });
    expect(menu.enabled('custom')).toBe(true);
    menu.setItemDisabled('group', true);
    expect(menu.enabled('custom')).toBe(false);
    expect(await menu.activate('custom')).toBe(false);
    expect(() => menu.update('custom', {run() {}})).toThrow();
    expect(menu.find('custom')).toMatchObject({
      type: 'custom',
      component: content,
    });
    expect(() =>
      menu.register({
        id: 'bad',
        type: 'custom',
        label: 'Bad',
        component: null,
      } as never)
    ).toThrow();
    expect(menu.find('bad')).toBeUndefined();
  } finally {
    frame.dispose();
  }
});

test('header configuration validates each menu independently before creating services', () => {
  expect(() =>
    createFrame({shell: {headerMenus: {leading: 'bad'}}} as never)
  ).toThrow();
  expect(() =>
    createFrame({
      shell: {
        headerMenus: {
          trailing: [
            {
              id: 'x',
              type: 'custom',
              label: 'X',
              component: content,
              props: [],
            },
          ],
        },
      },
    } as never)
  ).toThrow();
  expect(() =>
    createFrame({shell: {headerMenus: {unknown: []}}} as never)
  ).toThrow();
});

test('header destinations share the shell host adapter without becoming movable surfaces', async () => {
  const routes: string[] = [];
  const frame = createFrame({
    shell: {
      mode: 'web',
      navigation: {
        items: [],
        adapter: {
          navigate: ({href}) => {
            routes.push(href);
          },
        },
      },
      headerMenus: {
        trailing: [
          {
            id: 'profile',
            type: 'destination',
            label: 'Profile',
            href: '/profile',
          },
        ],
      },
    },
  });
  try {
    const before = frame.placement.root.value;
    expect(await frame.shell.headerMenus.trailing.activate('profile')).toBe(
      true
    );
    expect(routes).toEqual(['/profile']);
    expect(frame.placement.root.value).toBe(before);
  } finally {
    frame.dispose();
  }
});
