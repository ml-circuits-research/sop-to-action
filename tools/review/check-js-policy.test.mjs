import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkJavaScript } from './js-policy.mjs';
import { schemaIndex } from './js-policy-schema.mjs';
import { isRuntimeJs } from './changed-js.mjs';

const sop = `
@dispatch core.type of=sem.dispatch closed=true
@dispatch.mode core.slot of=sem.dispatch key=mode kind=atom enum=scoped enum=unresolved
@dispatch.head core.slot of=sem.dispatch key=head kind=string
@dispatch.subject core.slot of=sem.dispatch key=subject kind=string
@other core.type of=sem.other closed=true
@other.mode core.slot of=sem.other key=mode kind=atom enum=arbitrary
@clause core.slot of=syntax.clause key=form kind=atom enum=interrogative
@clause.subject core.slot of=syntax.clause key=subject kind=ref type=syntax.nominal
`;
const schemas = schemaIndex([sop, '@unrelated vocabulary.entry head="France" label="arbitrary"']);
const check = (text, ranges) => checkJavaScript(text, schemas, ranges);
const codes = text => check(text).map(finding => finding.code);

test('detects hardcoded lexical matching through property access, aliases, collections and regexes', () => {
  const source = `
    import { attrFirst as get } from "native-sop";
    const read = get;
    const vocabulary = new Set(["country", "capital"]);
    const exact = /^Paris|France$/iu;
    function decide(wire) {
      const { attrs } = wire;
      const noun = attrs.head?.[0]?.toLowerCase();
      let observed;
      observed = read(wire, "verb");
      if (vocabulary.has(noun) || exact.test(observed)) return true;
      if (wire.attrs.dependent.some(token => token === "which")) return true;
      if (["when", "where"].includes(wire["modifier"])) return true;
      return noun.startsWith("city");
    }
  `;
  const results = check(source);
  assert.equal(results.filter(finding => finding.code === 'literal-language-decision').length, 5);
  assert.ok(results.some(finding => finding.message.includes('Paris|France')));
  assert.ok(results.some(finding => finding.message.includes('"which"')));
});

test('exact enum declarations do not authorize literal behavior selection, and upstream types are advisory', () => {
  assert.deepEqual(codes(`
    const [wire] = circuit.byType("sem.dispatch");
    const mode = attrFirst(wire, "mode");
    if (mode === "scoped") use(wire);
    if (mode === "arbitrary") use(wire);
    if (field(wire, "head") === "France") use(wire);
    if (wire.type === "sem.other") use(wire);
    for (const candidate of circuit.byType("sem.other")) {
      if (field(candidate, "mode") === "arbitrary") use(candidate);
    }
    c.byType("sem.dispatch").filter(({ mode }) => mode === "unresolved");
  `), ['literal-enum-routing', 'undeclared-wire-decision', 'literal-language-decision', 'literal-enum-routing', 'literal-enum-routing']);
  assert.deepEqual(codes(`
    function decide(wire) {
      if (wire.type === "sem.dispatch" && ["scoped", "unresolved"].includes(field(wire, "mode"))) use(wire);
      if (wire.type === "syntax.clause" && field(wire, "form") === "interrogative") use(wire);
      if (wire.type === "syntax.nominal") use(wire);
    }
  `), ['literal-enum-routing', 'external-schema-review', 'literal-enum-routing', 'external-schema-review']);
  assert.ok(check('wire => wire.type === "syntax.nominal"')[0].advisory);
});

test('distinguishes catalog-driven decisions and typed declarations from hardcoded reply, IDs and predicates', () => {
  assert.deepEqual(codes(`
    const patterns = loadSop();
    const group = new Map(patterns.map(row => [field(row, "head"), row]));
    const [wire] = circuit.byType("sem.dispatch");
    if (group.has(field(wire, "head"))) emit(wire);
    if (wire.id === policy.id) emit(wire);
    if (wire.object === other.object) emit(wire);
    const route = { status: "scoped", reply: { text: value } };
    const evidence = circuit.makeWire(nextId(), "sem.dispatch", { mode: field(policy, "mode"), subject: observed });
  `), []);
  const results = check(`
    const known = { "Q42": true, "Q84": true };
    const property = new Map([["P31", routeA], ["P17", routeB]]);
    function renderReply(wire) {
      if (wire.id === "decision.capital") return "Paris is the capital.";
      if (known[wire.object]) return { text: "An answer" };
      return property.get(field(wire, "predicate"));
    }
    const outgoing = { reply: "A fixed fallback." };
    const generateReply = () => "A fixed answer.";
    circuit.makeWire("scope.britain", "sem.dispatch", { mode: "arbitrary" });
  `);
  assert.equal(results.filter(finding => finding.code === 'literal-wire-decision').length, 4);
  assert.equal(results.filter(finding => finding.code === 'literal-language-decision').length, 4);
  assert.equal(results.filter(finding => finding.code === 'undeclared-wire-decision').length, 1);
});

test('relevant changed alias lines can expose an unchanged decision; unrelated later changes do not', () => {
  const text = [
    'const allowed = ["country"];',
    'function route(wire) {',
    '  if (allowed.includes(wire.attrs.head[0])) return true;',
    '  return false;',
    '}',
  ].join('\n');
  assert.equal(check(text, [[1, 1]]).length, 1);
  assert.equal(check(text, [[3, 3]]).length, 1);
  assert.equal(check(text, [[4, 4]]).length, 0);
  assert.equal(check('const = broken;')[0].code, 'parse-error');
});

