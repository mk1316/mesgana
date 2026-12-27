import { beforeEach, expect, mock, test } from 'bun:test';

const SAVED = JSON.stringify({
  state: { language: 'amharic', theme: 'dark', favorites: ['65'], fontSize: 20 },
  version: 0,
});

let disk: Record<string, string> = {};
let finishRead: () => void = () => {};
let readsToFail = 0;
let reads = 0;

// A slow phone: the first read finishes only when the test says so
mock.module('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: (name: string) => {
      reads++;
      if (readsToFail > 0) {
        readsToFail--;
        return Promise.reject(new Error('disk not ready'));
      }
      const value = disk[name] ?? null;
      return new Promise((resolve) => { finishRead = () => resolve(value); });
    },
    setItem: async (name: string, value: string) => { disk[name] = value; },
    removeItem: async (name: string) => { delete disk[name]; },
  },
}));

const settle = () => new Promise((resolve) => setTimeout(resolve, 5));

// The store as a newly opened app has it, not the one the other tests already loaded
const openApp = (name: string): Promise<typeof import('./appStore')> => import(`./appStore?${name}`);

beforeEach(() => {
  disk = { 'mobile-storage': SAVED };
  readsToFail = 0;
  reads = 0;
});

test('opening the app never writes defaults over saved favorites', async () => {
  const { useAppStore, whenStoreReady } = await import('./appStore');

  // Something changes the store before the saved data has been read
  useAppStore.getState().incrementAppOpens();
  await settle();
  expect(disk['mobile-storage']).toBe(SAVED);

  let ready = false;
  whenStoreReady(() => {
    ready = true;
    useAppStore.getState().incrementAppOpens();
  });
  expect(ready).toBe(false);

  finishRead();
  await settle();
  expect(ready).toBe(true);
  expect(useAppStore.getState().favorites).toEqual(['65']);

  // Later changes are saved, together with what was there before
  const saved = JSON.parse(disk['mobile-storage']).state;
  expect(saved.favorites).toEqual(['65']);
  expect(saved.language).toBe('amharic');
  expect(saved.review.appOpenCount).toBeGreaterThan(0);
});

test('a new install is asked for a language, and an older one still in English is asked once', async () => {
  const { useAppStore } = await import('./appStore');
  const reload = async () => {
    const done = useAppStore.persist.rehydrate();
    finishRead();
    await done;
    return useAppStore.getState().languageChosen;
  };

  expect(await reload()).toBe(true); // older version, already in Amharic
  disk['mobile-storage'] = SAVED.replace('amharic', 'english');
  expect(await reload()).toBe(false);
  expect(useAppStore.getState().favorites).toEqual(['65']);
  useAppStore.getState().setLanguage('english');
  await settle();
  expect(await reload()).toBe(true);
  disk = {};
  expect(await reload()).toBe(false);
  useAppStore.getState().setLanguage('amharic');
  await settle();
  expect(await reload()).toBe(true);
});

test('recent hymns: newest first, no repeats, ten at most, saved', async () => {
  const { useAppStore } = await import('./appStore');
  const done = useAppStore.persist.rehydrate(); // saved by a version without recents
  finishRead();
  await done;
  expect(useAppStore.getState().recentHymns).toEqual([]);

  for (let id = 1; id <= 12; id++) useAppStore.getState().addRecentHymn(String(id));
  useAppStore.getState().addRecentHymn('5');
  await settle();
  const expected = ['5', '12', '11', '10', '9', '8', '7', '6', '4', '3'];
  expect(useAppStore.getState().recentHymns).toEqual(expected);
  expect(JSON.parse(disk['mobile-storage']).state.recentHymns).toEqual(expected);
  expect(useAppStore.getState().favorites).toEqual(['65']);
});

test('after a failed read nothing is written, and the next try keeps both sides', async () => {
  disk['mobile-storage'] = JSON.stringify({
    state: {
      language: 'amharic',
      theme: 'dark',
      favorites: ['65', '12'],
      recentHymns: ['3', '65'],
      fontSize: 28,
      review: { appOpenCount: 7, hymnsViewedCount: 9, lastReviewPrompt: 123, reviewPromptCount: 1 },
    },
    version: 0,
  });
  const before = disk['mobile-storage'];
  readsToFail = 1;
  const { useAppStore, whenStoreReady } = await openApp('retry');
  let ready = 0;
  whenStoreReady(() => { ready++; });
  await settle();

  useAppStore.getState().toggleFavorite('100');
  useAppStore.getState().toggleFavorite('65'); // already saved, but not shown yet
  useAppStore.getState().addRecentHymn('65');
  useAppStore.getState().incrementHymnsViewed();
  useAppStore.getState().setFontSize(34);
  await settle();
  expect(disk['mobile-storage']).toBe(before);
  expect(ready).toBe(0);

  await Bun.sleep(350);
  finishRead();
  await settle();
  expect(ready).toBe(1);
  const expected = {
    language: 'amharic',
    languageChosen: true,
    theme: 'dark',
    favorites: ['65', '12', '100'],
    recentHymns: ['65', '3'],
    fontSize: 34,
    review: { appOpenCount: 7, hymnsViewedCount: 10, lastReviewPrompt: 123, reviewPromptCount: 1 },
  };
  expect(useAppStore.getState()).toMatchObject(expected);
  expect(JSON.parse(disk['mobile-storage']).state).toEqual(expected);

  // From here on removing a favorite works as always
  useAppStore.getState().toggleFavorite('65');
  await settle();
  expect(JSON.parse(disk['mobile-storage']).state.favorites).toEqual(['12', '100']);
});

test('when every read fails the app still works, and the saved data is left alone', async () => {
  readsToFail = 100;
  const { useAppStore } = await openApp('give-up');
  await Bun.sleep(4500);
  expect(reads).toBe(4);
  useAppStore.getState().setTheme('light');
  await settle();
  expect(useAppStore.getState().theme).toBe('light');
  expect(disk['mobile-storage']).toBe(SAVED);
}, 10000);

test('damaged data is put aside, so that saving works again', async () => {
  disk['mobile-storage'] = SAVED.slice(0, 40);
  const { useAppStore } = await openApp('damaged');
  finishRead();
  await settle();
  expect(useAppStore.getState().languageChosen).toBe(false);
  useAppStore.getState().toggleFavorite('7');
  await settle();
  expect(disk['mobile-storage-damaged']).toBe(SAVED.slice(0, 40));
  expect(JSON.parse(disk['mobile-storage']).state.favorites).toEqual(['7']);
});
