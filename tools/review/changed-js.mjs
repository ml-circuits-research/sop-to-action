import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const split = output => output.split('\0').filter(Boolean);
const js = /\.(?:js|mjs|cjs)$/u;
const nonRuntimeRoot = /^(?:tools|scripts|test|tests|eval|benchmarks|docs|examples?|build|dist|coverage|node_modules|\.github|\.cache)\//u;
const nonRuntimePart = /(?:^|\/)(?:tests?|eval|benchmarks?|fixtures|coverage|node_modules)(?:\/|$)|\.(?:test|spec|config)\.[^/]+$/u;
const schema = /^knowledge\/schema\/.+\.sop$/u;

export const isRuntimeJs = name => js.test(name) && !nonRuntimeRoot.test(name) && !nonRuntimePart.test(name);

function git(root, args) {
  return execFileSync('git', ['--literal-pathspecs', ...args], { cwd: root, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'] });
}
export function repositoryRoot(cwd) {
  return git(cwd, ['rev-parse', '--show-toplevel']).trimEnd();
}

function revision(root, ref, kind = 'commit') {
  return git(root, ['rev-parse', '--verify', '--end-of-options', ref + '^{' + kind + '}']).trimEnd();
}

function tracked(root, tree, untracked = false) {
  if (tree === 'working' || tree === 'index') {
    const existing = split(git(root, ['ls-files', '-z', '--cached']));
    const extra = untracked ? split(git(root, ['ls-files', '-z', '--others', '--exclude-standard'])) : [];
    return [...new Set([...existing, ...extra])];
  }
  return split(git(root, ['ls-tree', '-r', '-z', '--name-only', tree]));
}

function load(root, tree, name) {
  if (tree === 'working') {
    const path = resolve(root, name);
    return existsSync(path) ? readFileSync(path, 'utf8') : undefined;
  }
  return git(root, ['show', tree === 'index' ? ':' + name : tree + ':' + name]);
}

function diffArgs(from, tree) {
  return tree === 'index' ? ['--cached', from] : tree === 'working' ? [from] : [from, tree];
}

function lineRanges(diff) {
  return Array.from(diff.matchAll(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gmu),
    ([, start, count]) => [Number(start), Number(start) + Number(count ?? 1) - 1]).filter(([a, b]) => a <= b);
}

function snapshot(root, from, tree) {
  const diff = diffArgs(from, tree);
  const flags = ['--no-renames', '--no-ext-diff', '--no-textconv'];
  const names = split(git(root, ['diff', ...flags, '--name-only', '--diff-filter=AMT', '-z', ...diff, '--']));
  const untracked = tree === 'working' ? split(git(root, ['ls-files', '-z', '--others', '--exclude-standard'])) : [];
  const files = [...new Set([...names, ...untracked])].filter(isRuntimeJs).sort().flatMap(name => {
    const text = load(root, tree, name);
    if (text === undefined) return [];
    const ranges = untracked.includes(name) ? [[1, Infinity]] : lineRanges(git(root,
      ['diff', ...flags, '--unified=0', '--text', ...diff, '--', name]));
    return ranges.length ? [{ name, text, ranges }] : [];
  });
  return { tree, files, schema: files.length ? tracked(root, tree, tree === 'working').filter(name => schema.test(name))
    .map(name => load(root, tree, name)).filter(text => text !== undefined) : [] };
}

export function changedSnapshots(root, { base, head, staged } = {}) {
  if (staged && (base || head)) throw new Error('--staged cannot be combined with a commit range');
  if (head && !base) throw new Error('--head requires --base');
  if (base) return [snapshot(root, revision(root, base, 'tree'), revision(root, head ?? 'HEAD'))];
  let current;
  try {
    current = revision(root, 'HEAD');
  } catch (error) {
    // The canonical empty tree also works before a repository has a first commit.
    if (!git(root, ['symbolic-ref', '-q', 'HEAD']).startsWith('refs/heads/')) throw error;
    current = git(root, ['hash-object', '-t', 'tree', '--stdin']).trimEnd();
  }
  return staged ? [snapshot(root, current, 'index')] : [snapshot(root, current, 'index'), snapshot(root, current, 'working')];
}
