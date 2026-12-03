import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, attrValues, parseSop } from '../src/core/sop.mjs';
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
  const [executed, header] = parseSop(stages.find(({ name }) => name === 'tool_execution').output);
  assert.equal(executed.type, 'tool.template_result');
  assert.equal(attrFirst(executed, 'invocation'), invocation.id);
  assert.equal(attrFirst(executed, 'value'), reply);
  const [cnl] = circuit.byType('chat.reply');
  assert.equal(attrFirst(cnl, 'source'), executed.id);
  const [artifact] = circuit.byType('session.artifact');
  assert.equal(attrFirst(artifact, 'kind'), 'letter');
  assert.equal(attrFirst(artifact, 'text'), reply);
  assert.equal(attrFirst(artifact, 'evidence_id'), executed.id);
  assert.equal(attrFirst(artifact, 'required_count'), '1');
  const [unit] = circuit.byType('session.required_unit');
  assert.equal(attrFirst(unit, 'artifact'), artifact.id);
  assert.equal(attrFirst(unit, 'role'), 'audience');
  assert.equal(attrFirst(unit, 'argument'), 'Zoë');
  assert.equal(attrFirst(unit, 'budget'), 'structural');
  assert.equal(attrFirst(unit, 'text'), 'Dear Zoë,\n\n');
  assert.equal(attrFirst(unit, 'origin_id'), header.id);

  const next = await session.turn('Shorten it.');
  assert.equal(next.circuit.byType('sem.artifact_reference').length, 1);
  assert.equal(next.reply, 'Dear Zoë,\n\nThe date is 5 May.');
});

test('unaddressed supplied bodies introduce no required units', async (t) => {
  const syntax = letter.split('\n').slice(0, 2).join('\n');
  const body = 'Keep {heading} and 💡.\r\nFollow through.';
  const session = await sessionFor(t, syntax);
  const { circuit, reply, meta } = await session.turn('Draft a letter with this body: ' + body);
  assert.equal(meta.status, 'document_literal');
  assert.equal(reply, body);
  const [artifact] = circuit.byType('session.artifact');
  assert.equal(attrFirst(artifact, 'required_count'), undefined);
  assert.equal(circuit.byType('session.required_unit').length, 0);
});

test('a delayed revision retains the exact protected unit and its original provenance', async (t) => {
  const session = await sessionFor(t, letter);
  const draft = await session.turn('Draft a letter to Zoë with this body: The gate opens at nine. Leave the sign in place.');
  const [original] = draft.circuit.byType('session.artifact');
  const [originalUnit] = draft.circuit.byType('session.required_unit');
  assert.equal(draft.meta.status, 'document_literal');
  await session.turn('Thanks for that.', { syntaxSopOverride: '' });

  const revision = await session.turn('Shorten it.');
  const view = revision.circuit.get('session.history_view');
  const [reference] = revision.circuit.byType('sem.artifact_reference');
  const prior = revision.circuit.get(attrFirst(reference, 'artifact'));
  assert.equal(prior.id, 'carry.1.' + original.id);
  assert.deepEqual(prior.attrs, original.attrs);
  assert.equal(attrFirst(view, 'source_turn'), '1');
  assert.equal(attrFirst(view, 'current_turn'), '3');
  assert.ok(attrValues(view, 'input').includes('carry.1.' + originalUnit.id));
  const delivered = revision.circuit.byType('session.artifact').find(wire => attrFirst(wire, 'turn') === '3');
  const carriedUnit = revision.circuit.byType('session.required_unit').find(wire => attrFirst(wire, 'artifact') === delivered.id);
  assert.equal(attrFirst(carriedUnit, 'text'), 'Dear Zoë,\n\n');
  assert.equal(attrFirst(carriedUnit, 'origin_id'), attrFirst(originalUnit, 'origin_id'));
  assert.equal(attrFirst(carriedUnit, 'origin_turn'), '1');
  assert.equal(revision.reply, 'Dear Zoë,\n\nThe gate opens at nine.');
});

