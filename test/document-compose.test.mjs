import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, parseSop } from '../src/core/sop.mjs';
import { createSynthesizer } from '../src/index.mjs';
import { sourceEnvelope } from '../src/nlu/source-envelope.mjs';

const letter = [
  '@directive syntax.clause form=imperative verb="Draft" complement=$document',
  '@document syntax.nominal dependent="a" head="letter"',
  '@recipient syntax.nominal head="Zoë"',
  '@address syntax.relation marker="to" from=$directive to=$recipient',
].join('\n');
const revision = [
  '@directive syntax.clause form=imperative verb="Shorten" complement=$object',
  '@object syntax.nominal head="it"',
].join('\n');

async function sessionFor(t, syntax) {
  const nluReader = {
    name: 'authoring-fixture',
    async parse(text) {
      const admission = sourceEnvelope(text) ?? undefined;
      return { sop: text === 'Shorten it.' ? revision : syntax, admission };
    },
  };
  const synthesizer = await createSynthesizer({ storage: 'memory', records: [], nluReader });
  t.after(() => synthesizer.close());
  return synthesizer.createSession();
}

test('document rendering executes an addressed layout against the admitted verbatim body', async (t) => {
  const session = await sessionFor(t, letter);
  const body = 'The date is 5 May.\r\nLeave {audience} as written. 💡';
  const { reply, meta, circuit, stages } = await session.turn(
    'Draft a letter to Zoë with this body: ' + body,
    { captureStages: true },
  );
  assert.equal(reply, 'Dear Zoë,\n\n' + body);
  assert.equal(meta.status, 'document_literal');
  const [passage] = circuit.byType('turn.passage');
  const [step] = circuit.byType('plan.document_step');
  assert.equal(attrFirst(step, 'passage'), passage.id);
  assert.equal(attrFirst(step, 'content'), attrFirst(passage, 'text'));
  const [invocation] = circuit.byType('tool.template_render');
  assert.equal(attrFirst(invocation, 'source'), step.id);
  const [executed] = parseSop(stages.find(({ name }) => name === 'tool_execution').output);
  assert.equal(executed.type, 'tool.template_result');
  assert.equal(attrFirst(executed, 'invocation'), invocation.id);
  assert.equal(attrFirst(executed, 'value'), reply);
  const [cnl] = circuit.byType('chat.reply');
  assert.equal(attrFirst(cnl, 'source'), executed.id);
  const [artifact] = circuit.byType('session.artifact');
  assert.equal(attrFirst(artifact, 'kind'), 'letter');
  assert.equal(attrFirst(artifact, 'text'), reply);
  assert.equal(attrFirst(artifact, 'evidence_id'), executed.id);

  const next = await session.turn('Shorten it.');
  assert.equal(next.circuit.byType('sem.artifact_reference').length, 1);
});

test('document instructions and unsupported tone never become executable literal text', async (t) => {
  for (const [text, syntax] of [
    ['Draft a letter to Zoë: ask to reschedule.', letter],
    ['Draft a friendly letter to Zoë with this body: 5 May works.', letter.replace('dependent="a"', 'dependent="a" dependent="friendly"')],
  ]) {
    const session = await sessionFor(t, syntax);
    const { meta, circuit } = await session.turn(text);
    assert.equal(meta.status, 'document_unavailable');
    for (const type of ['plan.document_step', 'tool.template_render', 'tool.template_result', 'session.artifact']) {
      assert.equal(circuit.byType(type).length, 0, type);
    }
  }
});

test('a bound request composes a new sentence with exactly the approved object', async (t) => {
  const syntax = [
    letter,
    '@purpose syntax.relation marker="to" from=$directive to=$act',
    '@act syntax.clause form=nonfinite verb="request" complement=$object',
    '@object syntax.nominal dependent="the" dependent="June" head="agenda"',
  ].join('\n');
  const session = await sessionFor(t, syntax);
  const { reply, meta, circuit } = await session.turn('Draft a letter to Zoë to request the June agenda.');
  assert.equal(meta.status, 'document_composed');
  assert.equal(reply, 'Dear Zoë,\n\nI am writing to request the June agenda.');
  assert.equal(circuit.byType('turn.passage').length, 0);
  assert.equal(circuit.byType('plan.document_step').length, 0);
  const [action] = circuit.byType('plan.document_act');
  const [ready] = circuit.byType('plan.document_act_ready');
  const [step] = circuit.byType('plan.document_act_step');
  assert.equal(attrFirst(ready, 'action'), action.id);
  assert.equal(attrFirst(step, 'ready'), ready.id);
  assert.equal(attrFirst(step, 'object'), 'the June agenda');
  assert.equal(circuit.byType('tool.template_result').length, 1);
  assert.equal(attrFirst(circuit.byType('session.artifact')[0], 'text'), reply);
});

test('descriptive letter recipients retain their complete phrase in a neutral header', async (t) => {
  const body = 'The date is 5 May.\r\nKeep {audience} verbatim.';
  const descriptions = [
    { determiner: 'the', noun: 'registrar' },
    { determiner: 'my', noun: 'manager' },
  ];
  for (const { determiner, noun } of descriptions) {
    const recipient = determiner + ' ' + noun;
    const addressed = letter.replace('head="Zoë"', `dependent="${determiner}" head="${noun}"`);
    const cases = [
      {
        syntax: addressed,
        text: `Draft a letter to ${recipient} with this body: ${body}`,
        content: body,
        status: 'document_literal',
        stepType: 'plan.document_step',
        layout: 'document.letter.recipient',
      },
      {
        syntax: [
          addressed,
          '@purpose syntax.relation marker="to" from=$directive to=$act',
          '@act syntax.clause form=nonfinite verb="request" complement=$object',
          '@object syntax.nominal dependent="a" head="transcript"',
        ].join('\n'),
        text: `Draft a letter to ${recipient} to request a transcript.`,
        content: 'I am writing to request a transcript.',
        status: 'document_composed',
        stepType: 'plan.document_act_step',
        layout: 'document.request.letter.recipient',
      },
    ];
    for (const example of cases) {
      const session = await sessionFor(t, example.syntax);
      const { reply, meta, circuit } = await session.turn(example.text);
      assert.equal(meta.status, example.status);
      assert.equal(reply, 'To: ' + recipient + '\n\n' + example.content);
      const [step] = circuit.byType(example.stepType);
      assert.equal(attrFirst(step, 'audience'), recipient);
      assert.equal(attrFirst(step, 'layout'), example.layout);
    }
  }
});
