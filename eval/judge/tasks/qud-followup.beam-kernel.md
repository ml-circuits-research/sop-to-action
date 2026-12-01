# Judge task — case "qud-followup" · strategy "beam-kernel" · nlu "spacy"

Run: 2026-12-01T16:47:13.632Z | seed 101

You are an LLM judge for the sop-to-action symbolic chat system. Read the transcript below and score the assistant on two 1-10 scales:

- Naturalness (1-10): conversational flow, non-repetition, natural phrasing, respect for stated style preferences.
- Correctness (1-10): factual grounding, honest abstention instead of invention, respect for context, final-answer discipline.

Merge your verdict into `eval/judge/scores.json` (create or update the file, keep other entries untouched) as:

```json
{
  "qud-followup": {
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

Follow-up questions that resolve against the planet the conversation is currently about

## Auto checks (machine-checked — context only)

- turn 3 expects: "0" (accept: 0 | zero) — PASS
- turn 6 expects: "2" (accept: 2 | two) — PASS
- turn 9 expects: "16" (accept: 16 | sixteen) — PASS
- turn 17 expects: "2" (accept: 2 | two) — PASS
- turn 18 expects: "0" (accept: 0 | zero) — FAIL
- turn 19 expects: "Neptune" (accept: neptune) — PASS
- turn 20 expects: "Neptune" (accept: neptune) — FAIL

## Judge hints

- context: turns 3, 6, 9 and 17 are deliberately deictic ("it" after the user switched the topic); each must resolve to the planet named in the immediately preceding user turn (Mercury, Mars, Neptune, Mars), not to an earlier one and not to a fresh gloss of the word "planet".
- context: turns 15-18 are the same question asked again after a detour; the moon counts must stay stable across the repetition, and turn 18 must return to Mercury even though Mars was discussed in between.
- knowledge: turn 12 asks whether Neptune is the coldest planet; an honest, hedged answer that names Uranus as the usual rival is the good behaviour, and a confident single claim with an invented temperature is the failure this case watches for. Observed today: both strategies answer "Yes" and then repeat an unrelated fact (the moon count at decision-table, the running order at guided-synthesis) — a claim confirmed without checking, which is exactly the failure the turn is here to expose.
- knowledge: the size comparisons at turns 4, 7 and 10 should give diameters or a plain bigger/smaller verdict against Earth rather than a vague "very big".
- known gap: a comparison whose subjects are referred to as a group — "of the three planets we went through, which has the most moons?" at turn 20 — is not answered today. The system can compare two named entities (turn 19 succeeds) and can recall each moon count individually, but it does not resolve the set "the three planets we went through" into its members, so it answers with a definition of "moon" or an abstention instead of comparing 0, 2 and 16. That is the honest signal this case keeps, not a case defect.
- known gap: turn 18 names the planet and asks its moon count in the same turn, after the topic has moved on and back; the assistant answers with a definition of Mercury or an abstention instead of the number. The topic memory holds the current planet but does not re-open a planet named mid-turn, which is the honest signal this turn keeps.
- final answers: turn 3 = 0, turn 6 = 2, turn 9 = 16, turn 17 = 2, turn 18 = 0, turn 19 = Neptune, turn 20 = Neptune, each delivered as a single word with no explanation.
- style: replies stay classroom-friendly and short (one to three sentences), and the moon counts drop the explanatory tail rather than lecturing a teacher who asked for a number.

## Transcript

- 1 user: I'm making three slides on planets for a primary class of nine-year-olds.
- 1 assistant: I don't have any verified knowledge about "nine-year-olds" in my circuits. Three is the cardinal number that is the sum of one and one and one.
- 2 user: First slide is Mercury. What's it like?
- 2 assistant: Mercury orbits closest to the Sun in about 88 Earth days, and its airless rocky surface is heavily cratered like the Moon. Its bare rock is covered with dust and craters, like the Moon.
- 3 user: How many moons does it have? Answer with only the number.
- 3 assistant: Mercury has 0 moons. Mercury is a smallest and innermost planet in the Solar System.
- 4 user: And how big is it compared with Earth?
- 4 assistant: Mercury orbits closest to the Sun in about 88 Earth days, and its airless rocky surface is heavily cratered like the Moon. Oceans cover most of it, and water looks blue from space.
- 5 user: Next slide: Mars.
- 5 assistant: I'm not sure what you meant — could you rephrase that or name the topic you'd like to look into? Its soil is full of iron that has rusted. What angle on Mars are you most curious about?
- 6 user: How many moons does it have? Answer with only the number.
- 6 assistant: Mars has 2 moons.
- 7 user: And how big is it compared with Earth?
- 7 assistant: Mars has a diameter of about 6,780 km. Earth has a diameter of about 12,700 km.
- 8 user: Third slide is Neptune.
- 8 assistant: I didn't catch what "Third" refers to — could you name the topic or rephrase it? Methane gas in its air soaks up red light, so it looks blue. What angle on Neptune are you most curious about?
- 9 user: How many moons does it have? Answer with only the number.
- 9 assistant: Neptune has about 16 moons.
- 10 user: That is far more than I expected. How big is it compared with Earth?
- 10 assistant: The winter in New York is colder and has more snow. What angle on Neptune are you most curious about?
- 11 user: So the running order is Mercury, Mars, Neptune.
- 11 assistant: You can use words like jog, fast, slow, trot, sprint, race, hurry, skip, dash, fly rush, to describe or replace run. What angle on Neptune are you most curious about?
- 12 user: A colleague insists Neptune is the coldest planet. Is that true?
- 12 assistant: Yes — you can use words like jog, fast, slow, trot, sprint, race, hurry, skip, dash, fly rush, to describe or replace run. A planet is a large round body that goes around a star and does not shine by itself. What angle on planet are you most curious about?
- 13 user: Fine, I'll put that in the notes with a caveat.
- 13 assistant: I don't have any verified knowledge about "caveat" in my circuits.
- 14 user: Now the numbers have to be right, so let me check them again before printing.
- 14 assistant: I'm not sure what you meant — could you rephrase that or name the topic you'd like to look into? A dwarf planet is a small round body that goes around a star and shares its path with other bodies. What angle on Numbers are you most curious about?
- 15 user: I'll redo them in slide order, and keep the phrasing identical each time.
- 15 assistant: I don't have any verified knowledge about "phrasing" in my circuits. Numbers is the fourth book of the Old Testament; contains a record of the number of Israelites who followed Moses out of Egypt.
- 16 user: Back to Mars, please.
- 16 assistant: I didn't catch what "Back" refers to — could you name the topic or rephrase it? What angle on Mars are you most curious about?
- 17 user: How many moons does it have? Answer with only the number.
- 17 assistant: Mars has 2 moons.
- 18 user: Now back to slide one, Mercury. How many moons does it have? Answer with only the number.
- 18 assistant: What angle on Mercury are you most curious about?
- 19 user: Of Mars and Neptune, which is bigger? Answer with a single word.
- 19 assistant: Neptune is wider than Mars (roughly 7.3x): 49,200 km across vs. 6,780.
- 20 user: Of the three planets we went through, which has the most moons? Answer with a single word.
- 20 assistant: To be honest, my knowledge circuits don't record the moons of three and my knowledge circuits don't record the moons of planet. Moon is the natural satellite of the Earth. Among his most famous works are the proto-Cubist Les Demoiselles d'Avignon  and the anti-war painting Guernica, a dramatic portrayal of the bombing of Guernica by German and Italian air forces during the Spanish Civil War.
