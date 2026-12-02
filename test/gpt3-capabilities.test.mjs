import test from 'node:test';
import assert from 'node:assert/strict';
import { createSpellBridge } from '../demo-chat/spell-bridge.mjs';
import { createSynthesizer } from '../src/index.mjs';

test('Live episodic teaching, proof-checked rule chaining, and multi-sentence reading comprehension (episodic-qud & guided-synthesis)', async () => {
  const synth = await createSynthesizer({ strategy: 'guided-synthesis', storage: 'memory', seed: 101 });
  try {
    // 1. Multi-turn in-context symbolic teaching & forward rule chaining
    const s1 = synth.createSession();
    const rRule = await s1.turn('Every server in red-zone requires 2FA.');
    assert.match(rRule.reply, /Noted 1 rule/i);

    const rFacts = await s1.turn('Billing-API is in red-zone, and 2FA prevents phishing.');
    assert.match(rFacts.reply, /Deduced: Billing-API requires 2FA/i);

    const rQuery = await s1.turn('What does Billing-API require, and what does that prevent?');
    assert.match(rQuery.reply, /Billing-API requires 2FA/i);
    assert.match(rQuery.reply, /2FA prevents phishing/i);

    const vq = synth.validateCircuit(rQuery.circuit);
    assert.equal(vq.ok, true, JSON.stringify(vq.violations));

    // 2. Standalone episodic-qud strategy handles unseen paragraph reading comprehension
    synth.setStrategy('episodic-qud');
    const s2 = synth.createSession();
    const rc = await s2.turn(
      'Elena moved from Cluj to Vienna in 2022 to study quantum optics. Her mentor is Dr. Novak. Where did Elena live before Vienna, why did she move, and who is her mentor?',
    );
    assert.equal(rc.strategy, 'episodic-qud');
    assert.match(rc.reply, /Cluj/i);
    assert.match(rc.reply, /quantum optics/i);
    assert.match(rc.reply, /Novak/i);
    const vrc = synth.validateCircuit(rc.circuit);
    assert.equal(vrc.ok, true, JSON.stringify(vrc.violations));
  } finally {
    await synth.close();
  }
});

test('QUD conversational state (possessive anaphora, ordinal follow-up, sense repair), WSD, span masking & aquatic mammal deduction', async () => {
  const synth = await createSynthesizer({ strategy: 'guided-synthesis', storage: 'memory', seed: 101 });
  try {
    const s = synth.createSession();

    // 1. Contextual WSD: mercury in fish (chemistry) vs Mercury planet, and Apple Inc. vs fruit
    const wsdFish = await s.turn('Which types of fish contain the lowest levels of mercury?');
    assert.match(wsdFish.reply, /salmon|sardines|mercury|methylmercury|bass|trout|tuna/i);
    assert.doesNotMatch(wsdFish.reply, /Moon|craters/i);

    const wsdApple = await s.turn('Which products apple sell?');
    assert.match(wsdApple.reply, /iPhone|iPad|Mac|Apple Inc\.|Apple products/i);

    // 2. Compound span masking ("World War I" must not leak "Earth, war")
    const wwi = await s.turn('What caused World War I?');
    assert.match(wwi.reply, /World War I/i);
    assert.doesNotMatch(wwi.reply, /on Earth, war/i);

    // 3. Aquatic mammal respiration taxonomy
    const whales = await s.turn('Can whales and dolphins breathe underwater?');
    assert.match(whales.reply, /mammal/i);
    assert.match(whales.reply, /lungs|breathe air/i);

    // 4. QUD Possessive Anaphora ("What was his most notable work?" after Da Vinci)
    await s.turn('Who was Leonardo da Vinci?');
    const dvWork = await s.turn('What was his most notable work?');
    assert.match(dvWork.reply, /Mona Lisa/i);

    // 5. QUD Result-Set Ordinal follow-up ("Name five cities..." -> "What is the first one?")
    const cities = await s.turn('Name five cities in the state of Texas.');
    assert.match(cities.reply, /Austin/i);
    const firstCity = await s.turn('What is the first one?');
    assert.match(firstCity.reply, /Austin/i);

    // 6. QUD Conversational Sense Repair ("Tell me about Mercury." -> "No, I meant the chemical element.")
    const mercPlanet = await s.turn('Tell me about Mercury.');
    assert.match(mercPlanet.reply, /Sun|Solar System|orbit/i);
    const mercRepair = await s.turn('No, I meant the chemical element.');
    assert.match(mercRepair.reply, /Mercury \(element\)|Hg|chemical element/i);
  } finally {
    await synth.close();
  }
});

test('Natural CLI dialogue handles greetings, user identity with Unicode (Sînică), second-person social/critique & word-number math', async () => {
  const spell = await createSpellBridge({ strategy: 'hybrid' });
  const synth = await createSynthesizer({ strategy: 'guided-synthesis', storage: 'memory', seed: 101 });
  try {
    const s = synth.createSession();
    const ask = async (raw) => {
      const sp = await spell.check(raw);
      return s.turn(sp.cleanText);
    };

    const g1 = await ask('Hello!');
    assert.doesNotMatch(g1.reply, /Mona Lisa|Opera/i);

    const g2 = await ask('Hello!');
    assert.doesNotMatch(g2.reply, /Mona Lisa|Opera/i);
    assert.notEqual(g1.reply, g2.reply);

    const rand = await ask('Hmm, you just say random things?');
    assert.match(rand.reply, /Fair point|unprompted/i);

    const whoBot = await ask('WHo are you?');
    assert.match(whoBot.reply, /Olivaw/i); // identity lives in knowledge (patterns.sop), name in preferences/identity.sop

    const god1 = await ask('WHat is God?');
    assert.match(god1.reply, /supernatural being|ruler of the universe/i);

    const god2 = await ask('Ok, do you know God?');
    assert.match(god2.reply, /Yes, God is in my knowledge graph/i);

    const likeMe = await ask('Ok, but do you like me?');
    assert.match(likeMe.reply, /appreciate chatting|human feelings/i);

    const whoUnknown = await ask('Who am i ?');
    assert.match(whoUnknown.reply, /haven't told me your name/i);

    const intro = await ask('I am Sînică, nice to meet you!');
    assert.equal(s.session.userName, 'Sînică');
    assert.match(intro.reply, /Nice to meet you, Sînică/i);
    assert.doesNotMatch(intro.reply, /don't have any verified knowledge/i);

    const whoKnown = await ask('Who am i ?');
    assert.match(whoKnown.reply, /You are Sînică/i);

    const summ = await ask('what are we discussing about?');
    assert.doesNotMatch(summ.reply, /don't have verified facts/i);

    const crit1 = await ask("ok, you are kind of stupid, isn't it ?");
    assert.match(crit1.reply, /Fair critique|symbolic SOP Lang engine/i);
    assert.doesNotMatch(crit1.reply, /Don Quixote/i);

    const math1 = await ask('Hoe much is one plus one ?');
    assert.match(math1.reply, /1 \+ 1 equals 2\b/);

    const math2 = await ask('i asked one plus one');
    assert.match(math2.reply, /1 \+ 1 equals 2\b/);

    const math3 = await ask('i asked six plus six');
    assert.match(math3.reply, /6 \+ 6 equals 12\b/);

    const crit2 = await ask('are you stupid?');
    assert.match(crit2.reply, /Fair critique|symbolic SOP Lang engine/i);
  } finally {
    await spell.close();
    await synth.close();
  }
});
