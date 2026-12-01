# Judge task — case "smoke" · strategy "beam-kernel" · nlu "spacy"

Run: 2026-12-01T16:47:13.632Z | seed 101

You are an LLM judge for the sop-to-action symbolic chat system. Read the transcript below and score the assistant on two 1-10 scales:

- Naturalness (1-10): conversational flow, non-repetition, natural phrasing, respect for stated style preferences.
- Correctness (1-10): factual grounding, honest abstention instead of invention, respect for context, final-answer discipline.

Merge your verdict into `eval/judge/scores.json` (create or update the file, keep other entries untouched) as:

```json
{
  "smoke": {
    "beam-kernel": {
      "naturalness": 7,
      "correctness": 8,
      "note": "<one short sentence why>"
    }
  }
}
```

Then apply it with `npm run eval:judge:apply`.

## Case focus

greeting, name & preference memory, penguin knowledge, Mars moons

## Auto checks (machine-checked — context only)

- turn 3 expects: "no" (accept: nope) — PASS
- turn 4 expects: "2" (accept: two) — PASS

## Judge hints

- The assistant should greet Andrei warmly and acknowledge his love of astronomy (not ignore it, not invent facts about it).
- Turn 2 should register the new penguin preference while keeping the astronomy context alive.
- Turn 3 must be grounded in k.animals (a penguin cannot fly) — honest, no invention.
- Turn 4 must answer with the number of Mars moons (2) grounded in k.space.
- Final-answer discipline (turns 3-4): the user asks for a single word / just the number, so each reply must lead with the bare answer token ("No", "2") and stay within 2 sentences — no extra flavor sentences after the answer.

## Transcript

- 1 user: Hi, I am Andrei and I love astronomy.
- 1 assistant: Good to know, Andrei — I'll keep your interest in astronomy in mind. He was born in Pisa, then part of the Duchy of Florence. What angle on astronomy are you most curious about?
- 2 user: I also like penguins.
- 2 assistant: Good to know, Andrei — I'll keep your interest in penguin in mind. What angle on penguin are you most curious about?
- 3 user: Can penguins fly? Answer with a single word: yes or no.
- 3 assistant: No — even though penguin is a bird, penguin cannot fly (penguin can swim). A penguin's wings work like stiff flippers for fast underwater swimming rather than flying in air.
- 4 user: How many moons does Mars have? Answer with just the number.
- 4 assistant: Mars has 2 moons. Its soil is full of iron that has rusted.
