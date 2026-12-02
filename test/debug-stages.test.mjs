import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createSynthesizer } from '../src/index.mjs';
import { parseSop, attrFirst, attrValues, formatWire } from '../src/core/sop.mjs';
import { formatDebug } from '../demo-chat/debug.mjs';

test('debug retains the executed plan and each candidate tool circuit before mutation', async () => {
  const synth = await createSynthesizer({ nluStrategy: 'hmm-rules', strategy: 'ensemble' });
  try {
    const text = 'Extract the dates: The fair opens on June 10, 2020.';
    const plain = await synth.createSession().turn(text);
    const traced = await synth.createSession().turn(text, { captureStages: true });
    assert.equal(plain.stages, undefined);
    assert.equal(traced.reply, plain.reply);
    assert.equal(traced.meta.ensemble.pick.strategy, plain.meta.ensemble.pick.strategy);
    assert.equal(traced.stages[0].sop, traced.nlu.sop);
    assert.equal(traced.stages.at(-1).sop, traced.circuit.toSop());
    assert.ok(traced.stages.some(f => f.scope === 'shared' && f.stage === 'after goal.synthesize'
      && parseSop(f.sop).some(w => w.type === 'plan.goal')));
    for (const { strategy } of traced.meta.ensemble.members) {
      const frames = traced.stages.filter(f => f.scope === strategy);
      const before = frames.find(f => f.stage.startsWith('before text.extract @'));
      const after = frames.find(f => f.stage.startsWith('after text.extract @'));
      const extracted = w => w.type === 'solve.finding' && attrFirst(w, 'kind') === 'extracted_item';
      assert.ok(before && after, strategy);
      assert.ok(!parseSop(before.sop).some(extracted), strategy);
      assert.ok(parseSop(after.sop).some(extracted), strategy);
      assert.equal(formatDebug(traced, String(traced.stages.indexOf(after) + 1)).at(-1), after.sop.trimEnd());
    }
    const selected = formatDebug(traced);
    assert.equal(selected[0], `Last chat input: ${text}`);
    const route = formatDebug(traced, 'short');
    assert.deepEqual(selected.slice(0, route.length), route);
    assert.ok(route.includes('Route through this turn'));
    assert.match(route.join('\n'), /Reason and run tools.*\btext\.extract\b/);
    assert.match(route.join('\n'), /Write the reply \(chat\.reply\)/);
    assert.ok(!route.some(line => /^[+-] @/.test(line)));
    assert.ok(selected.includes('Read the input'));
    assert.ok(selected.includes('Extract the requested material'));
    assert.ok(selected.includes('Write the reply'));
    assert.match(selected.join('\n'), /^\+ @reply1 chat\.reply/m);
    assert.ok(selected.some(line => line.startsWith('- @')));
    assert.ok(selected.length < formatDebug(traced, 'full').join('\n').split('\n').length);

    const parsed = new Map();
    for (const line of selected.filter(line => /^[+-] @/.test(line))) {
      const [wire] = parseSop(line.slice(2));
      if (line.startsWith('+')) parsed.set(wire.id, formatWire(wire));
      else {
        assert.equal(parsed.get(wire.id), formatWire(wire), 'removed wire was present in the previous snapshot');
        parsed.delete(wire.id);
      }
    }
    const finalized = new Map(parseSop(traced.circuit.toSop()).map(wire => [wire.id, formatWire(wire)]));
    assert.deepEqual(parsed, finalized);
    const unselected = traced.meta.ensemble.members.find(member => member.strategy !== traced.meta.ensemble.pick.strategy);
    assert.match(formatDebug(traced, unselected.strategy).join('\n'), /after text\.extract/);
    assert.match(formatDebug(traced, 'all').join('\n'), new RegExp(`\\] ${unselected.strategy} \|`));
    assert.ok(formatDebug(traced, 'list').every(line => !line.startsWith('@')));
    assert.match(formatDebug(traced, '99999').at(-1), /Unknown stage/);

    const multi = await synth.createSession().turn('The fair opens on June 10, 2020. It closes on June 12, 2020.', { captureStages: true });
    const sentences = multi.stages.filter(frame => frame.stage.startsWith('NLU sentence '));
    assert.equal(sentences.length, 2);
    for (const frame of sentences) {
      const number = String(multi.stages.indexOf(frame) + 1);
      for (const selector of ['full', 'all', number]) {
        const output = formatDebug(multi, selector);
        const heading = output.findIndex(line => line === `[${number}] shared | ${frame.stage}`);
        assert.ok(heading >= 0, selector);
        assert.equal(output[heading + 1], frame.sop.trimEnd());
      }
    }
  } finally {
    await synth.close();
  }
});

