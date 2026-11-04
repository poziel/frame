import {expect, test} from 'bun:test';
import {createFrame} from '../packages/core/src/framework/frame';
import {componentExamples} from '../packages/docs/src/examples/componentCatalog';
import {componentDocumentation} from '../packages/docs/src/examples/documentation/registry';

test('navigation actions are isolated and do not select a view', async () => {
  const first = createFrame(),
    second = createFrame();
  let calls = 0;
  const panel = first.panels.register({id: 'tools', label: 'Tools'}).controller;
  panel.registerItem({
    id: 'view',
    label: 'View',
    component: {render: () => null},
  });
  panel.open('view');
  const navigation = first.surfaces.navigationBars.register({
    id: 'navigation',
    label: 'Navigation',
  }).controller;
  const remove = navigation.registerItem({
    id: 'home',
    type: 'action',
    label: 'Home',
    run: () => {
      calls++;
    },
  });
  expect(second.surfaces.navigationBars.items.value).toEqual([]);
  await navigation.activate('home');
  expect(calls).toBe(1);
  expect(panel.selectedItemId.value).toBe('view');
  expect(() =>
    navigation.registerItem({id: 'home', type: 'separator'})
  ).toThrow();
  remove();
  first.dispose();
  second.dispose();
});

test('Home resets split workspace content while keeping panel items', () => {
  const frame = createFrame();
  const panel = frame.panels.register({
    id: 'catalog',
    label: 'Catalog',
  }).controller;
  panel.registerItem({
    id: 'catalog',
    label: 'Components',
    component: {render: () => null},
  });
  frame.setWorkspacePane(frame.workspace.initialPaneId, {
    label: 'Example',
    component: {render: () => null},
  });
  const previous = frame.splitWorkspace('right');
  frame.resetWorkspace();
  expect(frame.workspace.panes.value).toEqual([
    {id: frame.workspace.initialPaneId, label: 'Workspace'},
  ]);
  expect(frame.workspace.root.value).toEqual({
    type: 'pane',
    id: frame.workspace.initialPaneId,
  });
  expect(frame.workspace.activePane.value).toBe(frame.workspace.initialPaneId);
  expect(panel.items.value[0]?.id).toBe('catalog');
  expect(frame.splitWorkspace('down')).not.toBe(previous);
  frame.dispose();
});

test('each catalog entry has a unique page, usage notes, a code example, and API guidance', () => {
  expect(new Set(componentExamples.map((item) => item.id)).size).toBe(
    componentExamples.length
  );
  for (const example of componentExamples) {
    expect(example.title.length).toBeGreaterThan(0);
    expect(example.usage.length).toBeGreaterThan(0);
    expect(example.code.length).toBeGreaterThan(0);
    expect(
      componentDocumentation[example.id]?.components.some(
        (component) =>
          component.props.length +
            component.methods.length +
            component.emits.length +
            component.slots.length >
          0
      )
    ).toBe(true);
  }
});