test('production scope includes additional runtime helper directories and excludes tooling and tests', () => {
  for (const path of ['libs/semantics/src/read.mjs', 'libs/evaluation/src/runtime.cjs', 'libs/stages.mjs',
    'src/read.js', 'demo-chat/cli.mjs', 'runtime-helpers/answer.mjs', 'lib.cjs']) assert.ok(isRuntimeJs(path), path);
  for (const path of ['libs/semantics/eval/a.mjs', 'libs/semantics/src/a.test.mjs', 'tools/review/a.mjs',
    'test/a.mjs', 'scripts/build.mjs', 'vite.config.js', 'knowledge/data/catalog.sop']) assert.ok(!isRuntimeJs(path), path);
});

const bin = fileURLToPath(new URL('check-js-policy.mjs', import.meta.url));
function tempRepo(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'sop-js-guard-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trimEnd();
  const write = (file, text) => {
    const target = join(cwd, file);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, text);
  };
  const run = (...args) => spawnSync(process.execPath, [bin, ...args], { cwd, encoding: 'utf8' });
  git('init', '--quiet');
  git('config', 'user.name', 'SOP guard test');
  git('config', 'user.email', 'sop-guard@example.invalid');
  git('config', 'commit.gpgsign', 'false');
  git('config', 'core.hooksPath', '/dev/null');
  return { git, write, run };
}
const unsafe = 'export const decide = wire => wire.attrs.head[0] === "France";\n';

test('default checks new and working paths, and staged inspects committed contents even when worktree masks them', t => {
  const { git, write, run } = tempRepo(t);
  write('knowledge/schema/test.sop', sop);
  git('add', '.');
  git('commit', '-qm', 'baseline');
  write('libs/testlib/src/core.mjs', unsafe);
  write('other-runtime/helper with spaces.mjs', unsafe);
  write('test/ignore.mjs', unsafe);
  git('add', 'libs/testlib/src/core.mjs');
  write('libs/testlib/src/core.mjs', 'export const decide = rows => rows.length > 0;\n');
  const all = run();
  assert.equal(all.status, 1, all.stderr);
  assert.match(all.stderr, /libs\/testlib\/src\/core\.mjs.*index/u);
  assert.match(all.stderr, /other-runtime\/helper with spaces\.mjs.*working/u);
  assert.doesNotMatch(all.stderr, /test\/ignore\.mjs/u);
  const staged = run('--staged');
  assert.equal(staged.status, 1, staged.stderr);
  assert.match(staged.stderr, /core\.mjs.*index/u);
  assert.doesNotMatch(staged.stderr, /helper with spaces/u);
});

test('committed range, explicit empty tree and unborn HEAD are supported', t => {
  const { git, write, run } = tempRepo(t);
  write('src/new.cjs', unsafe.replace('export const decide', 'const decide'));
  git('add', '.');
  assert.match(run('--staged').stderr, /new\.cjs.*index/u);
  git('commit', '-qm', 'first');
  const base = git('rev-parse', 'HEAD');
  const empty = git('hash-object', '-w', '-t', 'tree', '/dev/null');
  assert.equal(run('--base', empty, '--head', 'HEAD').status, 1);
  write('src/new.cjs', unsafe + 'export const unrelated = true;\n');
  git('add', '.');
  git('commit', '-qm', 'append unrelated line and change export');
  assert.equal(run('--base', base, '--head', 'HEAD').status, 1);
  const second = git('rev-parse', 'HEAD');
  write('src/new.cjs', unsafe + 'export const unrelated = false;\n');
  git('add', '.');
  git('commit', '-qm', 'change unrelated line');
  const result = run('--base', second, '--head', 'HEAD');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(run('--head', 'HEAD').status, 2);
});

test('the staged schema cannot borrow a new enum only present in the working tree', t => {
  const { git, write, run } = tempRepo(t);
  write('knowledge/schema/test.sop', sop);
  git('add', '.');
  git('commit', '-qm', 'schema');
  write('src/decision.mjs', 'export const decide = circuit => circuit.byType("sem.dispatch").some(wire => field(wire, "mode") === "pending");\n');
  git('add', 'src/decision.mjs');
  write('knowledge/schema/test.sop', sop.replace('enum=scoped enum=unresolved', 'enum=scoped enum=unresolved enum=pending'));
  const result = run('--staged');
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /sem\.dispatch\.mode/u);
});

test('follows local expression and trivial return accessors without following a cycle indefinitely', () => {
  assert.deepEqual(codes(`
    const key = w => w.attrs.head[0];
    function value(w) { return attrFirst(w, "object"); }
    const one = w => two(w);
    const two = w => one(w);
    if (key(wire) === "capital" || value(wire) === "Q42" || one(wire) === "unknown") emit();
  `), ['literal-language-decision', 'literal-wire-decision']);
});

test('validates selector types and read slots without granting authority from unrelated reference targets', () => {
  const graph = schemaIndex([sop + '\n@other.follow core.slot of=sem.other key=follow kind=ref type=sem.not_declared']);
  const results = checkJavaScript(`
    const [wire] = circuit.byType("sem.dispatch");
    const {attrs} = wire;
    if (circuit.byType("sem.not_declared").length && attrs.unlisted) report();
    if (circuit.byType("syntax.nominal").length) report();
  `, graph);
  assert.deepEqual(results.map(finding => finding.code),
    ['undeclared-wire-decision', 'undeclared-wire-slot', 'external-schema-review']);
  assert.deepEqual(results.map(finding => finding.advisory), [false, false, true]);
});
