import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createSynthesizer } from '../../../src/index.mjs';
import { formatSop, parseSop } from '../../kernel/src/sop.mjs';
import { fixtureStore } from '../../../eval/fixtures/discourse-reference/factual-evidence.mjs';
import { digest } from '../../../eval/external/sample.mjs';
import { loadSyntaxSnapshot, replaySyntaxReader } from '../../../eval/external/syntax-snapshot.mjs';

const page = readFileSync(new URL('../../../docs/semantic-stage.md', import.meta.url), 'utf8');
const blocks = [...page.matchAll(/^```sop\n([\s\S]*?)^```/gm)].map(match => parseSop(match[1]));
function excerpt(type) {
  const matches = blocks.filter(wires => wires.some(wire => wire.type === type));
  assert.equal(matches.length, 1, 'Expected one documented excerpt for ' + type);
  return matches[0];
}

function matchesReplay(circuit, excerpt) {
  for (const wire of excerpt) {
    const actual = circuit.get(wire.id);
    assert.equal(actual?.type, wire.type, wire.id);
    assert.deepEqual(actual.attrs, wire.attrs, wire.id);
  }
}

test('documented pronoun, capital plan and reply come from the same factual replay', async () => {
  const panel = new URL('../../../eval/fixtures/discourse-reference/', import.meta.url);
  const raw = readFileSync(new URL('factual.json', panel), 'utf8');
  const { rows, facts } = JSON.parse(raw);
  const selection = rows.map(({ id, turns }) => ({ id, turns }));
  const reader = replaySyntaxReader(loadSyntaxSnapshot(new URL('factual.brainvss.json', panel)), selection, {
    pool: 'authored-factual-discourse-reference', manifestDigest: digest(raw), percent: 100,
    sampleSeed: 'factual-discourse-reference-v1', nlu: 'brainvss',
  });
  assert.equal(selection[0].id, 'possessive-capital');
  const app = await createSynthesizer({ ...fixtureStore(facts), nluReader: reader });
  try {
    const session = app.createSession();
    const [prior, question] = selection[0].turns;
    await session.turn(prior);
    const { circuit, reply } = await session.turn(question);
    assert.equal(reply, 'The capital of Uruguay is Montevideo.');
    matchesReplay(circuit, excerpt('sem.resolution_state'));
  } finally { await app.close(); }
});

test('documented qualified email and revision wires reproduce across consecutive turns', async () => {
  const sources = excerpt('sem.nominal_phrase');
  const app = await createSynthesizer({ storage: 'memory', records: [], nluReader: { name: 'documentation' } });
  try {
    const session = app.createSession();
    const draft = await session.turn('Draft a formal email to Mira to request a copy of the invoice.', {
      syntaxSopOverride: formatSop(sources.filter(wire => wire.type.startsWith('syntax.'))),
    });
    matchesReplay(draft.circuit, sources);
    matchesReplay(draft.circuit, excerpt('plan.document_goal'));
    const revised = await session.turn('Shorten it to one sentence.', { syntaxSopOverride: [
      '@shorten syntax.clause form=imperative verb="Shorten" complement=$it',
      '@it syntax.nominal head="it"',
      '@to syntax.relation from=$shorten to=$count marker="to"',
      '@count syntax.nominal dependent="one" head="sentence"',
    ].join('\n') });
    assert.equal(revised.reply, 'To: Mira\n\nI am writing to request a copy of the invoice.');
    matchesReplay(revised.circuit, excerpt('sem.artifact_reference'));
  } finally { await app.close(); }
});
