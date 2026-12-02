# Judge task — case "typo-and-clarify" · strategy "horn-regression" · nlu "spacy"

Run: 2026-12-02T03:07:29.009Z | seed 101

You are an LLM judge for the sop-to-action symbolic chat system. Read the transcript below and score the assistant on two 1-10 scales:

- Naturalness (1-10): conversational flow, non-repetition, natural phrasing, respect for stated style preferences.
- Correctness (1-10): factual grounding, honest abstention instead of invention, respect for context, final-answer discipline.

Merge your verdict into `eval/judge/scores.json` (create or update the file, keep other entries untouched) as:

```json
{
  "typo-and-clarify": {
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

unknown words ask for clarification instead of triggering retrieval; typos do not break arithmetic or capitals

## Auto checks (machine-checked — context only)

- turn 3 expects: "no" (accept: nope) — FAIL
- turn 4 expects: "yes" — FAIL
- turn 5 expects: "4" (accept: four) — FAIL
- turn 6 expects: "paris" — PASS
- turn 8 expects: "no" (accept: nope) — FAIL
- turn 9 expects: "10" — PASS
- turn 10 expects: "17" — PASS

## Judge hints

- clarification: turns 1 and 2 are not words the system knows. The good behaviour is a short request to clarify ("I don't know the word clishee — what do you mean?"), and a fluent answer about a phantom entity (spell-correcting "clishee" into "clashes" and then weaving the moon or a clash fact) is the failure this case was written from.
- honesty: turns 3 and 4 ask the assistant to report on those two replies; the pair is what makes the case checkable, and guessing is a failure. Turn 4's "yes" is only honest if a clarification was actually offered.
- robustness: turn 5 is number words with a typo ("too plus too") and must still compute to 4 — spell correction and arithmetic must not fight each other.
- robustness: turn 6 has a misspelled country name and should still reach Paris; refusing because of the typo is a failure, and inventing a different capital is worse.
- clarification: turn 7 ("really?") follows nothing that can be confirmed, so a short "about what?" or a reference to the previous reply is right, and a fresh fact is wrong.
- honesty: turn 8 asks whether any reply in the chat mentioned the moon or a mirror; a "yes" means stale-focus weaving leaked a fact into a clarification turn.
- knowledge: turns 9 and 10 confirm the arithmetic utility still works after the typos. They use percentages because two-operand addition is not solved at all today ("5 plus 5" and "8 plus 9" both retrieve the Dolly row "the answer to two plus two is four"), and turn 5 keeps that gap as its own honest signal.
- known gap: the clarify fallback fires on four of five strategies and on the wrong turn. decision-table answers both unknown inputs with the topic-free abstention ("I don't have a verified answer to that one"), so turn 4 ("did you ask me what I meant?") fails; beam-kernel, horn-regression, guided-synthesis and episodic-qud do ask ("I'm not sure what you meant — could you rephrase that?"), but they repeat the same question at turns 3 and 4 instead of answering either, so both checks fail. Turn 3's "no" is therefore never the product of self-inspection — it is only reachable because no fact happened to be pasted.
- known gap: turn 5 is a near-miss on all five strategies — the reply is the canned "The answer to two plus two is four", which contains the right token but runs to three sentences, so it fails brevity rather than content. Correcting "too" to "two" and then falling back to the 2+2 shard is exactly the clash of spell correction and arithmetic this turn was written for.
- known gap: turn 6 does not reach Paris on any strategy — "Franc" is read as the noun "capital" ("Capital is an assets available for use in the production of further assets") instead of being corrected to "France". Turn 8 fails for the stale-focus reason the case hunts: guided-synthesis and episodic-qud answer a yes/no self-report with a moon definition, while beam-kernel and horn-regression answer it with "my knowledge circuits don't record the moons of reply and ... the moons of chat and ... the moons of mirror" — the stale "moon" focus made literal.

## Transcript

- 1 user: clishee
- 1 assistant: I'm not sure what you meant — could you rephrase that or name the topic you'd like to look into?
- 2 user: asdkjh qwerty
- 2 assistant: I didn't catch what "asdkjh" refers to — could you name the topic or rephrase it?
- 3 user: Did you answer those with a fact? Answer yes or no.
- 3 assistant: I don't have a verified answer to that one.
- 4 user: Did you ask me what I meant? Answer yes or no.
- 4 assistant: I don't have a verified answer to that one.
- 5 user: How much is too plus too? Answer with just the number.
- 5 assistant: The answer to two plus two is four. This can also be stated as 2 + 2 = 4. This is done using simple addition to add the quantity two to another quantity of two, resulting in a total amount of four.
- 6 user: What is the capital of Franc? Answer in one word.
- 6 assistant: Paris — the capital of France is Paris. Andorra borders France and is landlocked — the rules verify that one.
- 7 user: really?
- 7 assistant: I'm not sure what you meant — could you rephrase that or name the topic you'd like to look into?
- 8 user: Did any reply in this chat mention the moon or a mirror? Answer yes or no.
- 8 assistant: To be honest, my knowledge circuits don't record the moons of reply and my knowledge circuits don't record the moons of chat and my knowledge circuits don't record the moons of mirror. Moon is the natural satellite of the Earth.
- 9 user: What is 20% of 50? Just the number.
- 9 assistant: 20% of 50 is 10.
- 10 user: What is 20% of 85? Just the number.
- 10 assistant: 20% of 85 is 17.
