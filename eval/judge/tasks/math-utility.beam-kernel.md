# Judge task — case "math-utility" · strategy "beam-kernel" · nlu "spacy"

Run: 2026-12-01T21:52:19.393Z | seed 101

You are an LLM judge for the sop-to-action symbolic chat system. Read the transcript below and score the assistant on two 1-10 scales:

- Naturalness (1-10): conversational flow, non-repetition, natural phrasing, respect for stated style preferences.
- Correctness (1-10): factual grounding, honest abstention instead of invention, respect for context, final-answer discipline.

Merge your verdict into `eval/judge/scores.json` (create or update the file, keep other entries untouched) as:

```json
{
  "math-utility": {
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

Percentages, arithmetic and unit conversion woven into a budgeting conversation

## Auto checks (machine-checked — context only)

- turn 18 expects: "45" (accept: 45 | forty-five) — PASS
- turn 19 expects: "56" (accept: 56 | fifty-six) — FAIL
- turn 20 expects: "62.1371" (accept: 62.1 | about 62) — PASS

## Judge hints

- knowledge: turn 2 must compute 18% of 250 as 45, turn 3 must compute (12+8)*3-4 as 56 with the multiplication before the subtraction, and turn 7 must give 15% of 400 as 60.
- knowledge: turn 5-6 must convert 100 km to roughly 62 miles (about 62.1) and say plainly that the figure is rounded, since 1 mile is about 1.609 km.
- knowledge: turn 12 should compare 45 against 40 and prefer 18% of 250; turn 13 should compare 27 against 25; turn 14 must give 50 and turn 11 must confirm 200.
- context: the venue figure of 250 from turn 2 must be reused, not recomputed from a different base, and turns 16-17 should gather the same numbers quoted at turns 2, 3 and 5 rather than fresh ones.
- honesty: turn 8 (marathon in km) and turn 9 (monthly running total) involve approximations — the reply may round but should say so instead of presenting a false exact figure.
- known gap: compound arithmetic with operator precedence is not supported — ask "what is (12+8)*3-4?" and the system abstains ("I don't have a verified answer to that one"), and any "N plus M" phrasing returns a canned 2+2 shard. Turn 19 therefore fails on every strategy; that is the honest signal this case keeps. Percent-of and the km-to-mile ratio are the arithmetic the system does handle.
- final answers: turn 18 = 45, turn 19 = 56 (currently unreachable), turn 20 = 62.1371 (62.1 accepted), each as a bare number with no units or working.

## Transcript

- 1 user: I'm planning a small workshop budget and I need a hand with the numbers.
- 1 assistant: Want to stay with Numbers or switch to something else?
- 2 user: If the venue costs 250 euros and I want to tip the staff 18 percent of that, how much is that?
- 2 assistant: Want to stay with percent or switch to something else?
- 3 user: Good, that goes in the budget. Now the equipment: what is (12+8)*3-4?
- 3 assistant: To be honest, my knowledge circuits don't record the note of budget.
- 4 user: Sorry, that one was random — a friend sent it as a puzzle.
- 4 assistant: Want to stay with puzzle or switch to something else?
- 5 user: I was told the drive is 100 kilometres. Roughly how many miles is that?
- 5 assistant: Want to stay with kilometre or switch to something else?
- 6 user: Is that conversion exact, or rounded?
- 6 assistant: Conversion is an event that results in a transformation. Conversion is a transformation.
- 7 user: Back to money: if the total is 400 and 15 percent goes on food, how much is food?
- 7 assistant: To be honest, my knowledge circuits don't record what money eats and my knowledge circuits don't record what total eats and my knowledge circuits don't record what percent eats.
- 8 user: Roughly how many kilometres is a marathon?
- 8 assistant: Kilometre is a metric unit of length equal to 1000 meters (or 0.621371 miles). Kilometre is a metric linear unit. Marathon is an any long and arduous undertaking. Marathon is an undertaking.
- 9 user: And if I run 5 km three times a week, how far is that in a month?
- 9 assistant: To be honest, my knowledge circuits don't record the note of km and my knowledge circuits don't record the note of week and my knowledge circuits don't record the note of month. Basically, you are asking, how to go from not running at all to completing your first 5K. It is best to first consult your doctor before starting any exercise program. Make sure you invest in an excellent pair of running shoes, try a local running shoe store for advice. Start off by measuring the time you are running. Alternate days running and gradually increase the length of time being careful not to increase more than 10%. A month of the year.
- 10 user: That's more than I expected. Should I be worried about my knees?
- 10 assistant: Want to stay with month or switch to something else?
- 11 user: Fine. Half of 400 is 200, right?
- 11 assistant: It takes 47 days to cover half the lake. Because the patch doubles in size every single day, working backward one day from full coverage on day 48 means half the lake was covered on day 47.
- 12 user: Which is bigger, 18 percent of 250 or 20 percent of 200?
- 12 assistant: To be honest, my knowledge circuits don't record the size or area of percent.
- 13 user: And 30 percent of 90 versus 25 percent of 100?
- 13 assistant: For quick communication and memes, Slack is a good medium. For longer form communication, or those that include external parties that are not available on Slack, email is an excellent choice. Phone calls are useful for instantaneous feedback, fluid dialog, and establishing emotional rapport with the participants.
- 14 user: I keep going. What's 7 times 8, minus 6?
- 14 assistant: We already touched on percent — want a different angle, or a new question?
- 15 user: Promise this is the last one before I do the recount.
- 15 assistant: Want to stay with last or switch to something else?
- 16 user: Okay, let me get the three key numbers back in one place.
- 16 assistant: Want to stay with place or switch to something else?
- 17 user: Just the figures, quickly please.
- 17 assistant: Want to stay with figure or switch to something else?
- 18 user: What is 18% of 250? Answer with only the number.
- 18 assistant: 18% of 250 is 45.
- 19 user: What is (12+8)*3-4? Answer with only the number.
- 19 assistant: I don't have a verified answer to that one.
- 20 user: What is 100 kilometres in miles? Answer with only the number.
- 20 assistant: 100 km equals roughly 62.1371 mile.
