import { beforeEach, expect, test } from 'bun:test';
import { createSearchSession, type FinishedSearch } from './searchSession';

let reports: FinishedSearch[];
let session: ReturnType<typeof createSearchSession>;
const typed = (query: string, results = 3) => ({ query, results, filter: null, outsideFilter: false });

beforeEach(() => {
  reports = [];
  let ids = 0;
  session = createSearchSession((search) => reports.push(search), () => `s${++ids}`);
});

test('pauses while typing make one report, when a hymn is opened', () => {
  session.settled(typed('jes', 90));
  session.settled(typed('jesus lo', 12));
  expect(reports).toEqual([]);
  session.opened(typed('jesus lov', 4), '30', 2);
  expect(reports).toEqual([
    { ...typed('jesus lov', 4), searchId: 's1', outcome: 'opened', hymnId: '30', position: 2, openNumber: 1, failedQuery: null },
  ]);
  session.cleared();
  expect(reports).toHaveLength(1);
});

test('clearing without opening anything is reported', () => {
  session.settled(typed('jesus', 49));
  session.cleared();
  session.cleared();
  expect(reports.map((r) => [r.query, r.outcome, r.hymnId])).toEqual([['jesus', 'cleared', undefined]]);
});

test('a search that found nothing at first keeps what failed', () => {
  session.settled(typed('it is wel', 0));
  session.opened(typed('peace', 5), '142', 1);
  expect(reports[0]).toMatchObject({ query: 'peace', failedQuery: 'it is wel', outcome: 'opened' });
});

test('deleting letter by letter reports the search, not the leftovers', () => {
  session.settled(typed('zzzqq', 0));
  session.settled(typed('zz', 1));
  session.settled(typed('z', 8));
  session.cleared();
  expect(reports[0].query).toBe('zzzqq');
});

test('a short search on its own still counts', () => {
  session.settled(typed('14', 11));
  session.cleared();
  expect(reports[0].query).toBe('14');
});

test('a second result from the same search shares its id', () => {
  session.opened(typed('river'), '1', 1);
  session.opened(typed('river'), '142', 2);
  expect(reports.map((r) => [r.searchId, r.openNumber])).toEqual([['s1', 1], ['s1', 2]]);
});

test('typing something else after opening a hymn is a new search', () => {
  session.settled(typed('nothing', 0));
  session.opened(typed('river'), '142', 1);
  session.settled(typed('grace'));
  session.cleared();
  expect(reports.map((r) => [r.searchId, r.query, r.outcome, r.failedQuery])).toEqual([
    ['s1', 'river', 'opened', 'nothing'],
    ['s2', 'grace', 'cleared', null],
  ]);
});

test('leaving the app is reported once, and coming back carries on', () => {
  session.settled(typed('river'));
  session.leftApp();
  session.leftApp();
  session.opened(typed('river'), '142', 1);
  session.leftApp();
  expect(reports.map((r) => [r.searchId, r.outcome])).toEqual([['s1', 'left_app'], ['s1', 'opened']]);
});

test('nothing typed, nothing reported', () => {
  session.leftApp();
  session.cleared();
  expect(reports).toEqual([]);
});
