import {expect, test} from 'bun:test';
import {defineComponent, ref} from 'vue';
import {createFrame} from '../packages/core/src/framework/frame';

test('menu categories derive activity recursively from active action and link leaves', () => {
  const frame = createFrame({shell: {mode: 'web', navigation: {items: []}}});
  const selected = ref('action');
  const custom = defineComponent({render: () => null});
  try {
    for (const menu of [
      frame.shell.navigation,
      frame.shell.headerMenus.trailing,
    ]) {
      const remove = menu.register({
        id: 'root',
        type: 'dropdown',
        label: 'Root',
        items: [
          {
            id: 'nested',
            type: 'dropdown',
            label: 'Nested',
            items: [
              {
                id: 'deep',
                type: 'dropdown',
                label: 'Deep',
                items: [
                  {
                    id: 'action',
                    type: 'action',
                    label: 'Action',
                    run() {},
                    active: () => selected.value === 'action',
                  },
                  {
                    id: 'link',
                    type: 'link',
                    label: 'Link',
                    href: '#link',
                    active: () => selected.value === 'link',
                  },
                  {id: 'title', type: 'title', label: 'Title'},
                  {id: 'separator', type: 'separator'},
                  {
                    id: 'custom',
                    type: 'custom',
                    label: 'Custom',
                    component: custom,
                  },
                ],
              },
            ],
          },
        ],
      });
      for (const leaf of ['action', 'link']) {
        selected.value = leaf;
        for (const id of ['root', 'nested', 'deep', leaf])
          expect(menu.getItemState(id)?.active).toBe(true);
        for (const id of ['title', 'separator', 'custom'])
          expect(menu.getItemState(id)?.active).toBe(false);
        menu.setItemDisabled(leaf, true);
        expect(menu.getItemState('root')?.active).toBe(true);
        expect(menu.enabled(leaf)).toBe(false);
        menu.setItemDisabled(leaf, false);
        menu.setItemVisible(leaf, false);
        expect(menu.getItemState('root')?.active).toBe(false);
        menu.setItemVisible(leaf, true);
        menu.setItemAvailable('nested', false);
        expect(menu.getItemState('root')?.active).toBe(false);
        menu.setItemAvailable('nested', true);
      }
      selected.value = '';
      expect(menu.getItemState('root')?.active).toBe(false);
      expect(menu.setItemActive('action', true)).toBe(true);
      expect(menu.getItemState('root')?.active).toBe(true);
      for (const id of ['root', 'title', 'separator', 'custom'])
        expect(() => menu.setItemActive(id, true)).toThrow();
      remove();
      expect(menu.getItemState('root')).toBeUndefined();
    }
  } finally {
    frame.dispose();
  }
});
