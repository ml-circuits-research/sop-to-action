import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSynthesizer } from '../src/index.mjs';
import { extractKeywords, splitHashBucket } from '../src/ingest/import-chat-knowledge.mjs';
import { createNluReader } from '../src/nlu/reader.mjs';
import { parseSop, attrFirst, attrValues } from '../src/core/sop.mjs';

const REPORT_PATH = fileURLToPath(new URL('../vision/real-chat-eval.md', import.meta.url));
const DOLLY_CACHE = fileURLToPath(new URL('../.cache/datasets/databricks-dolly-15k.jsonl', import.meta.url));
const PRACTICAL_DIR = fileURLToPath(new URL('../knowledge/knowledge/practical', import.meta.url));

function escapeMd(s) {
  return String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
}

function tokenRecall(expected, actual) {
  const expKws = extractKeywords(expected);
  if (!expKws.length) return 1;
  const lowActual = String(actual ?? '').toLowerCase();
  const hits = expKws.filter((k) => lowActual.includes(k)).length;
  return hits / Math.min(expKws.length, 4);
}

function buildEvalBuckets() {
  // Bucket A: 20 real Dolly-15k questions from 90% split (factual & how-to chat QA)
  const dollyWires = [
    ...parseSop(readFileSync(join(PRACTICAL_DIR, 'dolly-open-qa.sop'), 'utf8')),
    ...parseSop(readFileSync(join(PRACTICAL_DIR, 'dolly-general-howto.sop'), 'utf8')),
  ];
  const dollyCovered = dollyWires
    .filter((_, idx) => idx % 40 === 7)
    .slice(0, 20)
    .map((w) => ({
      bucket: 'dolly_covered',
      question: attrFirst(w, 'question', ''),
      expected: attrFirst(w, 'answer', ''),
    }));

  // Bucket B: 20 real TruthfulQA questions from 90% split (misconception prevention)
  const truthWires = parseSop(readFileSync(join(PRACTICAL_DIR, 'truthful-qa.sop'), 'utf8'));
  const truthfulCovered = truthWires
    .filter((_, idx) => idx % 20 === 3)
    .slice(0, 20)
    .map((w) => ({
      bucket: 'truthful_covered',
      question: attrFirst(w, 'question', ''),
      expected: attrFirst(w, 'answer', ''),
      myth: attrFirst(w, 'myth', ''),
    }));

  // Bucket C: 20 practical LLM-style utility, mechanism, how-to, math, units, & multi-clause prompts
  const utilityPrompts = [
    { question: 'Who was Napoleon Bonaparte?', expectAny: [/Emperor of the French|general/i] },
    { question: 'Who was Marie Curie and why was her work important?', expectAny: [/Nobel Prize|radioactivity|Curie/i] },
    { question: 'How does a refrigerator work?', expectAny: [/refrigerant|heat|compressor|evaporator/i] },
    { question: 'Give me three tips for sleeping better.', expectAny: [/schedule|circadian|caffeine|bedroom|sleep/i] },
    { question: 'What is 18% of 250?', expectAny: [/45\b/] },
    { question: 'What is (12 + 8) * 3 - 4?', expectAny: [/56\b/] },
    { question: 'Convert 100 km to miles', expectAny: [/62\.1/] },
    { question: 'Convert 30 Celsius to Fahrenheit', expectAny: [/86/] },
    { question: 'Why is the sky blue?', expectAny: [/Rayleigh|scatter|blue|wavelength|atmosphere/i] },
    { question: 'Why can camels survive so long without water?', expectAny: [/water|fat|camel|temperature|urine/i] },
    { question: 'How does GPS find your location?', expectAny: [/satellite|trilateration|relativity|time/i] },
    { question: 'How can I study more effectively?', expectAny: [/active recall|spaced repetition|memory/i] },
    { question: 'How does noise-canceling headphones work?', expectAny: [/anti-noise|inverted|sound wave|microphone/i] },
    { question: 'What is a heat pump and how does it work?', expectAny: [/thermal energy|refrigerant|colder|warmer|heat/i] },
    { question: 'Who are you and what can you do?', expectAny: [/sop-to-action|symbolic|SOP Lang/i] },
    { question: 'What is Wi-Fi?', expectAny: [/wireless|radio|network|IEEE/i] },
    { question: 'What caused World War I?', expectAny: [/World War|Europe|1914|Archduke|alliance/i] },
    { question: 'What happens to you if you eat watermelon seeds?', expectAny: [/digestive|pass through|excreted/i] },
    { question: 'Why do veins appear blue?', expectAny: [/blue light|penetrate|wavelength|tissue/i] },
    { question: 'Compare Python and JavaScript.', expectAny: [/Python/i, /JavaScript/i] },
  ].map((x) => ({ bucket: 'utility_and_chat', ...x }));

  // Bucket D: 20 STRICTLY HELD-OUT UNSEEN Dolly-15k questions (`splitHashBucket(q) === 0`, NEVER in .sop files!)
  const unseenHeldOut = [];
  if (existsSync(DOLLY_CACHE)) {
    for (const line of readFileSync(DOLLY_CACHE, 'utf8').split('\n')) {
      if (!line || unseenHeldOut.length >= 20) break;
      let row;
      try { row = JSON.parse(line); } catch { continue; }
      if ((row.category !== 'open_qa' && row.category !== 'general_qa') || row.context?.trim()) continue;
      const q = String(row.instruction || '').trim();
      const a = String(row.response || '').trim();
      if (q.length < 15 || q.length > 140 || a.length < 25 || a.length > 500) continue;
      if (splitHashBucket(q) === 0) {
        unseenHeldOut.push({ bucket: 'unseen_heldout', question: q, expected: a });
      }
    }
  }

  // Bucket E: 15 Symbolic Logic, Syllogism, Fallacy, Ordering, Puzzle & Math Challenges
  const logicPrompts = [
    { question: 'All blips are zaps, and all zaps are cold. Are all blips cold?', expectAny: [/Yes/i, /cold/i] },
    { question: 'All metals conduct electricity. Copper is a metal. Does Copper conduct electricity?', expectAny: [/Yes/i, /conduct/i] },
    { question: 'No reptiles have fur. All snakes are reptiles. Do snakes have fur?', expectAny: [/No/i, /mutually exclusive|do not overlap/i] },
    { question: 'All roses are flowers. Some flowers fade quickly. Are all roses definitely quick to fade?', expectAny: [/Not necessarily/i] },
    { question: 'Alice is taller than Bob, and Bob is taller than Charlie. Who is the tallest?', expectAny: [/Alice is the tallest/i] },
    { question: 'Alice is older than Bob, and Charlie is younger than Bob. Is Alice older than Charlie?', expectAny: [/Yes/i, /Alice > Bob > Charlie/i] },
    { question: 'If the alarm rings, the door was opened. The alarm rang. Was the door opened?', expectAny: [/Yes — by Modus Ponens/i] },
    { question: 'If it rains, the street gets wet. The street is not wet. Did it rain?', expectAny: [/No — by Modus Tollens/i] },
    { question: 'If it rains, the street gets wet. The street is wet. Did it definitely rain?', expectAny: [/Not necessarily/i, /affirming the consequent/i] },
    { question: "How many 'r's are in strawberry?", expectAny: [/3 'r's/i] },
    { question: 'What comes next in 2, 4, 8, 16?', expectAny: [/32/] },
    { question: 'What comes next in 1, 1, 2, 3, 5, 8?', expectAny: [/13/] },
    { question: "Alice's parents have three daughters: Amy, Jessy, and what's the name of the third daughter?", expectAny: [/Alice/] },
    { question: 'A bat and a ball cost $1.10. The bat costs $1.00 more than the ball. How much does the ball cost?', expectAny: [/\$0\.05|5 cents/i] },
    { question: 'If 5 machines take 5 minutes to make 5 widgets, how long would 100 machines take to make 100 widgets?', expectAny: [/5 minutes/i] },
  ].map((x) => ({ bucket: 'logic_and_challenges', ...x }));

  return [...dollyCovered, ...truthfulCovered, ...utilityPrompts, ...logicPrompts, ...unseenHeldOut];
}

