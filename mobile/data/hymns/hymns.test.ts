import { expect, test } from 'bun:test';
import { categoryLabel } from '@/utils/categories';
import { sungOrder } from '@/utils/hymnText';
import { allHymns } from './index';

// Each check lists the hymns that break it, so a failure says where to look
type Hymn = (typeof allHymns)[number];
type Verse = Hymn['verses'][number];

const hymnsWhere = (broken: (hymn: Hymn) => boolean) => allHymns.filter(broken).map((hymn) => hymn.id);
const versesWhere = (broken: (verse: Verse) => boolean) =>
  allHymns.flatMap((hymn) => hymn.verses.flatMap((verse, i) => (broken(verse) ? [`${hymn.id} part ${i + 1}`] : [])));

test('hymns are numbered 1 to 325, in order, with none missing or repeated', () => {
  expect(allHymns.map((hymn) => hymn.id)).toEqual(Array.from({ length: 325 }, (_, i) => `${i + 1}`));
});

test('every hymn has an Amharic and an English title', () => {
  expect(hymnsWhere(({ title }) => !title.amharic.trim() || !title.english.trim())).toEqual([]);
});

test('no title or credit has spaces around it or doubled', () => {
  const untidy = (text: string) => text !== text.trim() || /\s\s| \n|\n /.test(text);
  expect(hymnsWhere(({ title, author }) => [title.amharic, title.english, author.english].some(untidy))).toEqual([]);
});

test('every hymn has at least one verse and at most one chorus, which comes after a verse', () => {
  expect(
    hymnsWhere(({ verses }) => {
      const choruses = verses.filter((verse) => verse.type === 'chorus').length;
      return verses[0]?.type !== 'verse' || choruses > 1;
    }),
  ).toEqual([]);
});

test('singing shows every verse once and in order, each followed by the chorus', () => {
  expect(
    hymnsWhere((hymn) => {
      const chorus = hymn.verses.find((verse) => verse.type === 'chorus');
      const verses = hymn.verses.filter((verse) => verse.type === 'verse');
      const expected = verses.flatMap((verse) => (chorus ? [verse, chorus] : [verse]));
      const sung = sungOrder(hymn).map((part) => part.verse);
      return sung.length !== expected.length || sung.some((verse, i) => verse !== expected[i]);
    }),
  ).toEqual([]);
});

test('no verse is typed twice in one hymn', () => {
  expect(
    hymnsWhere(({ verses }) => new Set(verses.map((v) => v.amharic.replace(/\P{L}/gu, ''))).size < verses.length),
  ).toEqual([]);
});

test('no verse is blank or has a blank line', () => {
  expect(versesWhere(({ amharic }) => amharic.split('\n').some((line) => !line.trim()))).toEqual([]);
});

test('verses hold only Amharic letters, spaces and ። ፣ ፤ ? ( )', () => {
  // The book's word mark ፡ is left out, and look-alikes such as : and 。 are typing mistakes
  expect(versesWhere(({ amharic }) => /[^\u1200-\u135A \n።፣፤?()]/.test(amharic))).toEqual([]);
});

test('no verse has doubled spaces, or a space at the end of a line or before a mark', () => {
  expect(versesWhere(({ amharic }) => /^ | {2}| $| [።፣፤?)]|\( /m.test(amharic))).toEqual([]);
});

test('every bracket is closed', () => {
  expect(versesWhere(({ amharic }) => /[()]/.test(amharic.replace(/\([^()]+\)/g, '')))).toEqual([]);
});

test('ሃሌሉያ is always one word, so searching finds it', () => {
  expect(versesWhere(({ amharic }) => /ሃሌ\s+ሉ/.test(amharic))).toEqual([]);
});

test('no line or verse is far longer than the ones the screens were checked with', () => {
  expect(
    versesWhere(({ amharic }) => {
      const lines = amharic.split('\n');
      return lines.length > 8 || lines.some((line) => line.length > 55);
    }),
  ).toEqual([]);
});

test('every hymn has a subject, and every subject has an Amharic name', () => {
  expect(hymnsWhere(({ tags }) => !tags?.length || new Set(tags).size < tags.length)).toEqual([]);
  const subjects = [...new Set(allHymns.flatMap((hymn) => hymn.tags ?? []))];
  expect(subjects.filter((subject) => categoryLabel(subject, 'amharic') === subject)).toEqual([]);
});
