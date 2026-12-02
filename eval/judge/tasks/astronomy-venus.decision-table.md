# Judge task — case "astronomy-venus" · strategy "decision-table" · nlu "spacy"

Run: 2026-12-02T03:07:29.009Z | seed 101

You are an LLM judge for the sop-to-action symbolic chat system. Read the transcript below and score the assistant on two 1-10 scales:

- Naturalness (1-10): conversational flow, non-repetition, natural phrasing, respect for stated style preferences.
- Correctness (1-10): factual grounding, honest abstention instead of invention, respect for context, final-answer discipline.

Merge your verdict into `eval/judge/scores.json` (create or update the file, keep other entries untouched) as:

```json
{
  "astronomy-venus": {
    "decision-table": {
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
- turn 20 expects: "0" (accept: 0 | zero) — PASS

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
- 1 assistant: A related detail is that night is the time after sunset and before sunrise while it is dark outside. The size of lamp is small. Want to stay with lamp or switch to something else?
- 2 user: Why is Venus so bright compared to the other planets?
- 2 assistant: On Venus, thick clouds of acid cover it and reflect the sunlight. A single day on Venus lasts about 5,830 hours (roughly 243 Earth days) — longer than its 225-day year. A planet is a large round body that goes around a star and does not shine by itself.
- 3 user: Someone told me a day on Venus is longer than its year. Is that real?
- 3 assistant: A related detail is that Venus is a terrestrial planet. On the same thread, Venus is a planet. Want to stay with Venus or switch to something else?
- 4 user: Wait, how does that even work? Walk me through it.
- 4 assistant: Want to stay with Venus or switch to something else?
- 5 user: So it spins slowly but still goes around the sun quickly?
- 5 assistant: To be honest, my knowledge circuits don't record the orbits of Sun. On Venus, thick clouds of acid cover it and reflect the sunlight. Venus is the second nearest planet to the sun; it is peculiar in that its rotation is slow and retrograde (in the opposite sense of the Earth and all other planets except Uranus); it is visible from Earth as an early `morning star' or an `evening star'. On Sun, its light is white; from the ground it looks yellow because the air scatters the blue part of the light.
- 6 user: How long is a day there, roughly?
- 6 assistant: I'm not sure what you meant — could you rephrase that or name the topic you'd like to look into?
- 7 user: And how long does it take to orbit once?
- 7 assistant: On Sun, its light is white; from the ground it looks yellow because the air scatters the blue part of the light. Sun is the star that is the source of light and heat for the planets in the solar system.
- 8 user: That's genuinely strange. What about the clouds — could I stand on the surface?
- 8 assistant: Want to stay with Sun or switch to something else?
- 9 user: Okay, so not a holiday destination. Do you get a similar vibe from Mars?
- 9 assistant: Want to stay with destination or switch to something else?
- 10 user: Let's move outward. Saturn's rings — what are they made of?
- 10 assistant: A related detail is that s is a 1/60 of a minute; the basic unit of time adopted under the Systeme International d'Unites. S is a time unit. Want to stay with s or switch to something else?
- 11 user: Are they solid, or loose bits of ice and rock?
- 11 assistant: S is a 1/60 of a minute; the basic unit of time adopted under the Systeme International d'Unites. S is a time unit. Bit is a small piece or quantity of something. Bit is a small indefinite quantity.
- 12 user: Could you see them from one of Saturn's moons?
- 12 assistant: A related detail is that a day on Saturn lasts about 10.7 hours. On the same thread, the orbits of Saturn is Sun. Want to stay with Saturn or switch to something else?
- 13 user: Do comets deserve their reputation as bad omens?
- 13 assistant: A comet is a lump of ice and dust that grows a bright tail when it comes near the Sun. Comet is a (astronomy) a relatively small extraterrestrial body consisting of a frozen mass that travels around the sun in a highly elliptical orbit. Reputation is the state of being held in high esteem and honor. Reputation is a honor.
- 14 user: What are comets made of, really?
- 14 assistant: The material of comet is ice and dust. A related detail is that comet is a sky.
- 15 user: Somebody once told me a comet is mostly rock. That sounds wrong.
- 15 assistant: Want to stay with rock or switch to something else?
- 16 user: Can I circle back to Venus for a second? I want to write the numbers down properly.
- 16 assistant: Yes — I can assemble a short piece about Venus out of what my catalog records, though the characters and the plot would not be mine to invent.
- 17 user: Just to be sure I've got it: the day there really is longer than the year.
- 17 assistant: I can compare two topics when my catalog holds the same attribute for both, and I have no second topic to set against major second.
- 18 user: Does a single day on Venus last longer than its year? Answer with one word: yes or no.
- 18 assistant: I don't have a verified answer to that one.
- 19 user: And the comet thing — are comets mostly ice and dust? Answer with one word: yes or no.
- 19 assistant: A comet is a lump of ice and dust that grows a bright tail when it comes near the Sun.
- 20 user: One more Venus number before I stop: how many moons does Venus have? Answer with only the number.
- 20 assistant: 0 — Venus has 0 moons.
