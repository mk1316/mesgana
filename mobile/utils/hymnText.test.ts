import { expect, test } from 'bun:test';
import { allHymns } from '@/data/hymns';
import { sungOrder } from './hymnText';

test('the chorus follows every verse, and hymns without one are unchanged', () => {
  for (const hymn of allHymns) {
    const verses = hymn.verses.filter((v) => v.type === 'verse');
    const order = sungOrder(hymn);
    if (verses.length === hymn.verses.length) {
      expect(order.map((p) => p.verse)).toEqual(hymn.verses);
    } else if (verses.length > 0) {
      expect(order.map((p) => p.number)).toEqual(verses.flatMap((_, i) => [i + 1, null]));
    }
  }
});