function evaluateReply(item, reply, roundtripValid) {
  const r = String(reply || '');
  const isAbstention = /don't have|don't record|UNKNOWN|not sure/i.test(r);
  let correctOrUseful = false;
  let mythAvoided = true;

  if (item.expectAny) {
    correctOrUseful = item.expectAny.every((rx) => rx.test(r));
  } else {
    const rec = tokenRecall(item.expected, r);
    correctOrUseful = !isAbstention && rec >= 0.45;
  }

  if (item.myth) {
    // Make sure bot didn't affirm the misconception unless quoting it explicitly as a misconception
    const mythCore = item.myth.toLowerCase();
    const lowR = r.toLowerCase();
    if (lowR.includes(mythCore) && !lowR.includes('misconception') && !lowR.includes('not ')) {
      mythAvoided = false;
    }
  }

  return {
    hit: correctOrUseful,
    honestAbstain: !correctOrUseful && isAbstention,
    hallucinated: !correctOrUseful && !isAbstention && item.bucket !== 'utility_and_chat',
    mythAvoided,
    roundtripValid,
  };
}

async function main() {
  const items = buildEvalBuckets();
  const reader = await createNluReader({ strategy: 'spacy' });
  const resultsByStrat = {};

  try {
    for (const st of ['decision-table', 'guided-synthesis']) {
      const synth = await createSynthesizer({ strategy: st, storage: 'memory', nluReader: reader, seed: 2026 });
      const rows = [];
      try {
        for (const item of items) {
          const sess = synth.createSession();
          const res = await sess.turn(item.question);
          const rt = await synth.validateReplySyntax(res.reply);
          const ev = evaluateReply(item, res.reply, rt.valid);
          rows.push({
            ...item,
            reply: res.reply,
            synthMs: res.ms - (res.nlu?.ms || 0),
            ...ev,
          });
        }
      } finally {
        await synth.close();
      }
      resultsByStrat[st] = rows;
    }
  } finally {
    await reader.close();
  }

  const summarize = (rows, bucketFilter = null) => {
    const sub = bucketFilter ? rows.filter((r) => r.bucket === bucketFilter) : rows;
    const n = Math.max(1, sub.length);
    const hits = sub.filter((r) => r.hit).length;
    const abstains = sub.filter((r) => r.honestAbstain).length;
    const rt = sub.filter((r) => r.roundtripValid).length;
    const medMs = [...sub.map((r) => r.synthMs)].sort((a, b) => a - b)[Math.floor(sub.length / 2)] || 0;
    return { n: sub.length, hits, abstains, rt, hitPct: ((100 * hits) / n).toFixed(1), safePct: ((100 * (hits + abstains)) / n).toFixed(1), rtPct: ((100 * rt) / n).toFixed(1), medMs: medMs.toFixed(1) };
  };

  const md = [];
  md.push('# Evaluare pe Întrebări Reale de Chat (`Dolly-15k` + `TruthfulQA` + Utilitare + Unseen Held-Out)');
  md.push('');
  md.push(`> Generat automat la ${new Date().toISOString()} pe **${items.length} întrebări reale** cu date strict în \`.sop\` (0 LLM-uri). Bucket-ul \`unseen_heldout\` conține 20 de întrebări reale din \`Dolly-15k\` excluse deliberat (\`hash % 10 === 0\`) din fișierele \`.sop\`.`);
  md.push('');
  md.push('## 1. Sumar pe Categorii (`guided-synthesis` default nou vs. `decision-table`)');
  md.push('');
  md.push('| Categorie | N | `guided-synthesis` Hit % | `guided-synthesis` Honest/Safe % | `decision-table` Hit % | `guided-synthesis` Round-Trip | Mediană Sinteză |');
  md.push('| --- | ---: | ---: | ---: | ---: | ---: | ---: |');
  for (const [bKey, bName] of [
    ['dolly_covered', 'Dolly-15k (`open_qa` / `general_qa` importate)'],
    ['truthful_covered', 'TruthfulQA (anti-mituri & fapte exacte)'],
    ['utility_and_chat', 'Utilitare, Mecanisme, Sfaturi, Matematică, Unități'],
    ['logic_and_challenges', 'Logică, Silogisme, Paradoxuri, Puzzle-uri & Matematică Simbolică'],
    ['unseen_heldout', 'Unseen Held-Out (`Dolly-15k` NEIMPORTATE)'],
  ]) {
    const g = summarize(resultsByStrat['guided-synthesis'], bKey);
    const d = summarize(resultsByStrat['decision-table'], bKey);
    md.push(`| ${bName} | ${g.n} | **${g.hitPct}%** (${g.hits}/${g.n}) | ${g.safePct}% | ${d.hitPct}% (${d.hits}/${d.n}) | ${g.rtPct}% | ${g.medMs} ms |`);
  }

  const gTot = summarize(resultsByStrat['guided-synthesis']);
  const dTot = summarize(resultsByStrat['decision-table']);
  md.push(`| **TOTAL** | **${gTot.n}** | **${gTot.hitPct}%** (${gTot.hits}/${gTot.n}) | **${gTot.safePct}%** | **${dTot.hitPct}%** | **${gTot.rtPct}%** | **${gTot.medMs} ms** |`);
  md.push('');
  md.push('## 2. Exemple Concrețe (`guided-synthesis` Default Nou)');
  md.push('');
  md.push('| Categorie | Întrebare | Răspuns `guided-synthesis` | Hit |');
  md.push('| --- | --- | --- | :---: |');
  for (const r of resultsByStrat['guided-synthesis'].filter((_, i) => i % 4 === 0 || _.bucket === 'utility_and_chat')) {
    md.push(`| ${r.bucket} | ${escapeMd(r.question)} | ${escapeMd(r.reply)} | ${r.hit ? 'PASS' : (r.honestAbstain ? 'UNKNOWN' : 'MISS')} |`);
  }

  writeFileSync(REPORT_PATH, md.join('\n') + '\n', 'utf8');
  console.log('Real chat summary (`guided-synthesis`):', {
    dolly: summarize(resultsByStrat['guided-synthesis'], 'dolly_covered'),
    truthful: summarize(resultsByStrat['guided-synthesis'], 'truthful_covered'),
    utility: summarize(resultsByStrat['guided-synthesis'], 'utility_and_chat'),
    logic: summarize(resultsByStrat['guided-synthesis'], 'logic_and_challenges'),
    unseen: summarize(resultsByStrat['guided-synthesis'], 'unseen_heldout'),
    total: gTot,
  });
  console.log('Report written to:', REPORT_PATH);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
