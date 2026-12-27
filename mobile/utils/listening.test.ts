import { expect, test } from 'bun:test';
import { createListening } from './listening';

test('counts what was heard, not what was skipped', () => {
  const listening = createListening();
  listening.start('142', 0);
  for (const second of [0.5, 1, 1.5]) listening.at(second);
  listening.skipped(60);
  listening.at(1.6); // a late report from before the jump
  for (const second of [60, 60.5, 61]) listening.at(second);
  const listened = listening.stop()!;
  expect(listened.hymnId).toBe('142');
  expect(listened.position).toBe(61);
  expect(listened.heard).toBeCloseTo(2.5);
  expect(listened.skips).toBe(1);
});

test('carrying on starts from where it stopped', () => {
  const listening = createListening();
  listening.start('1', 30);
  listening.at(31);
  expect(listening.stop()!.heard).toBeCloseTo(1);
});

test('stopping is reported once, and nothing counts while stopped', () => {
  const listening = createListening();
  listening.at(5);
  expect(listening.stop()).toBeNull();
  listening.start('1', 0);
  expect(listening.stop()).not.toBeNull();
  listening.at(1);
  listening.skipped(9);
  expect(listening.stop()).toBeNull();
});
