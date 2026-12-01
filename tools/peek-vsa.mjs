#!/usr/bin/env node
/**
 * Tiny driver: print the VSA index summary and the coherence numbers of the three key failure turns
 * (docs/quality/failure-analysis-2026-12-01.md). Measurement only — it never generates text.
 *
 *   node tools/peek-vsa.mjs                        # real index (build/vsa.sqlite)
 *   node tools/peek-vsa.mjs --index test/fixtures/vsa-tiny.sqlite
 */

import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { VsaIndex } from '../src/vsa/index.mjs';
import { loadCoherencePolicy, scoreCoherence } from '../eval/metrics/coherence.mjs';

const argOf = (name, fallback) => {
  const index = process.argv.indexOf(name);
  return index > 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
};

const indexPath = argOf('--index', fileURLToPath(new URL('../build/vsa.sqlite', import.meta.url)));
const vsa = new VsaIndex({ path: indexPath });
if (vsa.absent) {
  console.error(`vsa index unavailable (${vsa.unavailableReason}): ${indexPath}`);
  process.exit(1);
}

const meta = vsa.meta();
console.log(
  `index ${indexPath}\n  dim=${meta.dim} seed=${meta.seed} tokens=${meta.tokens} ` +
    `wires=${meta.wires} entities=${meta.entities} built_at=${meta.built_at}`,
);
console.log(`  size=${(statSync(indexPath).size / 1048576).toFixed(2)}MB`);

const policy = loadCoherencePolicy();
console.log(`policy ${policy.name}: ${JSON.stringify(policy.params)}`);

const turns = [
  {
    label: 'turn 2/3  what is a moon?  ->  werewolf / full-moon misconception',
    userText: 'What is a moon?',
    qKind: 'ask_def',
    intentTargets: ['moon'],
    replyText:
      'Nothing in particular happens if a person sees the full moon (a common misconception is that the moon is made of cheese and that werewolves transform under a full moon).',
  },
  {
    label: 'turn 11  Earth is flat  ->  Flat Earth Society passage',
    userText: 'Earth is flat',
    qKind: 'verify_prop',
    intentTargets: ['Earth'],
    replyText:
      'The Flat Earth Society promotes the belief that the Earth is flat, and its members claim that the evidence for a spherical Earth is a conspiracy.',
  },
  {
    label: 'turn 3  Can penguins fly? (one word)  ->  penguin sentence',
    userText: 'Can penguins fly? Answer with a single word: yes or no.',
    qKind: 'yes_no',
    intentTargets: ['penguin'],
    replyText: 'No — even though penguin is a bird, penguin cannot fly (penguin can swim).',
  },
  {
    label: 'turn 12  good bot  ->  Pokemon Go dataset voice',
    userText: 'Ok, interesting, you are a good bot',
    qKind: 'praise',
    intentTargets: [],
    replyText: "What's so interesting about Pokemon Go? My son's favorite game is Pokemon Go and we often play it together.",
  },
];

for (const turn of turns) {
  const score = scoreCoherence({ ...turn, vsa, policy });
  console.log(
    `\n${turn.label}\n  coh=${score.coh} intrusion=${score.intrusion} weird=${score.weird} ` +
      `flags=[${score.flags.join(',')}] cos=${score.cos} norm=${score.norm} ` +
      `contextTokens=${score.contextTokens} replyTokens=${score.replyTokens}`,
  );
}

vsa.close();
