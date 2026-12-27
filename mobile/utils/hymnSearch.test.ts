// Run with: npm test
import { describe, expect, test } from 'bun:test';
import { allHymns } from '../data/hymns';
import { findLyricMatch, normalizeText, queriedNumber, searchHymns, searchWithinFilter } from './hymnSearch';
import { appShareMessage, hymnShareMessage } from './share';

const ids = (q: string) => searchHymns(allHymns, q).map((h) => h.id);

describe('searchHymns', () => {
  test('empty query returns every hymn', () => {
    expect(ids('  ')).toHaveLength(allHymns.length);
  });

  test('every hymn number puts that hymn first', () => {
    for (const h of allHymns) {
      for (const q of [h.id, `#${h.id}`, `Hymn ${h.id}`, `መዝሙር ${h.id}`]) expect(ids(q)[0]).toBe(h.id);
    }
  });

  test('both titles of every hymn find it', () => {
    for (const h of allHymns) {
      expect(ids(h.title.english)).toContain(h.id);
      expect(ids(h.title.amharic)).toContain(h.id);
    }
  });

  test('alternative Amharic letters find the same hymns', () => {
    expect(normalizeText('ሠላም')).toBe(normalizeText('ሰላም'));
    expect(normalizeText('ኃይል')).toBe(normalizeText('ሀይል'));
    expect(normalizeText('ፀሎት')).toBe(normalizeText('ጸሎት'));
    expect(normalizeText('ዓለም')).toBe(normalizeText('አለም'));
    expect(ids('ኃይል').length).toBeGreaterThan(0);
    expect(ids('ኃይል')).toEqual(ids('ሀይል'));
  });

  test('the usual spelling of Jesus finds the hymns that print የሱስ', () => {
    expect(ids('ኢየሱስ')).toEqual(ids('የሱስ'));
    expect(ids('ኢየሱስ').length).toBeGreaterThan(100);
  });

  test('a phrase that runs across a line break is found', () => {
    expect(ids('ያላችሁ ሁሉ የሰማይ ሠራዊት')).toContain('1');
  });

  test('title matches rank above lyric matches', () => {
    const results = searchHymns(allHymns, 'ቅዱስ');
    const inTitle = results.map((h) => normalizeText(h.title.amharic).includes('ቅዱስ'));
    expect(inTitle.lastIndexOf(true)).toBeLessThan(inTitle.indexOf(false));
  });

  test('nonsense finds nothing', () => {
    expect(ids('zzzz')).toEqual([]);
    expect(ids('?!')).toEqual([]);
    expect(ids('999')).toEqual([]);
  });
});

// Real searches that found nothing in version 1.0
describe('searches that used to find nothing', () => {
  test.each([
    ['it is well', '142'],
    ['it’s well', '142'],
    ['it well', '142'],
    ['trust and obey', '306'],
    ['i have found', '110'],
    ['i serv', '317'],
    ['only trust', '165'],
    ['seeet hour', '63'],
    ['ነብሴ', '20'],
    ['የሱሰ', '22'],
    ['በክንፍ', '293'],
    ['በደሙ ኃይል', '52'],
    ['በደም የሞላ ምንጭ', '313'],
    ['yesus', '22'],
    ['iyesus', '22'],
    ['yesuz', '22'],
    ['sela', '142'],
    ['qidus', '2'],
    ['fikir', '155'],
    ['egziabher', '322'],
    ['igziabher', '322'],
  ])('%s finds hymn %s', (query, id) => {
    expect(ids(query)).toContain(id);
  });

  test('loose matching does not add to a search that already works', () => {
    expect(ids('sweet hour')).toEqual(['63']);
    expect(ids('ነፍሴ')[0]).toBe('20');
  });
});

