import type { Hymn } from '@/data/hymns/types';

/** The first line with any text, without the punctuation that ends it. */
export const firstLineOf = (lyrics: string): string =>
  (lyrics.split('\n').find((line) => line.trim()) ?? '').trim().replace(/[\s፡።፣፤,.;:]+$/, '');

/** What people remember a hymn by, whichever language the menus are in. Empty if it has no lyrics. */
export const firstAmharicLine = (hymn: Hymn): string => firstLineOf(hymn.verses[0]?.amharic ?? '');

export const hymnTitle = (hymn: Hymn, language: 'amharic' | 'english'): string =>
  hymn.title[language] || hymn.title[language === 'amharic' ? 'english' : 'amharic'];

/** The language to show a hymn in: the chosen one, if the hymn has any text in it. */
export const contentLanguageOf = (hymn: Hymn, language: 'amharic' | 'english'): 'amharic' | 'english' => {
  const has = (l: 'amharic' | 'english') => Boolean(hymn.title[l]?.trim() || hymn.verses.some((v) => v[l]?.trim()));
  const other = language === 'amharic' ? 'english' : 'amharic';
  return has(language) ? language : other;
};

export interface SungPart {
  verse: Hymn['verses'][number];
  number: number | null; // null for a chorus
}

/** Verses in the order they are sung, with the chorus (if there is one) after every verse. */
export const sungOrder = (hymn: Hymn): SungPart[] => {
  const chorus = hymn.verses.find((v) => v.type === 'chorus');
  const verses = hymn.verses.filter((v) => v.type === 'verse');
  if (verses.length === 0) return hymn.verses.map((verse) => ({ verse, number: null }));
  return verses.flatMap((verse, i) => [
    { verse, number: i + 1 },
    ...(chorus ? [{ verse: chorus, number: null }] : []),
  ]);
};

export const verseText = (verse: Hymn['verses'][number], language: 'amharic' | 'english'): string =>
  verse[language] || verse[language === 'amharic' ? 'english' : 'amharic'];
