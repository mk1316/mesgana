import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { everywhere, type Section } from './sections';

export const ROOT = join(import.meta.dir, '..');

const EXTENSIONS = ['', '.ts', '.tsx', '.js', '.android.tsx', '.ios.tsx', '.native.tsx', '/index.ts', '/index.tsx'];
const transpiler = new Bun.Transpiler({ loader: 'tsx' });

/** The project file an import means, or nothing for a package. */
function resolve(specifier: string, from: string): string | undefined {
  const base = specifier.startsWith('@/')
    ? join(ROOT, specifier.slice(2))
    : specifier.startsWith('.')
      ? join(dirname(from), specifier)
      : undefined;
  if (!base) return undefined;
  const found = EXTENSIONS.map((extension) => base + extension).find((p) => existsSync(p) && statSync(p).isFile());
  if (!found) throw new Error(`${relative(ROOT, from)} imports ${specifier}, which was not found`);
  return found;
}

const isExcepted = (path: string, except: string[]) => except.some((e) => path === e || (e.endsWith('/') && path.startsWith(e)));

/** Every project file a section uses, as paths from the mobile folder. */
export function filesOf(section: Section): string[] {
  const seen = new Set<string>();
  const visit = (file: string) => {
    const path = relative(ROOT, file);
    if (seen.has(path) || isExcepted(path, section.except ?? [])) return;
    seen.add(path);
    if (!/\.[jt]sx?$/.test(path)) return;
    const source = readFileSync(file, 'utf8');
    // Bun leaves out type-only imports, but garbles the — in recording names, so require() is read here
    const specifiers = [
      ...transpiler.scanImports(source).filter((i) => i.kind !== 'require-call').map((i) => i.path),
      ...[...source.matchAll(/require\(\s*(['"])((?:\\.|(?!\1).)+)\1/g)].map((m) => m[2].replace(/\\(.)/g, '$1')),
    ];
    for (const specifier of specifiers) {
      const target = resolve(specifier, file);
      if (target) visit(target);
    }
  };
  for (const entry of section.entries) {
    if (!existsSync(join(ROOT, entry))) throw new Error(`Section "${section.id}" names ${entry}, which does not exist`);
    visit(join(ROOT, entry));
  }
  for (const path of everywhere.flatMap(expand)) seen.add(path);
  return [...seen].sort();
}

function expand(path: string): string[] {
  const full = join(ROOT, path);
  if (!existsSync(full)) return [];
  return path.endsWith('/') ? readdirSync(full).map((name) => path + name) : [path];
}

/** A short code for each file's content: two runs are the same if the codes are. */
export const hashesOf = (files: string[]): Record<string, string> =>
  Object.fromEntries(files.map((path) => [path, Bun.hash(readFileSync(join(ROOT, path))).toString(36)]));

/** Files that changed, came or went between two runs. */
export const changedFiles = (before: Record<string, string>, now: Record<string, string>): string[] =>
  [...new Set([...Object.keys(before), ...Object.keys(now)])].filter((path) => before[path] !== now[path]).sort();
