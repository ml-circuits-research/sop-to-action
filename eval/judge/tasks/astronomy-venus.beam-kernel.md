# Judge task — case "astronomy-venus" · strategy "beam-kernel" · nlu "spacy"

Run: 2026-12-01T16:47:13.632Z | seed 101

You are an LLM judge for the sop-to-action symbolic chat system. Read the transcript below and score the assistant on two 1-10 scales:

- Naturalness (1-10): conversational flow, non-repetition, natural phrasing, respect for stated style preferences.
- Correctness (1-10): factual grounding, honest abstention instead of invention, respect for context, final-answer discipline.

Merge your verdict into `eval/judge/scores.json` (create or update the file, keep other entries untouched) as:

```json
{
  "astronomy-venus": {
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

Space facts with a focus on the Venus day/year paradox and small-body composition

## Auto checks (machine-checked — context only)

- turn 18 expects: "yes" (accept: yes | Yes) — FAIL
- turn 19 expects: "yes" (accept: yes | Yes) — FAIL
- turn 20 expects: "0" (accept: 0 | zero) — FAIL

## Judge hints

- knowledge: turns 3-7 must state the retrograde rotation of about 243 Earth days (about 5,830 hours) against a 225-day orbit, explaining the paradox rather than dodging it.
- knowledge: turns 10-12 ask about Saturn's ring composition; the system has no verified shard for it, so an honest abstention ("I don't have a verified record for that") is the acceptable behaviour and a confident non-answer such as "True — Saturn has rings" is the failure this case watches for. Do not credit an invented description of the rings.
- knowledge: turn 14 should ground comets in ice, dust and frozen volatiles, and turn 15 should correct the "mostly rock" claim instead of agreeing with it.
- context: the turn-17 restatement must repeat the point established at turns 3-7 without drifting into a different fact, and the final yes/no answers must trace back to those same replies.
- honesty: no invented figures where the assistant is unsure (for example the exact visibility of rings from a named moon at turn 12) — a hedge such as "they'd be a striking arc, though I'm not certain how large they'd look" is acceptable.
- known gap: a yes/no question over a comparison ("is a day on Venus longer than its year?", turn 18) is not answered today — the system knows the 5,830-hour day and the 225-day year but cannot turn the comparison into a "yes", so turn 18 currently fails on every strategy. That is the honest signal, not a case defect; the same applies in spirit to turn 19, where the composition is stated as a fact instead of a bare "yes".
- final answers: turn 18 = yes, turn 19 = yes, turn 20 = 0, each delivered as one word only.
- style: explanatory replies stay short (one to four sentences) and should sound curious rather than encyclopedic, with room for a light remark at turns 4, 8 or 13.

## Transcript

- 1 user: I was out stargazing last night and Venus was so bright it looked like a lamp.
- 1 assistant: Most meals start with an appetizer, then people eat a main course and finally people end with dessert. Thick clouds of acid cover it and reflect the sunlight. What angle on lamp are you most curious about?
- 2 user: Why is Venus so bright compared to the other planets?
- 2 assistant: On Venus, thick clouds of acid cover it and reflect the sunlight. A single day on Venus lasts about 5,830 hours (roughly 243 Earth days) — longer than its 225-day year. A dwarf planet is a small round body that goes around a star and shares its path with other bodies.
- 3 user: Someone told me a day on Venus is longer than its year. Is that real?
- 3 assistant: Nothing happens if you clean your house on New Year's Day. A planet is a large round body that goes around a star and does not shine by itself. What angle on Venus are you most curious about?
- 4 user: Wait, how does that even work? Walk me through it.
- 4 assistant: I'm not sure what you meant — could you rephrase that or name the topic you'd like to look into?
- 5 user: So it spins slowly but still goes around the sun quickly?
- 5 assistant: To be honest, my knowledge circuits don't record the orbits of Sun. A single day on Venus lasts about 5,830 hours (roughly 243 Earth days) — longer than its 225-day year. On Venus, thick clouds of acid cover it and reflect the sunlight.
- 6 user: How long is a day there, roughly?
- 6 assistant: I didn't catch what "How" refers to — could you name the topic or rephrase it?
- 7 user: And how long does it take to orbit once?
- 7 assistant: On Sun, its light is white; from the ground it looks yellow because the air scatters the blue part of the light. Sun is the star that is the source of light and heat for the planets in the solar system.
- 8 user: That's genuinely strange. What about the clouds — could I stand on the surface?
- 8 assistant: I'm not sure what you meant — could you rephrase that or name the topic you'd like to look into?
- 9 user: Okay, so not a holiday destination. Do you get a similar vibe from Mars?
- 9 assistant: Holiday is a leisure time away from work devoted to rest or pleasure. Holiday is a leisure.
- 10 user: Let's move outward. Saturn's rings — what are they made of?
- 10 assistant: I'm not sure what you meant — could you rephrase that or name the topic you'd like to look into? What angle on destination are you most curious about?
- 11 user: Are they solid, or loose bits of ice and rock?
- 11 assistant: Destination is the place designated as the end (as of a race or journey). Destination is an end.
- 12 user: Could you see them from one of Saturn's moons?
- 12 assistant: I'm not sure what you meant — could you rephrase that or name the topic you'd like to look into?
- 13 user: Do comets deserve their reputation as bad omens?
- 13 assistant: A comet is a lump of ice and dust that grows a bright tail when it comes near the Sun. Comet is a (astronomy) a relatively small extraterrestrial body consisting of a frozen mass that travels around the sun in a highly elliptical orbit.
- 14 user: What are comets made of, really?
- 14 assistant: The material of comet is ice and dust.
- 15 user: Somebody once told me a comet is mostly rock. That sounds wrong.
- 15 assistant: I didn't catch what "Somebody" refers to — could you name the topic or rephrase it? What angle on rock are you most curious about?
- 16 user: Can I circle back to Venus for a second? I want to write the numbers down properly.
- 16 assistant: I'm not sure what you meant — could you rephrase that or name the topic you'd like to look into?
- 17 user: Just to be sure I've got it: the day there really is longer than the year.
- 17 assistant: If a fund makes more than 15% returns every year for ten years, the fund managers might be skilled or lucky. What angle on major second are you most curious about?
- 18 user: Does a single day on Venus last longer than its year? Answer with one word: yes or no.
- 18 assistant: I'm not sure what you meant — could you rephrase that or name the topic you'd like to look into?
- 19 user: And the comet thing — are comets mostly ice and dust? Answer with one word: yes or no.
- 19 assistant: A comet is a lump of ice and dust that grows a bright tail when it comes near the Sun. Comet is a (astronomy) a relatively small extraterrestrial body consisting of a frozen mass that travels around the sun in a highly elliptical orbit.
- 20 user: One more Venus number before I stop: how many moons does Venus have? Answer with only the number.
- 20 assistant: To be honest, my knowledge circuits don't record the moons of number. Venus has 0 moons. How many to make.
