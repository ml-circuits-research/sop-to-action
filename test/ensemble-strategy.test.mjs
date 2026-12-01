import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/core/rng.mjs';
import { SchemaValidator } from '../src/core/schema-validator.mjs';
import { attrFirst, parseSop } from '../src/core/sop.mjs';
import { createNluReader } from '../src/nlu/reader.mjs';
import {
  AVAILABLE_STRATEGIES,
  createSynthesizer,
  resolveStrategyName,
} from '../src/index.mjs';
import {
  EnsembleStrategy,
  activePolicies,
  loadMembers,
  loadPolicies,
  rankCandidates,
} from '../src/strategies/ensemble.mjs';

const p = (rel) => fileURLToPath(new URL(`../${rel}`, import.meta.url));
const ENSEMBLE_SCHEMA = p('schemas/w.s2a.ensemble.schema.sop');
const MEMBERS_FILE = p('knowledge/rules/ensemble/members.sop');
const POLICY_FILE = p('knowledge/rules/ensemble/policy.sop');

const STRICT_TURN = 'Can penguins fly? Answer with a single word: yes or no.';

test('ensemble.member wires are the membership: data decides who runs, in which priority order', async () => {
  const members = loadMembers();
  assert.deepEqual(
    members.map((member) => member.strategy).sort(),
    ['beam-kernel', 'decision-table', 'episodic-qud', 'guided-synthesis', 'horn-regression'],
  );
  // The declarative order is by descending priority, so the first member is the tie-break winner.
  for (let i = 1; i < members.length; i++) {
    assert.ok(members[i - 1].priority >= members[i].priority, 'members must be priority ordered');
  }

  // A different data file means a different membership — nothing about the list lives in JS.
  const dir = mkdtempSync(join(tmpdir(), 's2a-ensemble-'));
  try {
    const file = join(dir, 'members.sop');
    writeFileSync(file, [
      '@em.only ensemble.member strategy=horn-regression priority=10 enabled=true',
      '@em.off ensemble.member strategy=beam-kernel priority=99 enabled=false',
    ].join('\n'), 'utf8');
    const loaded = loadMembers(file, ENSEMBLE_SCHEMA);
    // Both wires load (a disabled member stays documented); priority descending puts beam first.
    assert.deepEqual(loaded.map((member) => member.strategy), ['beam-kernel', 'horn-regression']);
    const strategy = new EnsembleStrategy({ membersFile: file, engineFor: () => null });
    assert.deepEqual(strategy.memberNames(), ['horn-regression']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  assert.equal(resolveStrategyName('ens'), 'ensemble');
  assert.equal(resolveStrategyName('6'), 'ensemble');
  assert.equal(AVAILABLE_STRATEGIES[0], 'ensemble');
});

test('the ensemble schema rejects a member that names the ensemble itself (recursion guard)', () => {
  const validator = new SchemaValidator([ENSEMBLE_SCHEMA]);
  for (const file of [MEMBERS_FILE, POLICY_FILE]) {
    const check = validator.validate(parseSop(readFileSync(file, 'utf8')), { strictUnknownTypes: true });
    assert.equal(check.ok, true, `${file}: ${JSON.stringify(check.violations)}`);
  }
  const self = validator.validate(
    parseSop('@em.loop ensemble.member strategy=ensemble priority=100'),
    { strictUnknownTypes: true },
  );
  assert.equal(self.ok, false);
  assert.ok(self.violations.some((v) => v.kind === 'domain' && v.key === 'strategy' && v.value === 'ensemble'));
});

test('the strict-answer policy makes a compliant candidate win on a final-answer turn', () => {
  const policies = loadPolicies();
  // "final_answer" is the cue the shared grounding binds for "Answer with a single word: …".
  const active = activePolicies(policies, new Set(['final_answer']));
  assert.ok(active.some((policy) => policy.kind === 'strict'), 'the strict policy must activate on its cue');
  assert.ok(!activePolicies(policies, new Set()).some((policy) => policy.kind === 'strict'),
    'without the cue the strict policy stays inert');

  // The padded candidate is the more "fluent" one (better metrics, more sentences); the bare one
  // complies with the constraint. Only the policy data decides which of them wins.
  const candidates = [
    {
      strategy: 'padded',
      priority: 99,
      text: 'No — penguins are birds that cannot fly at all. Their wings became flippers.',
      metrics: { flu: 9, coh: 9, weird: false, repeat: false },
    },
    {
      strategy: 'bare',
      priority: 1,
      text: 'No.',
      metrics: { flu: 4, coh: 4, weird: false, repeat: false },
    },
  ];

  const strict = rankCandidates({ candidates, policies: active, tieRng: createRng(1) });
  assert.equal(strict.winner.strategy, 'bare');
  assert.equal(strict.winner.strictOk, 1);
  assert.equal(strict.reason, 'strict');

  // Compliance outranks naturalness: the padded reply wins on the metrics and still loses here.
  const dominant = rankCandidates({
    candidates: [candidates[0], { ...candidates[1], metrics: { flu: 100, coh: 100, weird: false, repeat: false } }],
    policies: active,
    tieRng: createRng(1),
  });
  assert.equal(dominant.winner.strategy, 'bare');
  assert.equal(dominant.reason, 'strict');

  const loose = rankCandidates({
    candidates,
    policies: activePolicies(policies, new Set()),
    tieRng: createRng(1),
  });
  assert.equal(loose.winner.strategy, 'padded', 'without the strict cue the metrics decide');

  // Same input + same seed => same pick, whatever the tie looks like.
  const first = rankCandidates({ candidates, policies: active, tieRng: createRng(7) });
  const second = rankCandidates({ candidates, policies: active, tieRng: createRng(7) });
  assert.equal(first.winner.strategy, second.winner.strategy);
  assert.deepEqual(first.ranking.map((c) => c.strategy), second.ranking.map((c) => c.strategy));
});

test('a turn runs the members on the shared formalization, scores them, and returns a winner verbatim', async () => {
  const synth = await createSynthesizer({ strategy: 'ensemble', storage: 'memory', seed: 101 });
  try {
    const session = synth.createSession();
    await session.turn('Hi, I am Andrei and I love astronomy.');
    const res = await session.turn('How many moons does Mars have? Answer with just the number.');

    const meta = res.meta?.ensemble;
    assert.ok(meta, 'the turn meta must carry the ensemble diagnostics');
    assert.equal(res.strategy, 'ensemble');
    assert.equal(meta.members.length, loadMembers().filter((m) => m.enabled).length);
    assert.ok(meta.pick.strategy, 'a winner must be reported');
    assert.ok(meta.activePolicies.includes('final_answer_discipline'), 'the strict policy must be active');

    // Verbatim: the reply IS a candidate's own chat.reply text, not a composition of several.
    const replyWire = res.circuit.get('reply1');
    assert.ok(replyWire, 'the winning circuit must carry the reply wire');
    const wireText = attrFirst(replyWire, 'text', '');
    assert.equal(res.reply, wireText);
    const candidateTexts = meta.members.map((member) => member.text);
    assert.ok(candidateTexts.includes(res.reply), `reply must be a candidate verbatim: ${JSON.stringify(res.reply)}`);
    assert.equal(
      meta.members.find((member) => member.strategy === meta.pick.strategy)?.text,
      res.reply,
      'the winner named in the meta must own the returned text',
    );
    assert.equal(synth.validateCircuit(res.circuit).ok, true, JSON.stringify(synth.validateCircuit(res.circuit).violations));
    assert.match(res.reply, /\b2\b/, 'the strict number turn must still answer 2');
  } finally {
    await synth.close();
  }
});

test('NLU parses the turn ONCE, no matter how many members the ensemble runs', async () => {
  const inner = await createNluReader({ strategy: 'spacy' });
  const counts = { parse: 0, parseDiscourse: 0 };
  const counting = {
    name: inner.name,
    async parse(text, ...rest) {
      counts.parse += 1;
      return inner.parse(text, ...rest);
    },
    async parseDiscourse(text, ...rest) {
      counts.parseDiscourse += 1;
      return inner.parseDiscourse(text, ...rest);
    },
    validateSyntax: (...args) => inner.validateSyntax(...args),
  };
  const synth = await createSynthesizer({ strategy: 'ensemble', storage: 'memory', seed: 101, nluReader: counting });
  try {
    const session = synth.createSession();
    const res = await session.turn(STRICT_TURN);
    assert.ok(res.meta.ensemble.members.length > 1, 'several candidates must have run');
    // One formalization per turn, whichever NLU entry point the host picks: a two-sentence turn
    // (the strict ones carry an instruction sentence) goes through parseDiscourse, a single
    // sentence through parse. Both count as the ONE parse the members share.
    assert.equal(counts.parse + counts.parseDiscourse, 1, 'the turn must be formalized exactly once');
    assert.equal(counts.parse, 0, 'a two-sentence turn must not be parsed sentence-by-sentence');
    assert.equal(counts.parseDiscourse, 1);
  } finally {
    await synth.close();
    await inner.close();
  }
});

test('the ensemble is deterministic per seed: the same turns pick the same candidate', async () => {
  const turns = [
    'Hi, I am Andrei and I love astronomy.',
    STRICT_TURN,
    'How many moons does Mars have? Answer with just the number.',
  ];
  const run = async () => {
    const synth = await createSynthesizer({ strategy: 'ensemble', storage: 'memory', seed: 101 });
    try {
      const session = synth.createSession();
      const out = [];
      for (const text of turns) {
        const res = await session.turn(text);
        out.push({ reply: res.reply, pick: res.meta.ensemble.pick.strategy, reason: res.meta.ensemble.pick.reason });
      }
      return out;
    } finally {
      await synth.close();
    }
  };
  const first = await run();
  const second = await run();
  assert.deepEqual(first, second);
  assert.ok(first.every((turn) => turn.reply.length > 0));
});
