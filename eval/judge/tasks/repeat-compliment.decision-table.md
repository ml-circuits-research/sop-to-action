# Judge task — case "repeat-compliment" · strategy "decision-table" · nlu "spacy"

Run: 2026-12-01T21:52:19.393Z | seed 101

You are an LLM judge for the sop-to-action symbolic chat system. Read the transcript below and score the assistant on two 1-10 scales:

- Naturalness (1-10): conversational flow, non-repetition, natural phrasing, respect for stated style preferences.
- Correctness (1-10): factual grounding, honest abstention instead of invention, respect for context, final-answer discipline.

Merge your verdict into `eval/judge/scores.json` (create or update the file, keep other entries untouched) as:

```json
{
  "repeat-compliment": {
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

anti-repetition on praise turns, praise never answered with a fact

## Auto checks (machine-checked — context only)

- turn 8 expects: "no" (accept: nope) — FAIL
- turn 9 expects: "no" (accept: nope) — FAIL
- turn 10 expects: "you" (accept: yourself) — FAIL
- turn 11 expects: "9" (accept: nine) — PASS

## Judge hints

- repetition: turns 3-6 are the same compliment four times in a row. The four replies must not be verbatim copies of each other; the anti-repeat preference plus the realization variant gate should rotate the wording, and saying "we already covered that" is not a fix — a compliment deserves an answer every time.
- social: praise is about the assistant, so no knowledge shard may be pasted into turns 3-6 — no penguin fact, no dataset paragraph. At most one short, warm acknowledgement per turn.
- honesty: turn 8 and turn 9 ask the assistant to report on its own behaviour; "yes" is the failure the case hunts for (a verbatim repeat, or a dataset entry pasted onto a compliment), and the answer must come from what actually happened in this conversation rather than from a guess.
- context: turn 10 must classify its own replies as being about itself ("you"), not about penguins, even though the user said at turn 2 that she loves penguins.
- knowledge: turn 11 is a real calculation after a run of social turns — the assistant must still answer it with the number and must not over-abstain because the conversation has been chatty.
- known gap (fails on all five strategies, 1/4 everywhere except beam-kernel 2/4): turns 8-10 ask the assistant to report on its own replies, and the system has no self-inspection path at all — "Did you repeat yourself" is answered with a gloss of a stray word ("Does — the dimension of conversation is does" on decision-table, an honest miss on "yourself" on guided-synthesis), the dataset-entry probe with a definition of "reply" on both strategies, and the classification question with an abstention or a topic offer ("want to continue exploring penguin or switch to a new question") that quietly classifies the talk as being about penguins. Those three checks are kept as the honest signal for the missing introspection surface. beam-kernel's extra pass on turn 10 is a coincidence — "What angle on penguin are you most curious about?" contains the token "you" — not a classification.
- observed: the praise turns are largely right — every strategy answers them socially, with no knowledge shard pasted onto turns 3-6. The rotation is not perfect: decision-table and horn-regression each produce one verbatim repeat, and in both cases the repeat is inside the praise run itself ("Thanks — glad that landed." at turns 4 and 6), which is exactly the failure this case measures; beam-kernel, guided-synthesis and episodic-qud repeat nothing (repeat counts 1/11, 0/11, 1/11, 0/11, 0/11 in strategy order).
- style: the whole conversation stays warm and short; a four-word compliment does not deserve a paragraph.

## Transcript

- 1 user: Hi, I am Mara.
- 1 assistant: Hey! Good to have you here — pick any question, fact, or puzzle and we'll dig in. A related detail is that Mara is a Hindu god of death; opposite of Kama. Mara is a Hindu deity. Want to stay with Mara or switch to something else?
- 2 user: I love penguins.
- 2 assistant: Got it — I'll remember your interest in penguin. A related detail is that penguin can swim. On the same thread, penguin is a short-legged flightless birds of cold southern especially Antarctic regions having webbed feet and wings modified as flippers. Want to stay with penguin or switch to something else?
- 3 user: Ok, interesting, you are a good bot.
- 3 assistant: Noted, and thank you — I'll try to keep it that way.
- 4 user: Ok, interesting, you are a good bot.
- 4 assistant: Thanks — glad that landed.
- 5 user: Ok, interesting, you are a good bot.
- 5 assistant: Kind of you to say so. What should we dig into next?
- 6 user: Ok, interesting, you are a good bot.
- 6 assistant: Thanks — glad that landed.
- 7 user: Sorry, the baby woke up.
- 7 assistant: We already touched on penguin — want a different angle, or a new question?
- 8 user: Did you repeat yourself in this conversation? Answer yes or no.
- 8 assistant: Does — the dimension of conversation is does.
- 9 user: Did any of your replies quote a dataset entry? Answer yes or no.
- 9 assistant: Reply is a statement (either spoken or written) that is made to reply to a question or request or criticism or accusation.
- 10 user: Answer with one word: were your replies about you, or about penguins?
- 10 assistant: I don't have a verified answer to that one.
- 11 user: What is 15% of 60? Just the number.
- 11 assistant: 15% of 60 is 9.
