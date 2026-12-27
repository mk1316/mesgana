/**
 * Says which parts of the app still need testing on a phone, and remembers what is done.
 * Results are saved after every section, so a run that is cut off carries on where it stopped.
 *
 *   bun e2e/plan.ts                       what is left to test, and why
 *   bun e2e/plan.ts all                   the same, but test everything (before a release)
 *   bun e2e/plan.ts start <section>       begin a section, and show its steps
 *   bun e2e/plan.ts pass <section> [note]
 *   bun e2e/plan.ts fail <section> <what went wrong>
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { changedFiles, filesOf, hashesOf, ROOT } from './fingerprint';
import { sections, type Section } from './sections';

interface Result {
  status: 'started' | 'pass' | 'fail';
  startedAt: string;
  endedAt?: string;
  note?: string;
  files: Record<string, string>;
}

const RESULTS = process.env.E2E_RESULTS ?? join(ROOT, 'e2e/results/progress.json');
const results: Record<string, Result> = existsSync(RESULTS) ? JSON.parse(readFileSync(RESULTS, 'utf8')) : {};

function save() {
  mkdirSync(dirname(RESULTS), { recursive: true });
  // Written beside the old file first, so being cut off here can't lose the results
  writeFileSync(`${RESULTS}.new`, JSON.stringify(results, null, 2));
  renameSync(`${RESULTS}.new`, RESULTS);
}

const minutes = ({ startedAt, endedAt }: Result) =>
  endedAt ? (Date.parse(endedAt) - Date.parse(startedAt)) / 60_000 : undefined;

/** Why a section needs testing, or nothing if its last pass still counts. */
function reason(section: Section): string | undefined {
  const last = results[section.id];
  if (!last) return 'not tested yet';
  if (last.status === 'started') return 'was cut off';
  if (last.status === 'fail') return `failed: ${last.note}`;
  const changed = changedFiles(last.files, hashesOf(filesOf(section)));
  if (changed.length === 0) return undefined;
  return `changed: ${changed.slice(0, 3).join(', ')}${changed.length > 3 ? ` and ${changed.length - 3} more` : ''}`;
}

function show() {
  let left = 0;
  let total = 0;
  for (const section of sections) {
    const why = reason(section);
    const took = results[section.id] && minutes(results[section.id]);
    if (why) left += 1;
    if (why && took) total += took;
    const time = took === undefined ? '' : ` (${took.toFixed(1)} min last time)`;
    console.log(`${why ? 'TEST' : 'ok  '}  ${section.id.padEnd(20)} ${why ?? 'passed, nothing changed since'}${time}`);
  }
  console.log(`\n${left} of ${sections.length} sections to test${total ? `, about ${Math.ceil(total)} min for those timed before` : ''}`);
}

function find(id: string | undefined): Section {
  const section = sections.find((s) => s.id === id);
  if (section) return section;
  console.error(`No section "${id ?? ''}". Choose from: ${sections.map((s) => s.id).join(', ')}`);
  process.exit(1);
}

const [command, id, ...words] = process.argv.slice(2);
const note = words.join(' ') || undefined;

if (command === undefined) {
  show();
} else if (command === 'all') {
  if (existsSync(RESULTS)) renameSync(RESULTS, RESULTS.replace(/\.json$/, `-${Date.now()}.json`));
  for (const key of Object.keys(results)) delete results[key];
  show();
} else if (command === 'start') {
  const section = find(id);
  // Noted now, not at the end, so an edit made during the test still counts as a change
  results[section.id] = { status: 'started', startedAt: new Date().toISOString(), files: hashesOf(filesOf(section)) };
  save();
  console.log(`${section.name}\n${section.steps.map((step) => `- ${step}`).join('\n')}`);
} else if (command === 'pass' || command === 'fail') {
  const section = find(id);
  const result = results[section.id];
  if (result?.status !== 'started') {
    console.error(`Run "start ${section.id}" first`);
    process.exit(1);
  }
  if (command === 'fail' && !note) {
    console.error('Say what went wrong');
    process.exit(1);
  }
  Object.assign(result, { status: command, endedAt: new Date().toISOString(), note });
  save();
  show();
} else {
  console.error(`Unknown command "${command}". Use start, pass, fail or all, or nothing to see what is left`);
  process.exit(1);
}
