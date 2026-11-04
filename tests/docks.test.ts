import {expect, test} from 'bun:test';
import {createFrame} from '../packages/core/src/framework/frame';

const component = {render: () => null};

test('docks retain identity through visibility, availability and independent placement', () => {
  const frame = createFrame(),
    other = createFrame();
  const registration = frame.surfaces.docks.register({
    id: 'tools',
    label: 'Tools',
    component,
    placement: {
      mode: 'attached',
      target: {kind: 'workspace'},
      edge: 'right',
      placement: 'outside',
    },
  });
  const dock = registration.controller;
  expect(frame.surfaces.docks.items.value).toHaveLength(1);
  expect(other.surfaces.docks.items.value).toHaveLength(0);
  dock.hide();
  expect(dock.visible.value).toBe(false);
  dock.disable();
  expect(dock.show()).toBe(false);
  dock.enable();
  dock.show();
  expect(
    frame.placement.place(dock.ref, {
      mode: 'attached',
      target: {kind: 'workspace'},
      edge: 'bottom',
      placement: 'inside',
    }).ok
  ).toBe(true);
  expect(frame.placement.attachments.value[0]).toMatchObject({
    edge: 'bottom',
    placement: 'inside',
  });
  expect(dock.component).toBe(component);
  registration();
  expect(frame.surfaces.docks.items.value).toHaveLength(0);
  frame.dispose();
  other.dispose();
});

test('invalid dock placements and duplicate registrations are atomic with exact cleanup', () => {
  const frame = createFrame();
  const registration = frame.surfaces.docks.register({
    id: 'tools',
    label: 'Tools',
    component,
    placement: {edge: 'left'},
  });
  const dock = registration.controller;
  const before = frame.placement.exportSnapshot();
  expect(
    frame.placement.place(dock.ref, {
      mode: 'floating',
      bounds: {x: 0, y: 0, width: -1, height: 100},
    }).ok
  ).toBe(false);
  expect(frame.placement.exportSnapshot()).toEqual(before);
  expect(() =>
    frame.surfaces.docks.register({id: 'tools', label: 'Duplicate', component})
  ).toThrow();
  registration();
  const replacement = frame.surfaces.docks.register({
    id: 'tools',
    label: 'Replacement',
    component,
  });
  registration();
  expect(frame.surfaces.docks.get('tools')).toBe(replacement.controller);
  frame.dispose();
  expect(frame.surfaces.docks.items.value).toHaveLength(0);
  expect(() =>
    frame.surfaces.docks.register({id: 'late', label: 'Late', component})
  ).toThrow();
});

test('dock attachments target named panel bars and preserve intended anchors through hiding', () => {
  const frame = createFrame();
  const panel = frame.panels.register({
    id: 'tools',
    label: 'Tools',
    placement: {edge: 'left'},
    bars: [{id: 'rail', edge: 'top'}],
  }).controller;
  const dock = frame.surfaces.docks.register({
    id: 'extra',
    label: 'Extra',
    component,
    placement: {
      mode: 'attached',
      target: {kind: 'panelBar', panelId: 'tools', barId: 'rail'},
      edge: 'bottom',
      placement: 'inside',
    },
  }).controller;
  const before = frame.placement.attachments.value[0];
  panel.bars.get('rail')!.setVisible(false);
  expect(frame.placement.attachments.value[0]).toEqual(before);
  panel.bars.get('rail')!.setVisible(true);
  expect(dock.component).toBe(component);
  frame.dispose();
});

test('bounded overlay docks update metadata without changing attachment mode or component identity', () => {
  const frame = createFrame();
  const dock = frame.surfaces.docks.register({
    id: 'overlay',
    label: 'Overlay',
    component,
    props: {value: 'one'},
    placement: {
      mode: 'attached',
      target: {kind: 'workspace'},
      edge: 'bottom',
      placement: 'overlay',
    },
  }).controller;
  const before = frame.placement.exportSnapshot();
  dock.update({label: 'Updated', props: {value: 'two'}});
  expect(dock.label).toBe('Updated');
  expect(dock.props.value).toBe('two');
  expect(dock.component).toBe(component);
  expect(frame.placement.exportSnapshot()).toEqual(before);
  expect(frame.placement.attachments.value[0]?.placement).toBe('overlay');
  frame.dispose();
});
