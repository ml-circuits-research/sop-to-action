import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { parseSop } from '../../kernel/src/sop.mjs';

const repo = fileURLToPath(new URL('../../../', import.meta.url));
const docs = join(repo, 'docs');
const published = new URL('https://ml-circuits-research.github.io/sop-to-action/');
const repoPath = /^\/ml-circuits-research\/sop-to-action\/(blob|tree)\/[^/]+\/(.+)$/u;
const read = (directory, file) => readFileSync(join(directory, file), 'utf8');

const markdownFiles = readdirSync(docs, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith('.md'));

function docLinks(file) {
  const source = read(docs, file).replace(/^[ \t]*```[^\n]*\n[\s\S]*?^[ \t]*```[ \t]*$/gmu, '');
  return [...source.matchAll(/\]\(<?([^\s>)]+)>?(?:\s+"[^"]*")?\)/gu)].map(([, target]) => target);
}

function publishedFile(file, target) {
  const base = new URL(file.split(sep).map(encodeURIComponent).join('/'), published);
  const url = new URL(target, base);
  if (url.origin !== published.origin) return null;
  const path = decodeURIComponent(url.pathname);
  assert.ok(path.startsWith(published.pathname), `${file}: ${target} leaves the published docs root`);
  const relative = path.slice(published.pathname.length);
  assert.ok(!relative.split('/').includes('..'), `${file}: ${target} leaves the published docs root`);
  return relative.endsWith('/') || !relative ? relative + 'index.md' : relative;
}

test('the Pages landing page links to every top-level guide', () => {
  const linked = new Set(docLinks('index.md').map((target) => publishedFile('index.md', target)));
  for (const { name, parentPath } of markdownFiles) {
    if (parentPath === docs && name !== 'index.md') {
      assert.ok(linked.has(name) || linked.has(name.replace(/\.md$/u, '.html')), `index.md is missing a link to ${name}`);
    }
  }
});

test('guide links stay within Pages or point to an existing GitHub repository path', () => {
  for (const { name, parentPath } of markdownFiles) {
    const file = relative(docs, join(parentPath, name));
    for (const target of docLinks(file)) {
      const local = publishedFile(file, target);
      if (local !== null) {
        assert.ok(statSync(join(docs, local), { throwIfNoEntry: false })?.isFile()
          || (local.endsWith('.html')
            && statSync(join(docs, local.replace(/\.html$/u, '.md')), { throwIfNoEntry: false })?.isFile()),
        `${file}: published target does not exist for ${target}`);
        continue;
      }
      const url = new URL(target, published);
      const match = url.hostname === 'github.com' && repoPath.exec(url.pathname);
      if (!match) continue;
      const [, kind, path] = match;
      const info = statSync(join(repo, decodeURIComponent(path)), { throwIfNoEntry: false });
      assert.ok(kind === 'blob' ? info?.isFile() : info?.isDirectory(), `${file}: repository target does not exist for ${target}`);
    }
  }
});

test('the documented scoped lookup rule matches the installed SOP rule', () => {
  const guide = read(docs, 'circuit-transformations.md');
  const snippets = [...guide.matchAll(/^```sop[ \t]*\r?\n([\s\S]*?)^```[ \t]*$/gmu)]
    .flatMap(([, sop]) => parseSop(sop));
  const ruleId = 'refine.scoped_lookup';
  const documented = snippets.filter(({ id }) => id === ruleId);
  const installed = parseSop(read(repo, 'knowledge/stages/plan-refinement/rules.sop'))
    .filter(({ id }) => id === ruleId);
  assert.equal(installed.length, 1);
  assert.deepEqual(documented, installed);
});
