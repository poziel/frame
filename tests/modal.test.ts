import {expect, test} from 'bun:test';
import {
  fitModal,
  initialModal,
  resizeModal,
} from '../packages/core/src/components/framework/modal';
import {createPanelTestFrame as createFrame} from './helpers/panelFrame';

const bounds = {x: 6, y: 40, width: 1188, height: 690};
test('custom minimum height applies to initial sizing, resizing, and small bounds', () => {
  const box = initialModal(bounds, 480, 200, 300);
  expect(box.height).toBe(300);
  expect(resizeModal(box, 'se', 0, -1000, bounds, 300).height).toBe(300);
  expect(fitModal(box, {...bounds, height: 180}, 300).height).toBe(180);
});
test('modal geometry stays within the workbench and fits small windows', () => {
  const box = initialModal(bounds, 800, 500);
  expect(box).toEqual({x: 200, y: 135, width: 800, height: 500});
  expect(fitModal({...box, x: -100, y: 900}, bounds)).toEqual({
    ...box,
    x: 6,
    y: 230,
  });
  expect(fitModal(box, {x: 6, y: 40, width: 240, height: 140})).toEqual({
    x: 6,
    y: 40,
    width: 240,
    height: 140,
  });
});
test('modal resize anchors the opposite corner and respects minimum size', () => {
  const box = {x: 200, y: 100, width: 600, height: 400};
  expect(resizeModal(box, 'nw', 100, 50, bounds)).toEqual({
    x: 300,
    y: 150,
    width: 500,
    height: 350,
  });
  expect(resizeModal(box, 'nw', 1000, 1000, bounds)).toEqual({
    x: 480,
    y: 340,
    width: 320,
    height: 160,
  });
  expect(resizeModal(box, 'se', 1000, 1000, bounds)).toEqual({
    x: 200,
    y: 100,
    width: 994,
    height: 630,
  });
});
test('modal stack supports nested actions, existing-instance activation, and stale handles', () => {
  const frame = createFrame();
  const component = {render: () => null};
  const first = frame.openModal({
    id: 'properties',
    title: 'Properties',
    component,
  });
  const definition = frame.modals[0];
  frame.openModal({id: 'advanced', title: 'Advanced', component});
  frame.closeModal();
  expect(frame.modals[0]).toBe(definition);
  frame.openModal({id: 'advanced', title: 'Advanced', component});
  frame.openModal({id: 'properties', title: 'Ignore replacement', component});
  expect(frame.modals[1]).toBe(definition);
  first.close();
  expect(frame.modals.map((modal) => modal.id)).toEqual(['advanced']);
  frame.openModal({id: 'properties', title: 'New', component});
  first.close();
  expect(frame.modals[1]?.title).toBe('New');
  frame.dispose();
  expect(frame.modals).toHaveLength(0);
});
test('empty view regions can be opened and remain visible when their last view moves', () => {
  const frame = createFrame();
  const component = {render: () => null};
  frame.panels.get('primary')!.toggle();
  frame.panels.get('secondary')!.toggle();
  frame.panels.get('bottom')!.toggle();
  expect(frame.panels.get('primary')!.visible.value).toBe(true);
  expect(frame.panels.get('secondary')!.visible.value).toBe(true);
  expect(frame.panels.get('bottom')!.visible.value).toBe(true);
  frame.panels
    .get('primary')!
    .registerItem({id: 'only', label: 'Only', component});
  frame.panels.moveItem('only', {
    panelId: 'bottom',
    before: undefined,
    parentId: null,
  });
  expect(frame.panels.get('primary')!.items.value).toHaveLength(0);
  expect(frame.panels.get('primary')!.visible.value).toBe(true);
});

test('unregistering the last view leaves its open region available for a drop', () => {
  const frame = createFrame();
  const component = {render: () => null};
  const removePrimary = frame.panels
    .get('primary')!
    .registerItem({id: 'p', label: 'Primary', component});
  const removeSecondary = frame.panels
    .get('secondary')!
    .registerItem({id: 's', label: 'Secondary', component});
  const removeBottom = frame.panels
    .get('bottom')!
    .registerItem({id: 'b', label: 'Bottom', component});
  frame.panels.getItemPanel('p')?.open('p');
  frame.panels.getItemPanel('s')?.open('s');
  frame.panels.getItemPanel('b')?.open('b');
  removePrimary();
  removeSecondary();
  removeBottom();
  expect(frame.panels.allItems.value).toHaveLength(0);
  expect(frame.panels.get('primary')!.visible.value).toBe(true);
  expect(frame.panels.get('secondary')!.visible.value).toBe(true);
  expect(frame.panels.get('bottom')!.visible.value).toBe(true);
});

test('modal defaults are per Frame and explicit false and zero override them', () => {
  const component = {render: () => null};
  const footer = {render: () => null};
  const frame = createFrame({
    modal: {
      width: 440,
      height: 240,
      contentPadding: 16,
      draggable: false,
      resizable: false,
      maximizable: false,
    },
  });
  frame.openModal({id: 'form', title: 'Form', component, footer});
  expect(frame.modals[0]).toMatchObject({
    width: 440,
    height: 240,
    contentPadding: 16,
    draggable: false,
    resizable: false,
    maximizable: false,
    footer,
  });
  frame.openModal({
    id: 'edge',
    title: 'Edge',
    component,
    contentPadding: 0,
    draggable: true,
  });
  expect(frame.modals[1]).toMatchObject({
    contentPadding: 0,
    draggable: true,
    resizable: false,
  });
  const other = createFrame();
  other.openModal({id: 'form', title: 'Form', component});
  expect(other.modals[0]?.contentPadding).toBeUndefined();
  frame.dispose();
  other.dispose();
});
