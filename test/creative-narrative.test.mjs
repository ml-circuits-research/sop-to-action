import test from 'node:test';
import assert from 'node:assert/strict';
import { attrFirst } from '../src/core/sop.mjs';
import { createSynthesizer } from '../src/index.mjs';

const findByKind = (result, type, kind) => result.circuit.byType(type)
  .find((wire) => attrFirst(wire, 'kind') === kind);

test('creative requests bind character and audience roles and deliver a narrative artifact', async () => {
  const synth = await createSynthesizer({ strategy: 'guided-synthesis', storage: 'memory', seed: 101 });
  try {
    const { turn, session } = synth.createSession();

    const named = await turn('make a little story about a nice person named Juh');
    const namedIntent = findByKind(named, 'turn.intent', 'creative');
    assert.equal(attrFirst(namedIntent, 'target'), 'Juh');
    assert.equal(attrFirst(namedIntent, 'arg.cast'), 'a nice person');
    assert.equal(attrFirst(namedIntent, 'arg.name'), 'Juh');
    assert.match(named.reply, /a nice person named Juh/);
    assert.match(named.reply, /Juh (knelt in the mud to help|picked up the groceries)/);
    assert.doesNotMatch(named.reply, /France|verified|I can't/);

    const invented = await turn('invent something');
    const inventionIntent = findByKind(invented, 'turn.intent', 'creative');
    assert.equal(attrFirst(inventionIntent, 'arg.mode'), 'fiction');
    assert.equal(attrFirst(inventionIntent, 'target'), 'Juh');
    assert.match(invented.reply, /a nice person named Juh/);
    assert.notEqual(invented.reply, named.reply);
    assert.doesNotMatch(invented.reply, /clarify|rephrase/);

    const children = await turn('Make me a story for children about some rabbits');
    const childIntent = findByKind(children, 'turn.intent', 'creative');
    assert.equal(attrFirst(childIntent, 'target'), 'rabbits');
    assert.equal(attrFirst(childIntent, 'arg.audience'), 'children');
    assert.match(children.reply, /some rabbits/);
    assert.match(children.reply, /kite.*bush|duck.*lost its way/);

    for (const result of [named, invented, children]) {
      const goal = findByKind(result, 'plan.goal', 'compose_narrative');
      const artifact = findByKind(result, 'solve.finding', 'narrative_result');
      assert.ok(goal);
      assert.ok(result.circuit.byType('plan.step').some((wire) => attrFirst(wire, 'cap') === 'text.compose'));
      assert.equal(result.reply, attrFirst(artifact, 'text'));
      assert.ok(synth.validateCircuit(result.circuit).ok);
    }
    assert.equal(session.lastArtifact.text, children.reply);
    assert.equal(session.history.at(-1).facts.length, 0);
  } finally {
    await synth.close();
  }
});

test('narrative roles generalize and grounded accounts and introspection still work', async () => {
  const synth = await createSynthesizer({ strategy: 'ensemble', storage: 'memory', seed: 44 });
  try {
    const { turn } = synth.createSession();
    const children = await turn('Could you tell me a bedtime story about two foxes?');
    assert.match(children.reply, /two foxes/);
    assert.equal(attrFirst(findByKind(children, 'turn.intent', 'creative'), 'arg.audience'), 'children');

    const named = await turn('Write a story about a helpful carpenter called Mira Chen.');
    assert.equal(attrFirst(findByKind(named, 'turn.intent', 'creative'), 'target'), 'Mira Chen');
    assert.match(named.reply, /helpful carpenter named Mira Chen/);

    const grounded = await turn('Tell me a story about Venus.');
    assert.match(grounded.reply, /Venus.*planet/);
    assert.ok(findByKind(grounded, 'solve.finding', 'compose_story'));

    const factual = await turn('Tell me a true story about a person named Orli Venn.');
    assert.match(factual.reply, /verified (?:knowledge|material)|source material/);
    assert.equal(findByKind(factual, 'solve.finding', 'narrative_result'), undefined);

    const introspect = await turn('What topics do you know?');
    assert.ok(findByKind(introspect, 'solve.finding', 'introspect_topics'));

    const ability = await turn('Can you write stories?');
    assert.match(ability.reply, /^Yes/i);
    assert.ok(findByKind(ability, 'solve.finding', 'compose_ability'));

    const terse = await turn('Can you write stories? Answer with a single word: yes or no.');
    assert.match(terse.reply, /^Yes[.!]?$/i);
    assert.equal(attrFirst(findByKind(terse, 'solve.finding', 'compose_ability'), 'answer_to'),
      findByKind(terse, 'turn.question', 'verify_ability').id);

    const edit = await turn('Proofread this: I has a pen.');
    assert.ok(findByKind(edit, 'turn.intent', 'proofread'));
    assert.equal(findByKind(edit, 'turn.intent', 'creative'), undefined);
  } finally {
    await synth.close();
  }
});

test('open invention carries forward only the immediately preceding story subject', async () => {
  const synth = await createSynthesizer({ strategy: 'ensemble', storage: 'memory', seed: 71 });
  try {
    const fresh = synth.createSession();
    await fresh.turn('My name is Robin.');
    const standalone = await fresh.turn('Invent something.');
    assert.ok(findByKind(standalone, 'solve.finding', 'narrative_result'));
    assert.doesNotMatch(standalone.reply, /Robin/);

    const { turn } = synth.createSession();
    await turn('Write a story about a helpful musician named Talin Vale.');
    for (const prompt of ['Invent something.', 'Make something up.']) {
      const repair = await turn(prompt);
      assert.equal(attrFirst(findByKind(repair, 'plan.goal', 'compose_narrative'), 'topic'), 'Talin Vale');
      assert.match(repair.reply, /Talin Vale/);
    }

    const replacement = await turn('Invent something about a hummingbird.');
    assert.match(replacement.reply, /a hummingbird/);
    assert.doesNotMatch(replacement.reply, /Talin Vale/);

    const different = await turn('Invent something with a new character.');
    assert.ok(findByKind(different, 'solve.finding', 'narrative_result'));
    assert.doesNotMatch(different.reply, /hummingbird|new character/);

    await turn('Write a story about a helpful musician named Talin Vale.');
    const unrelated = await turn('Invent something else.');
    assert.doesNotMatch(unrelated.reply, /Talin Vale/);

    await turn('Write a story about a helpful musician named Talin Vale.');
    await turn('What is the capital of France?');
    const interrupted = await turn('Invent something.');
    assert.doesNotMatch(interrupted.reply, /Talin Vale|France|Paris/);

    const trueStory = await turn('Tell me a true story about a person named Marin Holst.');
    assert.ok(findByKind(trueStory, 'solve.finding', 'compose_thin'));
    const fictionalRepair = await turn('Invent something.');
    assert.ok(findByKind(fictionalRepair, 'solve.finding', 'narrative_result'));
    assert.match(fictionalRepair.reply, /Marin Holst/);
  } finally {
    await synth.close();
  }
});

test('narrative length revisions preserve the story and leave ordinary comparisons available', async () => {
  const synth = await createSynthesizer({ strategy: 'ensemble', storage: 'memory', seed: 71 });
  try {
    const { turn, session } = synth.createSession();
    const first = await turn('Make a small story about an hero called Bibil');
    const original = session.history.at(-1).narrative;
    assert.match(first.reply, /a hero named Bibil/);
    assert.equal(original.outcome, 'narrative_result');

    const larger = await turn('make it larger');
    assert.equal(findByKind(larger, 'turn.intent', 'compare'), undefined);
    assert.equal(attrFirst(findByKind(larger, 'turn.intent', 'creative'), 'arg.style'), 'revision');
    assert.ok(session.history.at(-1).narrative.wordCount > original.wordCount);

    const trimmed = await turn('Trim it.');
    assert.equal(attrFirst(findByKind(trimmed, 'turn.intent', 'creative'), 'arg.style'), 'revision');
    assert.ok(trimmed.circuit.byType('lex.cue').some((cue) =>
      attrFirst(cue, 'means') === 's2a.relation.narrative_contract' && attrFirst(cue, 'token') === 'trim'));
    assert.ok(session.history.at(-1).narrative.wordCount < attrFirst(findByKind(larger, 'turn.intent', 'creative'), 'arg.words'));

    const page = await turn('the story, should be larger, create a page large story');
    const revised = session.history.at(-1).narrative;
    assert.equal(revised.pages, '1');
    assert.ok(revised.wordCount >= 225 && revised.wordCount <= 275);
    assert.equal(revised.arc, original.arc);
    assert.equal(revised.opening, original.opening);
    assert.match(page.reply, /Bibil found the old ferry rope/);

    const corrected = await turn('No, I want a on page story');
    assert.equal(attrFirst(findByKind(corrected, 'turn.intent', 'creative'), 'arg.pages'), '1');
    assert.equal(session.history.at(-1).narrative.arc, original.arc);

    const nero = await turn('create a two pages story about Nero');
    assert.match(nero.reply, /^A fictional story\n\n/);
    assert.match(nero.reply, /Nero/);
    assert.doesNotMatch(nero.reply, /Bibil/);
    const fictional = session.history.at(-1).narrative;
    assert.equal(fictional.pages, '2');
    assert.ok(fictional.wordCount >= 450 && fictional.wordCount <= 550);
    assert.notEqual(fictional.arc, original.arc);
    assert.ok(synth.validateCircuit(nero.circuit).ok);

    const byWords = await turn('Write a 100-word story about a fox');
    assert.ok(findByKind(byWords, 'solve.finding', 'narrative_result'));
    assert.ok(Math.abs(session.history.at(-1).narrative.wordCount - 100) <= 5);

    const comparison = await turn('Which is larger, France or Germany?');
    assert.ok(findByKind(comparison, 'turn.intent', 'compare'));
    assert.match(comparison.reply, /France.*larger.*Germany/);
  } finally {
    await synth.close();
  }
});