test('debug phase colors preserve the plain transcript and raw input', () => {
  const rawInput = '  Wriet a story.  ';
  const result = {
    strategy: 'guided-synthesis',
    nlu: { engine: 'hmm-rules' },
    text: '  Write a story.  ',
    stages: [
      { scope: 'shared', stage: 'NLU input to the planner', sop: '@c1 syntax.clause form=imperative verb="Write"' },
      { scope: 'output', stage: 'selected final circuit', sop: '@reply1 chat.reply text="Once upon a time."' },
    ],
  };
  const plain = formatDebug(result, '', { rawInput });
  const color = formatDebug(result, '', { rawInput, color: true });
  const ansi = /\x1b\[[0-9;]+m/g;
  assert.equal(color[0], `Last chat input: ${rawInput}`);
  assert.ok(plain.includes('# The reader received the spell-checked input:   Write a story.  '));
  assert.ok(plain.includes('# Source: hmm-rules reader. These syntax wires are passed to planning.'));
  assert.ok(plain.includes('# Source: final circuit used for the answer in chat.'));
  assert.ok(new Set(color.flatMap(line => line.match(ansi) || [])).size >= 3);
  assert.deepEqual(color.map(line => line.replace(ansi, '')), plain);
});

test('CLI debug retains the last chat input through commands and clears on session reset', () => {
  const rawInput = '  Extract the dates: The fair opens on June 10, 2020.  ';
  const cli = spawnSync(process.execPath, [
    fileURLToPath(new URL('../demo-chat/cli.mjs', import.meta.url)),
    '--nlu', 'hmm-rules', '--storage', 'memory', '--spell', 'off', '--strategy', 'guided-synthesis', '--no-color',
  ], {
    input: [rawInput, '/debug', '/dt', '/debug', '/reset', '/debug', rawInput, '/seed 42', '/debug', '/quit'].join('\n') + '\n',
    encoding: 'utf8',
  });
  assert.equal(cli.status, 0, cli.stderr);
  assert.deepEqual(cli.stdout.split('\n').filter(line => line.startsWith('Last chat input: ')),
    [`Last chat input: ${rawInput}`, `Last chat input: ${rawInput}`]);
  assert.equal(cli.stdout.split('\n').filter(line => line === 'Strategy: guided-synthesis.').length, 2);
  assert.equal(cli.stdout.split('\n').filter(line => line === 'Send a message first.').length, 2);
  assert.doesNotMatch(cli.stdout, /\x1b\[/);
});

test('a single recorded phase only needs a route list in short mode', () => {
  const result = {
    strategy: 'decision-table',
    text: 'Hello.',
    stages: [{ scope: 'shared', stage: 'NLU input to the planner', sop: '@n1 syntax.nominal head="Hello"' }],
  };
  assert.equal(formatDebug(result).filter(line => line === 'Read the input').length, 1);
  assert.ok(!formatDebug(result).includes('Route through this turn'));
  assert.equal(formatDebug(result, 'short').filter(line => line === '- Read the input').length, 1);
});

test('wire debug summarizes only large input worlds and keeps exact snapshots available', async () => {
  const synth = await createSynthesizer({ nluStrategy: 'hmm-rules' });
  try {
    const result = await synth.createSession().turn('What is Petra?', { captureStages: true });
    const plain = formatDebug(result).join('\n');
    assert.match(plain, /Large immutable input worlds are summarized.*\/debug full/);
    const snapshot = result.circuit.get('landmarks.snapshot');
    const projection = result.circuit.get(attrFirst(snapshot, 'projection'));
    const worlds = attrValues(projection, 'world');
    assert.equal(worlds.length, 8);
    assert.equal(plain.split('\n').filter((line) => line.startsWith('# + @landmarks.snapshot fact.snapshot')).length, worlds.length);
    attrValues(snapshot, 'rows').forEach((rows, index) => {
      const digest = createHash('sha256').update(rows).digest('hex');
      const summary = `source=${JSON.stringify(worlds[index])} | rows SHA-256=${digest}`
        + ` | ${Buffer.byteLength(rows)} UTF-8 bytes | ${parseSop(rows).length} embedded wires`
        + ` | source SHA-256=${attrValues(snapshot, 'revision')[index]}`;
      assert.ok(plain.includes(summary), worlds[index]);
    });
    assert.match(plain, /# \+ @turn\.text_rules wire\.text_rules .*source="knowledge\/rules\/plan\/text-corrections\.sop" \| sop SHA-256=[0-9a-f]{64} \| \d+ UTF-8 bytes \| \d+ embedded wires/);
    assert.doesNotMatch(plain, /\b(?:fact\.snapshot .*rows="|wire\.text_rules sop=")/);
    for (const type of ['plan.step', 'fact.query', 'fact.result', 'chat.reply']) {
      assert.ok(plain.split('\n').some((line) => line.startsWith('+ @') && line.includes(` ${type} `)), type);
    }
    assert.match(plain, /original="k\.cul\.petra"/);

    const full = formatDebug(result, 'full');
    const admitted = result.stages.find((frame) => frame.stage === 'Admitted syntax and artifact input');
    assert.ok(full.includes(admitted.sop.trimEnd()));
    const final = result.stages.at(-1);
    assert.ok(full.includes(final.sop.trimEnd()));
    assert.equal(formatDebug(result, String(result.stages.length)).at(-1), final.sop.trimEnd());
  } finally {
    await synth.close();
  }

  const raw = '@payload text.artifact kind=provided_text origin=turn text="' + 'long user text '.repeat(120) + '"';
  const smallWorld = '@small wire.text_rules sop="short input" sha256=example';
  const body = formatDebug({
    strategy: 'wire',
    meta: { engine: 'wire' },
    stages: [{ scope: 'wire', stage: 'Admitted syntax and artifact input', sop: [raw, smallWorld].join('\n') }],
  });
  assert.ok(body.includes(`+ ${raw}`));
  assert.ok(body.includes(`+ ${smallWorld}`));
});
