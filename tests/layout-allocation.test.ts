import {expect, test} from 'bun:test';
import {allocateLayoutTracks} from '../packages/core/src/framework/layout/layoutAllocation';

test('allocates preferred pixels then weighted remaining space', () => {
  expect(
    allocateLayoutTracks(
      [
        {size: {px: 200}, min: 100},
        {size: {weight: 1}, min: 100},
        {size: {weight: 2}, min: 100},
      ],
      800,
      10
    )
  ).toEqual({sizes: [200, 227, 353], extent: 800});
});

test('shrinks preferences toward minima and overflows rather than hiding', () => {
  const tracks = [
    {size: {px: 300}, min: 100},
    {size: {px: 500}, min: 100},
  ];
  expect(allocateLayoutTracks(tracks, 500, 0).sizes).toEqual([200, 300]);
  expect(allocateLayoutTracks(tracks, 150, 10)).toEqual({
    sizes: [100, 100],
    extent: 210,
  });
  expect(tracks[0]?.size).toEqual({px: 300});
});

test('redistributes weighted space when a maximum is reached', () => {
  expect(
    allocateLayoutTracks(
      [
        {size: {weight: 1}, min: 0, max: 100},
        {size: {weight: 1}, min: 0},
      ],
      400,
      0
    ).sizes
  ).toEqual([100, 300]);
});

test('rejects invalid geometry rather than producing NaN', () => {
  expect(() => allocateLayoutTracks([], NaN, 0)).toThrow();
  expect(() =>
    allocateLayoutTracks([{size: {weight: 0}, min: 0}], 500, 0)
  ).toThrow();
  expect(() =>
    allocateLayoutTracks([{size: {px: 50}, min: 100, max: 20}], 500, 0)
  ).toThrow();
});

test('normalizes large finite weights without overflowing their sum', () => {
  expect(
    allocateLayoutTracks(
      [
        {size: {weight: Number.MAX_VALUE}, min: 0},
        {size: {weight: Number.MAX_VALUE}, min: 0},
      ],
      400,
      0
    ).sizes
  ).toEqual([200, 200]);
});

test('rejects unrepresentable aggregate pixel extents', () => {
  expect(() =>
    allocateLayoutTracks(
      [
        {size: {px: Number.MAX_VALUE}, min: 0},
        {size: {px: Number.MAX_VALUE}, min: 0},
      ],
      400,
      0
    )
  ).toThrow();
});

test('fractional shell bounds do not cause artificial overflow', () => {
  const result = allocateLayoutTracks(
    [
      {size: {weight: 1}, min: 0},
      {size: {weight: 1}, min: 0},
    ],
    0.6,
    0
  );
  expect(result.extent).toBe(0.6);
  expect(result.sizes.reduce((sum, size) => sum + size, 0)).toBeCloseTo(0.6);
});
