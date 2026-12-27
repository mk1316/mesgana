import { expect, test } from 'bun:test';
import { fitTextSize, LINE_HEIGHT } from './fitText';

test('a short verse is large, a long one shrinks until it fits', () => {
  const short = fitTextSize([10, 12, 10, 12], 780, 300);
  const long = fitTextSize(Array(9).fill(18), 780, 300);
  expect(short).toBe(53);
  expect(long).toBeLessThan(short);
  expect(9 * long * LINE_HEIGHT).toBeLessThanOrEqual(300);
});

test('lyric lines stay whole when breaking them gains little', () => {
  const size = fitTextSize([20, 20, 20, 20], 780, 300);
  expect(20 * size).toBeLessThanOrEqual(780);
});

test('a single very long line is broken to use the empty space', () => {
  const size = fitTextSize([30], 780, 300);
  expect(30 * size).toBeGreaterThan(780);
  expect(Math.ceil((30 * size) / 780) * size * LINE_HEIGHT).toBeLessThanOrEqual(300);
});

test('no space or no text gives a usable size', () => {
  expect(fitTextSize([], 780, 300)).toBeGreaterThan(0);
  expect(fitTextSize([20], 0, 0)).toBeGreaterThan(0);
});