describe('searchWithinFilter', () => {
  const only = (...wanted: string[]) => (h: { id: string }) => wanted.includes(h.id);
  const run = (query: string, ...wanted: string[]) => {
    const { hymns, outsideFilter } = searchWithinFilter(allHymns, query, only(...wanted));
    return { ids: hymns.map((h) => h.id), outsideFilter };
  };

  test('stays inside the filter when it has a match', () => {
    expect(run('41', '41', '65')).toEqual({ ids: ['41'], outsideFilter: false });
    expect(run('amazing', '41', '65')).toEqual({ ids: ['65'], outsideFilter: false });
  });

  test('looks in the whole hymnal when the filter hides the hymn', () => {
    expect(run('41', '65')).toEqual({ ids: ['41'], outsideFilter: true });
    expect(run('amazing grace', '41')).toEqual({ ids: ['65'], outsideFilter: true });
    // 12 starts with 1, but hymn 1 is what was typed
    expect(run('1', '12').ids[0]).toBe('1');
    expect(run('1', '12').outsideFilter).toBe(true);
  });

  test('an empty filter or a search without any match stays empty', () => {
    expect(run('')).toEqual({ ids: [], outsideFilter: false });
    expect(run('zzzz', '41')).toEqual({ ids: [], outsideFilter: false });
  });
});

describe('findLyricMatch', () => {
  const hymn1 = allHymns.find((h) => h.id === '1')!;

  test('shows the matching words in their original spelling', () => {
    // Typed with a different letter for the same sound, and across a line break
    const match = findLyricMatch(hymn1, 'ያላችሁ ሁሉ የሰማይ ሰራዊት');
    expect(normalizeText(match!.match)).toBe(normalizeText('ያላችሁ ሁሉ የሰማይ ሠራዊት'));
    expect(match!.match).toContain('ሠራዊት');
  });

  test('every lyric-only result has a line to show', () => {
    for (const query of ['ሰማይ', 'ፍቅር', 'ኢየሱስ']) {
      for (const hymn of searchHymns(allHymns, query)) {
        const named = [hymn.title.amharic, hymn.title.english, hymn.author.english]
          .some((name) => normalizeText(name).includes(normalizeText(query)));
        const match = findLyricMatch(hymn, query);
        if (named) expect(match).toBeNull();
        else expect(normalizeText(match!.match)).toContain(normalizeText(query));
      }
    }
  });

  test('ends with … only when the line goes on', () => {
    const lines = searchHymns(allHymns, 'ሰማይ').flatMap((hymn) => findLyricMatch(hymn, 'ሰማይ') ?? []);
    expect(lines.some((line) => line.after.endsWith(' …'))).toBe(true);
    expect(lines.some((line) => !line.after.endsWith('…'))).toBe(true);
    for (const { after } of lines) {
      const words = after.trim().split(' ').filter(Boolean);
      if (after.endsWith('…')) expect(words).toHaveLength(9);
      else expect(words.length).toBeLessThanOrEqual(8);
    }
  });

  test('says nothing for a number', () => {
    expect(findLyricMatch(hymn1, '1')).toBeNull();
    expect(queriedNumber('መዝሙር 065')).toBe('65');
    expect(queriedNumber('65 a')).toBeNull();
  });
});

describe('share messages', () => {
  const messages = [
    appShareMessage('english'),
    appShareMessage('amharic'),
    hymnShareMessage(allHymns[0], 'english'),
    hymnShareMessage(allHymns[0], 'amharic'),
  ];

  test('carry one link that works for both stores, in the language of the app', () => {
    const links = messages.map((m) => m.match(/https?:\/\/\S+/g));
    const english = ['https://www.mesgana.com/get'];
    const amharic = ['https://www.mesgana.com/get?lang=am'];
    expect(links).toEqual([english, amharic, english, amharic]);
  });

  test('a shared hymn includes its number and title', () => {
    expect(messages[2]).toContain(`1. ${allHymns[0].title.english}`);
    expect(messages[3]).toContain(`1. ${allHymns[0].title.amharic}`);
    expect(messages[3]).toContain('“አምላካችን አመስግኑ በምድር ያላችሁ ሁሉ…”');
  });
});