test('an addressed literal with one supplied sentence cannot shorten to its header alone', async (t) => {
  const session = await sessionFor(t, letter);
  const first = await session.turn('Draft a letter to Zoë with this body: The date is 5 May.');
  assert.equal(first.reply, 'Dear Zoë,\n\nThe date is 5 May.');
  const next = await session.turn('Shorten it.');
  assert.equal(next.meta.status, 'extract_not_shorter');
  assert.equal(next.circuit.byType('session.artifact').some(wire => attrFirst(wire, 'turn') === '2'), false);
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

test('qualified object evidence flows into the rendered document and preserved artifact', async (t) => {
  const cases = [
    {
      purpose: 'to request',
      object: 'a copy of the invoice for January',
      action: [
        '@purpose syntax.relation marker="to" from=$directive to=$act',
        '@act syntax.clause form=nonfinite verb="request" complement=$object',
        '@object syntax.nominal dependent="a" head="copy"',
        '@of syntax.relation marker="of" from=$object to=$invoice',
        '@invoice syntax.nominal dependent="the" head="invoice"',
        '@for syntax.relation marker="for" from=$invoice to=$month',
        '@month syntax.nominal head="January"',
      ],
      qualifiers: ['of', 'for'],
    },
    {
      purpose: 'asking for',
      object: 'the receipt for  January',
      action: [
        '@purpose syntax.relation from=$document to=$act',
        '@act syntax.clause form=nonfinite verb="asking"',
        '@asking_for syntax.relation marker="for" from=$act to=$object',
        '@object syntax.nominal dependent="the" head="receipt"',
        '@for syntax.relation marker="for" from=$object to=$month',
        '@month syntax.nominal head="January"',
      ],
      qualifiers: ['for'],
    },
  ];

  for (const { purpose, object, action, qualifiers } of cases) {
    const session = await sessionFor(t, [letter, ...action].join('\n'));
    const { reply, meta, circuit } = await session.turn(`Draft a letter to Zoë ${purpose} ${object}.`);
    assert.equal(meta.status, 'document_composed');
    assert.equal(reply, 'Dear Zoë,\n\nI am writing to request ' + object + '.');
    const [plan] = circuit.byType('plan.document_act');
    const phrase = circuit.byType('sem.nominal_phrase').find((wire) => wire.id === attrFirst(plan, 'object_phrase'));
    assert.equal(attrFirst(phrase, 'text'), object);
    assert.equal(attrFirst(plan, 'object'), object);
    assert.deepEqual(attrValues(plan, 'object_qualifier'), qualifiers);
    const [step] = circuit.byType('plan.document_act_step');
    assert.equal(attrFirst(step, 'object'), object);
    const [call] = circuit.byType('tool.template_render');
    const [result] = circuit.byType('tool.template_result');
    assert.equal(attrFirst(call, 'source'), step.id);
    assert.equal(attrFirst(result, 'invocation'), call.id);
    assert.equal(attrFirst(result, 'value'), reply);
    const [artifact] = circuit.byType('session.artifact');
    assert.equal(attrFirst(artifact, 'text'), reply);
    assert.equal(attrFirst(artifact, 'evidence_id'), result.id);
    const unit = circuit.byType('session.required_unit').find(wire => attrFirst(wire, 'role') === 'communicative_intent');
    assert.equal(attrFirst(unit, 'artifact'), artifact.id);
    assert.equal(attrFirst(unit, 'argument'), object);
    assert.equal(attrFirst(unit, 'text'), 'I am writing to request ' + object + '.');
  }
});

test('qualifiers do not discharge dangling scope or an additional obligation', async (t) => {
  const request = [
    letter,
    '@purpose syntax.relation marker="to" from=$directive to=$act',
    '@act syntax.clause form=nonfinite verb="request" complement=$object',
    '@object syntax.nominal dependent="a" head="copy"',
    '@of syntax.relation marker="of" from=$object to=$invoice',
    '@invoice syntax.nominal dependent="the" head="invoice"',
  ];
  const cases = [
    {
      end: ' for.',
      syntax: ['@for syntax.relation marker="for" from=$object to=$dangling', '@dangling syntax.nominal head="Tomorrow"'],
      hole: 'for',
    },
    {
      end: ' for January.',
      syntax: [
        '@for syntax.relation marker="for" from=$act to=$month',
        '@month syntax.nominal head="January"',
      ],
      hole: 'for',
    },
    {
      end: ' unlike the duplicate.',
      syntax: [
        '@unlike syntax.relation marker="unlike" from=$invoice to=$duplicate',
        '@duplicate syntax.nominal head="duplicate" dependent="the"',
      ],
      hole: 'unlike',
    },
    {
      end: ' for their room.',
      syntax: [
        '@for syntax.relation marker="for" from=$invoice to=$room',
        '@room syntax.nominal head="room" dependent="their"',
      ],
      hole: 'for',
    },
    {
      end: ' and send it.',
      syntax: [
        '@next syntax.clause form=imperative verb="send" complement=$it',
        '@it syntax.nominal head="it"',
        '@and syntax.coordination conjunct=$directive conjunct=$next conjunction="and"',
      ],
      hole: 'next',
    },
  ];
  for (const { end, syntax, hole } of cases) {
    const session = await sessionFor(t, [...request, ...syntax].join('\n'));
    const { meta, circuit } = await session.turn('Draft a letter to Zoë to request a copy of the invoice' + end);
    assert.equal(meta.status, 'document_unavailable');
    assert.ok(circuit.byType('plan.document_hole').some((wire) =>
      attrFirst(wire, 'reason') === 'unbound_scope' && attrFirst(wire, 'evidence') === hole));
    assert.equal(circuit.byType('plan.document_act_ready').length, 0);
    assert.equal(circuit.byType('tool.template_result').length, 0);
  }
});
