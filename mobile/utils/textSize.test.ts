import { expect, test } from 'bun:test';
import { TEXT_SIZES, textSizeIndex } from './textSize';

test('every size an earlier version could save is a step of its own', () => {
  for (const size of [12, 16, 18, 22]) expect(TEXT_SIZES[textSizeIndex(size)]).toBe(size);
});

test('other sizes count as the nearest one below', () => {
  expect(TEXT_SIZES[textSizeIndex(24)]).toBe(22);
  expect(TEXT_SIZES[textSizeIndex(100)]).toBe(34);
  expect(textSizeIndex(8)).toBe(0);
});
