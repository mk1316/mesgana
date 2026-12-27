import type { Hymn } from '@/data/hymns/types';
import { OTHER_NAMES } from './hymnOtherNames';

const FOLD: Record<string, string> = {};

// Amharic has several letters for the same sound, and people type whichever one
// their keyboard offers first. Fold each series onto one so all spellings match.
const foldSeries = (from: number, to: number, length: number) => {
  for (let i = 0; i < length; i++) {
    FOLD[String.fromCharCode(from + i)] = String.fromCharCode(to + i);
  }
};
foldSeries(0x1210, 0x1200, 7); // ሐ → ሀ
foldSeries(0x1280, 0x1200, 7); // ኀ → ሀ
foldSeries(0x1220, 0x1230, 8); // ሠ → ሰ
foldSeries(0x12d0, 0x12a0, 7); // ዐ → አ
foldSeries(0x1340, 0x1338, 7); // ፀ → ጸ
// The first and fourth forms of these two also sound the same (ሀ/ሃ, አ/ኣ)
for (const letter of ['ሃ', 'ሓ', 'ኃ']) FOLD[letter] = 'ሀ';
for (const letter of ['ኣ', 'ዓ']) FOLD[letter] = 'አ';

/** Lowercase, unify Amharic spellings, and drop punctuation and line breaks. */
export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u1200-\u1357]/g, (letter) => FOLD[letter] ?? letter)
    // The hymnal prints Jesus and Jerusalem without the opening ኢ that most people type
    .replace(/[ኢእ](?=የ(?:ሱስ|ሩሳሌም))/g, '')
    .replace(/['’‘`]/g, '')
    .replace(/saviour/g, 'savior')
    .replace(/[\s\u1360-\u1368.,;:!?"“”()\-–—/]+/g, ' ')
    .trim();
}

interface IndexedHymn {
  hymn: Hymn;
  /** Both titles, then any other names the hymn is known by */
  titles: string[];
  authors: string;
  lyrics: string;
}

const indexCache = new WeakMap<Hymn[], IndexedHymn[]>();

function getIndex(hymns: Hymn[]): IndexedHymn[] {
  let index = indexCache.get(hymns);
  if (!index) {
    index = hymns.map((hymn) => ({
      hymn,
      titles: [hymn.title.amharic, hymn.title.english, ...(OTHER_NAMES[hymn.id] ?? [])].map(normalizeText),
      authors: normalizeText(`${hymn.author.amharic} ${hymn.author.english}`),
      lyrics: normalizeText(hymn.verses.map((v) => `${v.amharic} ${v.english}`).join(' ')),
    }));
    indexCache.set(hymns, index);
  }
  return index;
}

// "45", "#45", "hymn 45", "መዝሙር 45", "ቁ. 45"
const NUMBER_QUERY = /^(?:hymn|no|number|መዝሙር|ቁ|ቁጥር)?[\s.#]*(\d+)$/i;

/** The hymn number in a query such as "45" or "hymn 45", or null if it is not a number. */
export function queriedNumber(query: string): string | null {
  return query.trim().match(NUMBER_QUERY)?.[1].replace(/^0+(?=\d)/, '') ?? null;
}

// Consonants of the Ethiopic block, one per row of eight letters from ሀ (0x1200).
// Rows left empty are rare variants that do not appear in the hymnal.
const CONSONANTS = [
  'h', 'l', 'h', 'm', 's', 'r', 's', 'sh', 'k', 'k', '', '', 'b', 'v', 't', 'ch',
  'h', '', 'n', 'gn', '', 'k', '', 'h', '', 'w', '', 'z', 'zh', 'y', 'd', '',
  'j', 'g', '', '', 't', 'ch', 'p', 'ts', 'ts', 'f', 'p',
];
const VOWELS = ['e', 'u', 'i', 'a', 'e', '', 'o', 'wa'];

/** Unify the ways people spell Amharic sounds in English letters. */
const simplifySounds = (text: string) =>
  text
    .replace(/q/g, 'k')
    .replace(/ph/g, 'f')
    .replace(/ny/g, 'gn')
    .replace(/ie/g, 'e')
    // እ at the start of a word is written both ways: Igziabher, Egziabher
    .replace(/\bi/g, 'e')
    .replace(/\bey(?=esus|erusalem)/g, 'y')
    // The short i is left out as often as it is written: fikir, fkr
    .replace(/i/g, '')
    .replace(/(.)\1+/g, '$1');

/** Amharic as it is commonly typed in English letters: የሱስ → yesus */
const toEnglishLetters = (text: string) =>
  simplifySounds(
    text.replace(/[\u1200-\u1357]/g, (letter) => {
      const code = letter.charCodeAt(0) - 0x1200;
      const row = code >> 3;
      const order = code & 7;
      if (row === 0x14) return ['a', 'u', 'i', 'a', 'e', 'e', 'o', 'a'][order]; // አ
      if (row === 0 && order === 0) return 'ha';
      return (CONSONANTS[row] ?? '') + VOWELS[order];
    })
  );

interface HymnWords {
  hymn: Hymn;
  titles: string[][];
  lyrics: string[];
  soundTitles: string[][];
  soundLyrics: string[];
}

const wordsCache = new WeakMap<Hymn[], HymnWords[]>();

function getWords(hymns: Hymn[]): HymnWords[] {
  let words = wordsCache.get(hymns);
  if (!words) {
    words = getIndex(hymns).map(({ hymn, titles, lyrics }) => {
      const unique = [...new Set(lyrics.split(' '))];
      return {
        hymn,
        titles: titles.map((title) => title.split(' ')),
        lyrics: unique,
        soundTitles: [toEnglishLetters(titles[0]).split(' ')],
        soundLyrics: unique.map(toEnglishLetters),
      };
    });
    wordsCache.set(hymns, words);
  }
  return words;
}

/** Whether `typed` starts `word` once at most one letter is changed, added or left out. */
function nearlyStarts(word: string, typed: string): boolean {
  let i = 0;
  while (i < typed.length && word[i] === typed[i]) i++;
  if (i === typed.length) return true;
  const rest = typed.slice(i + 1);
  return (
    word.startsWith(rest, i + 1) || // another letter
    word.startsWith(rest, i) || // one too many
    word.startsWith(typed.slice(i), i + 1) // one missing
  );
}

/**
 * For a search that finds nothing as typed: the same words in another order,
 * then Amharic typed in English letters, then a title with a letter wrong.
 */
function searchLoosely(hymns: Hymn[], text: string): Hymn[] {
  const typed = text.split(' ');
  const latin = /^[a-z ]+$/.test(text);
  const starts = (words: string[], parts: string[]) =>
    parts.every((part) => words.some((word) => word.startsWith(part)));
  const find = (matches: (words: HymnWords) => boolean) =>
    getWords(hymns).filter(matches).map(({ hymn }) => hymn);

  const attempts: (() => Hymn[])[] = [];
  if (typed.length > 1) {
    attempts.push(
      () => find(({ titles }) => titles.some((title) => starts(title, typed))),
      () => find(({ lyrics }) => starts(lyrics, typed))
    );
  }
  if (latin) {
    const sounds = simplifySounds(text).split(' ').filter(Boolean);
    // Shorter than this, almost anything matches
    if (sounds.join('').length >= 3) {
      attempts.push(
        () => find(({ soundTitles }) => soundTitles.some((title) => starts(title, sounds))),
        () => find(({ soundLyrics }) => starts(soundLyrics, sounds))
      );
    }
  }
  // An Amharic letter is a whole syllable, so three of them already say a lot
  const enough = latin ? 4 : 3;
  if (typed.some((part) => part.length >= enough)) {
    attempts.push(() =>
      find(({ titles }) =>
        titles.some((title) =>
          typed.every((part) =>
            title.some((word) => (part.length >= enough ? nearlyStarts(word, part) : word.startsWith(part)))
          )
        )
      )
    );
  }

  if (latin) {
    const sounds = simplifySounds(text).split(' ').filter((part) => part.length >= enough);
    if (sounds.length > 0) {
      attempts.push(() =>
        find(({ soundTitles }) =>
          soundTitles.some((title) => sounds.every((part) => title.some((word) => nearlyStarts(word, part))))
        )
      );
    }
  }

  for (const attempt of attempts) {
    const found = attempt();
    if (found.length > 0) return found;
  }
  return [];
}

/**
 * Search both languages, whatever the display language is.
 * Best matches come first: number, then title, then author, then lyrics.
 * Only when nothing matches as typed are spelling and word order relaxed.
 */
export function searchHymns(hymns: Hymn[], query: string): Hymn[] {
  const trimmed = query.trim();
  if (!trimmed) return hymns;

  const number = queriedNumber(trimmed);
  if (number) {
    const exact = hymns.filter((h) => h.id === number);
    const partial = hymns.filter((h) => h.id !== number && h.id.startsWith(number));
    return [...exact, ...partial];
  }

  const text = normalizeText(trimmed);
  if (!text) return [];

  const groups: Hymn[][] = [[], [], [], [], []];
  for (const { hymn, titles, authors, lyrics } of getIndex(hymns)) {
    if (titles.some((t) => t.startsWith(text))) groups[0].push(hymn);
    else if (titles.some((t) => t.includes(` ${text}`))) groups[1].push(hymn);
    else if (titles.some((t) => t.includes(text))) groups[2].push(hymn);
    else if (authors.includes(text)) groups[3].push(hymn);
    else if (lyrics.includes(text)) groups[4].push(hymn);
  }
  const found = groups.flat();
  return found.length > 0 ? found : searchLoosely(hymns, text);
}

/**
 * Search within a filter such as a subject or Favorites. A filter that is still on
 * should not hide the hymn someone is looking for, so when it does, `hymns` holds
 * the results from the whole hymnal and `outsideFilter` is true.
 */
export function searchWithinFilter(
  hymns: Hymn[],
  query: string,
  inFilter: (hymn: Hymn) => boolean
): { hymns: Hymn[]; outsideFilter: boolean } {
  const all = searchHymns(hymns, query);
  const filtered = all.filter(inFilter);
  if (!query.trim()) return { hymns: filtered, outsideFilter: false };
  const number = queriedNumber(query);
  const hidesNumber = all[0]?.id === number && filtered[0]?.id !== number;
  const outsideFilter = all.length > 0 && (filtered.length === 0 || hidesNumber);
  return { hymns: outsideFilter ? all : filtered, outsideFilter };
}

export interface LyricMatch {
  before: string;
  match: string;
  after: string;
}

/**
 * The line of lyrics that matched, to show why a hymn is in the results.
 * Null when the number, title or author already explains it.
 */
export function findLyricMatch(hymn: Hymn, query: string): LyricMatch | null {
  const text = normalizeText(query);
  if (!text || queriedNumber(query)) return null;
  const names = [hymn.title.amharic, hymn.title.english, `${hymn.author.amharic} ${hymn.author.english}`];
  if (names.some((name) => normalizeText(name).includes(text))) return null;

  for (const lyrics of hymn.verses.flatMap((verse) => [verse.amharic, verse.english])) {
    const words = lyrics.split(/\s+/).filter(Boolean);
    // Normalize word by word, remembering where each word starts, so that a match
    // in the normalized text can be shown in the original spelling
    const starts: number[] = [];
    let joined = '';
    for (const word of words) {
      const normalized = normalizeText(word);
      if (normalized && joined) joined += ' ';
      starts.push(joined.length);
      joined += normalized;
    }
    const at = joined.indexOf(text);
    if (at < 0) continue;
    const first = starts.findLastIndex((start) => start <= at);
    const last = starts.findLastIndex((start) => start < at + text.length);
    const from = Math.max(0, first - 3);
    return {
      before: (from > 0 ? '… ' : '') + words.slice(from, first).map((word) => `${word} `).join(''),
      match: words.slice(first, last + 1).join(' '),
      after: words.slice(last + 1, last + 9).map((word) => ` ${word}`).join('') + (words.length > last + 9 ? ' …' : ''),
    };
  }
  return null;
}
