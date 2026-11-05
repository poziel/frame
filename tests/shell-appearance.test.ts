import {expect, test} from 'bun:test';
import {createFrame} from '../packages/core/src/framework/frame';
import {layoutChoices} from '../packages/core/src/components/framework/layoutChoices';
import {watch} from 'vue';

test('appearance configuration, reset and snapshot round-trip remain instance owned', () => {
  const frame = createFrame({layout: {density: 'comfortable', zoom: 1.25}});
  const other = createFrame();
  expect(frame.layout.density).toBe('comfortable');
  expect(frame.layout.zoom).toBe(1.25);
  expect(other.layout.density).toBe('default');
  expect(other.layout.zoom).toBe(1);
  const saved = frame.exportLayout();
  frame.layout.density = 'compact';
  frame.layout.zoom = 0.8;
  expect(frame.restoreLayout(saved).ok).toBe(true);
  expect(frame.layout.density).toBe('comfortable');
  expect(frame.layout.zoom).toBe(1.25);
  frame.layout.zoom = 1;
  frame.resetLayout();
  expect(frame.layout.zoom).toBe(1.25);
  frame.dispose();
  other.dispose();
});

test('invalid appearance is rejected before state or snapshot changes', () => {
  const frame = createFrame();
  for (const zoom of [NaN, Infinity, 0.1, 2]) {
    expect(() => {
      frame.layout.zoom = zoom;
    }).toThrow();
    expect(frame.layout.zoom).toBe(1);
  }
  expect(() => {
    frame.layout.density = 'unknown' as any;
  }).toThrow();
  const saved = frame.exportLayout();
  const invalid = {...saved, appearance: {density: 'comfortable', zoom: 2}};
  expect(frame.restoreLayout(invalid).ok).toBe(false);
  expect(frame.exportLayout()).toEqual(saved);
  frame.dispose();
});

test('appearance remains inside the restore-in-progress guard', () => {
  const frame = createFrame();
  const target = {
    ...frame.exportLayout(),
    appearance: {density: 'comfortable' as const, zoom: 1.25},
  };
  const nested = {
    ...frame.exportLayout(),
    appearance: {density: 'compact' as const, zoom: 0.9},
  };
  let nestedResult: {ok: boolean} | undefined;
  const stop = watch(
    () => frame.layout.density,
    () => {
      if (!nestedResult) nestedResult = frame.restoreLayout(nested);
    },
    {flush: 'sync'}
  );
  expect(frame.restoreLayout(target).ok).toBe(true);
  expect(nestedResult?.ok).toBe(false);
  expect(frame.layout.density).toBe('comfortable');
  expect(frame.layout.zoom).toBe(1.25);
  stop();
  frame.dispose();
});

test('Customize Layout and commands use independent density and zoom preferences', async () => {
  const frame = createFrame();
  layoutChoices(frame).find((row) => row.id === 'density:comfortable')!.run!();
  expect(frame.layout.density).toBe('comfortable');
  layoutChoices(frame).find((row) => row.id === 'zoom:1.25')!.run!();
  expect(frame.layout.zoom).toBe(1.25);
  await frame.commands.execute('frame.layout.zoom.out');
  expect(frame.layout.zoom).toBe(1.1);
  await frame.commands.execute('frame.layout.zoom.reset');
  expect(frame.layout.zoom).toBe(1);
  expect(frame.layout.density).toBe('comfortable');
  frame.dispose();
});
