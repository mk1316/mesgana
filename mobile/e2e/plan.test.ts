import { expect, test } from 'bun:test';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { changedFiles, filesOf, ROOT } from './fingerprint';
import { sections } from './sections';

const section = (id: string) => sections.find((s) => s.id === id)!;

test('a section knows the files its screens import, also indirectly', () => {
  const files = filesOf(section('singing'));
  expect(files).toContain('components/common/SingPage.tsx');
  expect(files).toContain('utils/fitText.ts');
  expect(files).toContain('app.json');
  expect(files).not.toContain('app/settings.tsx');
});

test('new hymn text reruns only the section about how hymns look', () => {
  const affected = sections.filter((s) => filesOf(s).includes('data/hymns/hymns1.ts'));
  expect(affected.map((s) => s.id)).toEqual(['hymn-text']);
});

test('every screen, component and hook belongs to a section', () => {
  const covered = new Set(sections.flatMap(filesOf));
  const all = ['app', 'components', 'hooks', 'store', 'utils'].flatMap((folder) =>
    (readdirSync(join(ROOT, folder), { recursive: true }) as string[]).map((name) => `${folder}/${name}`),
  );
  const code = all.filter((path) => /\.tsx?$/.test(path) && !path.endsWith('.test.ts'));
  expect(code.filter((path) => !covered.has(path))).toEqual([]);
});

test('files that changed, came or went are all noticed', () => {
  expect(changedFiles({ a: '1', b: '1', c: '1' }, { a: '1', b: '2', d: '1' })).toEqual(['b', 'c', 'd']);
});

test('a run that is cut off carries on, and keeps what had passed', () => {
  const folder = mkdtempSync(join(tmpdir(), 'plan-'));
  const plan = (...args: string[]) => {
    const env = { ...process.env, E2E_RESULTS: join(folder, 'progress.json') };
    const run = Bun.spawnSync([process.execPath, join(import.meta.dir, 'plan.ts'), ...args], { env });
    return { out: run.stdout.toString(), exitCode: run.exitCode };
  };
  try {
    expect(plan('pass', 'search').exitCode).toBe(1);
    plan('start', 'search');
    plan('pass', 'search');
    plan('start', 'audio');
    const { out } = plan();
    expect(out).toMatch(/ok +search/);
    expect(out).toMatch(/TEST +audio +was cut off/);
    expect(out).toContain(`${sections.length - 1} of ${sections.length} sections to test`);
    expect(plan('all').out).toMatch(/TEST +search/);
    expect(existsSync(join(folder, 'progress.json'))).toBe(false);
  } finally {
    rmSync(folder, { recursive: true });
  }
});
