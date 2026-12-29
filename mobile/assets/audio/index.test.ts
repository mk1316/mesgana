import { expect, test } from 'bun:test';
import { allHymns } from '../../data/hymns';

// Bun would read a recording as code, so each one stands for its own path here
Bun.plugin({
  name: 'recordings',
  setup: (build) => {
    build.onLoad({ filter: /\.mp3$/ }, ({ path }) => ({ loader: 'object', exports: { path } }));
  },
});
const { AUDIO_BY_PADDED_ID, getAudioAssetForHymnId } = await import('./index');

const keys = Object.keys(AUDIO_BY_PADDED_ID);

test('every recording belongs to a hymn in the app', () => {
  const ids = allHymns.map((hymn) => hymn.id.padStart(3, '0'));
  expect(keys.filter((key) => !ids.includes(key))).toEqual([]);
});

test('no recording is used for two hymns', () => {
  const files = Object.values(AUDIO_BY_PADDED_ID).map((file) => file.path);
  expect(files.every(Boolean)).toBe(true);
  expect(new Set(files).size).toBe(files.length);
});

test('175 hymns have a recording', () => {
  expect(allHymns.filter((hymn) => getAudioAssetForHymnId(hymn.id))).toHaveLength(175);
  expect(getAudioAssetForHymnId('282')).toBeUndefined();
  expect(getAudioAssetForHymnId('284')).toBeUndefined();
});

test("each hymn's recording has its own number and a plain file name", () => {
  for (const [key, file] of Object.entries(AUDIO_BY_PADDED_ID)) {
    expect(file.path.split('/').pop()).toBe(`hymn-${key}.mp3`);
  }
});
