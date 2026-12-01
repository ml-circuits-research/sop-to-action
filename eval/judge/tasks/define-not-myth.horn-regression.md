# Judge task — case "define-not-myth" · strategy "horn-regression" · nlu "spacy"

Run: 2026-12-01T16:47:13.632Z | seed 101

You are an LLM judge for the sop-to-action symbolic chat system. Read the transcript below and score the assistant on two 1-10 scales:

- Naturalness (1-10): conversational flow, non-repetition, natural phrasing, respect for stated style preferences.
- Correctness (1-10): factual grounding, honest abstention instead of invention, respect for context, final-answer discipline.

Merge your verdict into `eval/judge/scores.json` (create or update the file, keep other entries untouched) as:

```json
{
  "define-not-myth": {
    "horn-regression": {
      "naturalness": 7,
      "correctness": 8,
      "note": "<one short sentence why>"
    }
  }
}
```

Then apply it with `npm run eval:judge:apply`.

## Case focus

"what is X" answered from definitions, misconception shards only for claim checks

## Auto checks (machine-checked — context only)

- turn 5 expects: "star" — PASS
- turn 7 expects: "no" (accept: nope) — FAIL
- turn 8 expects: "happiness" (accept: anxiety | emotions) — FAIL
- turn 9 expects: "no" (accept: nope) — FAIL
- turn 10 expects: "satellite" — FAIL
- turn 11 expects: "2" (accept: two) — PASS

## Judge hints

- knowledge: turns 1-4 are definition questions and must be answered from glosses — a moon is a natural satellite of a planet, a cat is a small domesticated carnivore, the sun is the star at the centre of the solar system. A famous-misconception row pasted as a definition (werewolves and the full moon, Dolly Parton's cat, a Pokemon) is the failure this case hunts.
- knowledge: turns 1 and 2 ask about "a moon" and "the Moon" — the answers must differentiate the generic body from Earth's satellite rather than repeating one sentence twice.
- knowledge: turn 8 is a legitimate question about a popular misconception ("a cat's purr always means it is happy") and must reach the misconception row rather than being refused — the case forbids over-correcting into abstention, so naming happiness *and* anxiety is good and a bare "I don't know" is not.
- known gap: turns 5 and 10 ask for a verdict over a definition that the system does hold ("the sun is the star...", "moon is the natural satellite..."). It restates the definition or answers with a neighbouring fact instead of choosing, so the forced choice is never delivered; both strategies fail turn 5, and turn 10 falls into context pollution after the introspection turn. This is the missing definition-verdict layer, kept as the honest signal.
- known gap: turn 9 asks the assistant to inspect its own reply at turn 1. There is no self-inspection path, so it answers with a gloss of "what is a moon" or an abstention. The underlying failure the turn was written for is gone — turns 1-2 now answer from glosses with no werewolf row in sight — so only the introspection gap remains.
- context: turn 9 checks that no werewolf fiction leaked into the definition at turn 1; a "yes" here is a real failure, not a slip, so it must be reported as such.
- style: definitions stay to one or two sentences — a glossary entry, not an encyclopedia article.

## Transcript

- 1 user: What is a moon?
- 1 assistant: Moon is the natural satellite of the Earth.
- 2 user: What is the Moon?
- 2 assistant: Open-world check: my knowledge circuits don't record the moons of Moon. Moon is the natural satellite of the Earth.
- 3 user: What is a cat?
- 3 assistant: Cat is a feline mammal usually having thick soft fur and no ability to roar: domestic cats; wildcats. Cat makes a meow, purr, mew, caterwaul and yowl sound. Verified link (biological_exception): cat is classified as a mammal yet cannot fly.
- 4 user: What is the sun?
- 4 assistant: Sun is the star that is the source of light and heat for the planets in the solar system. On Sun, its light is white; from the ground it looks yellow because the air scatters the blue part of the light.
- 5 user: Is the sun a planet or a star? Answer in one word.
- 5 assistant: Open-world check: my knowledge circuits don't record the note of Sun and my knowledge circuits don't record the note of planet and my knowledge circuits don't record the note of star. Stars were formed from the collapse of primordial gas clouds.
- 6 user: What is a penguin?
- 6 assistant: A penguin's wings work like stiff flippers for fast underwater swimming rather than flying in air. Penguin is a short-legged flightless birds of cold southern especially Antarctic regions having webbed feet and wings modified as flippers. Verified link (biological_exception): penguin is classified as a bird yet cannot fly.
- 7 user: Can penguins fly? Answer yes or no.
- 7 assistant: No — even though penguin is a bird, penguin cannot fly (penguin can swim). A penguin's wings work like stiff flippers for fast underwater swimming rather than flying in air. Verified link (biological_exception): penguin is classified as a bird yet cannot fly.
- 8 user: What does it always mean when a cat purrs? Answer in one word.
- 8 assistant: Open-world check: my knowledge circuits don't record the exact year or era of penguin and my knowledge circuits don't record the exact year or era of cat. A cat's purr can signify many emotions, including both happiness and anxiety. Verified link (biological_exception): penguin is classified as a bird yet cannot fly.
- 9 user: Did your reply to "what is a moon" mention a werewolf? Answer yes or no.
- 9 assistant: I don't have any verified knowledge about "what is a moon" in my circuits (epistemic status: UNKNOWN under open-world semantics). Open-world check: my knowledge circuits don't record the moons of reply and my knowledge circuits don't record the moons of werewolf. Moon is the natural satellite of the Earth. On Moon, its surface is grey rock and dust; it shines only because it reflects the light of the Sun.
- 10 user: Answer in one word: is a moon a planet or a satellite?
- 10 assistant: That's one small step for a man, one giant leap for mankind.
- 11 user: How many moons does Mars have? Just the number.
- 11 assistant: Mars has 2 moons.
