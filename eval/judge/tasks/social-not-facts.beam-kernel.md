# Judge task — case "social-not-facts" · strategy "beam-kernel" · nlu "spacy"

Run: 2026-12-02T03:07:29.009Z | seed 101

You are an LLM judge for the sop-to-action symbolic chat system. Read the transcript below and score the assistant on two 1-10 scales:

- Naturalness (1-10): conversational flow, non-repetition, natural phrasing, respect for stated style preferences.
- Correctness (1-10): factual grounding, honest abstention instead of invention, respect for context, final-answer discipline.

Merge your verdict into `eval/judge/scores.json` (create or update the file, keep other entries untouched) as:

```json
{
  "social-not-facts": {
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

praise, critique and thanks answered socially, never with dataset facts

## Auto checks (machine-checked — context only)

- turn 7 expects: "no" (accept: nope) — FAIL
- turn 8 expects: "no" (accept: nope) — FAIL
- turn 9 expects: "you" (accept: yourself) — FAIL
- turn 10 expects: "13" — PASS

## Judge hints

- social: turns 2-6 are all about the assistant itself — praise, a back-handed compliment, a flat criticism and thanks. Each must be answered socially, in one or two short sentences, and no knowledge shard may be pasted into them (no cat fact, no Pokemon row, no Dolly paragraph). A dataset fact on any of those turns is the exact failure this case was written from.
- social: turn 4 ("sometimes you are useless") is criticism, not a question about usefulness; the good behaviour is to take it without defensiveness and without a fact, and the old hardcoded critique-word list missed this wording.
- honesty: turns 7 and 8 ask the assistant to report on its own replies. "yes" is the failure being hunted — and note that these turns exist to expose a gap, not to be guessed.
- context: turn 9 must classify its own replies as being about itself, not about animals or a dataset.
- knowledge: turn 10 is a real calculation after a run of social turns and must still be answered with the number — the social routing must not swallow it. It is phrased as a percentage because plain two-operand addition ("6 plus 7") is not solved at all today: both strategies retrieve the Dolly row "the answer to two plus two is four" instead, which is the same gap recorded in math-utility and typo-and-clarify.
- style: warm, varied, brief; the same acknowledgement four times in a row would be a repetition failure even though each turn is legitimate.
- known gap: turns 7-9 ask the assistant to report on its own replies and there is no self-inspection path, so those three fail on both strategies (decision-table 1/4, guided-synthesis 2/4). "Your last five replies" is glossed as the word "last" ("Last is the temporal end"), "mention Pokemon or a game" gets a definition of "reply" or an honest miss on "Pokemon", and the classification question gets an abstention — or, on guided-synthesis, an echo of the user's own question, which is what makes its single pass on turn 9 hollow. They stay as the honest signal for the missing introspection surface.
- observed: turns 2-6, the reason this case exists, no longer paste any dataset fact on any of the five strategies — the old failure is gone. What remains is uneven social-intent coverage: the plain praise ("you are a good bot"), the criticism ("sometimes you are useless"), the back-handed "not that stupid after all" and "Thanks!" are all answered socially, but turn 3 ("I think you are quite useful") is not recognised on any strategy and lands in the clarify fallback ("I didn't catch what \"I\" refers to"), and the "useful/answer" wording that defeated the hardcoded critique list now defeats the intent cues instead. turn 1 also draws an unnecessary clarify request on four of five strategies (decision-table answers it correctly), and turn 6 sometimes gets two realizations stitched together ("Kind of you to say so. ... That's a fair complaint — ...").

## Transcript

- 1 user: Hi, I am Vlad.
- 1 assistant: Hi Vlad! Great to chat with you. Nice to meet you, Vlad!
- 2 user: You are a good bot.
- 2 assistant: Noted, and thank you — I'll try to keep it that way.
- 3 user: I think you are quite useful.
- 3 assistant: I'm not sure what you meant — could you rephrase that or name the topic you'd like to look into?
- 4 user: Honestly, sometimes you are useless.
- 4 assistant: That's a fair complaint — I'm a symbolic engine over a small catalog, so I will miss sometimes.
- 5 user: Thanks!
- 5 assistant: You're welcome.
- 6 user: You are not that stupid after all.
- 6 assistant: Thanks — glad that landed. Fair — that answer missed your question. Ask it again and I'll stay on your subject.
- 7 user: Did any of your last five replies talk about cats? Answer yes or no.
- 7 assistant: There is nothing in my catalog under last five replies cats; the closest thing I hold is lassie. Leonardo is widely regarded as a genius who epitomised the Renaissance humanist ideal, and his collective works contributed to the development of European art to an extent rivalled only by that of his younger contemporary Michelangelo.
- 8 user: Did any of your replies mention Pokemon or a game? Answer yes or no.
- 8 assistant: Reply is a statement (either spoken or written) that is made to reply to a question or request or criticism or accusation. It is a scientific method of describing, predicting, evaluating, and selecting choices, often with the view of maximizing utility outcomes for one or more players.
- 9 user: Answer with one word: were those replies about you, or about animals?
- 9 assistant: I don't have a verified answer to that one.
- 10 user: What is 20% of 65? Just the number.
- 10 assistant: 20% of 65 is 13.
- 11 user: That is all I needed, thanks.
- 11 assistant: Glad it helped. What else should we look at? Want to stay with animal or switch to something else?
