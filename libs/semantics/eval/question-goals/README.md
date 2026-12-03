# Direct question goal evaluation

Run the controlled tests and frozen replay from the repository root.

```sh
node --test libs/semantics/test/question-goals.test.mjs
node libs/semantics/eval/question-goals/run.mjs
```

The controlled suite exercises WH modifiers, subjects and determiners, polar inversion, unknown verbs, exact relation witnesses, and explicit second-person modal ambiguity. Counterexamples include quotation, a declarative reading with a question mark, a corrupted source span, conflicting clause boundaries, and an assistant turn. A round-trip fixture compares planning over the complete semantic circuit and the isolated property-question goal. Both can recheck the same established property evidence. Changing the downstream consumer catalog leaves the isolated meaning graph byte-identical.

The natural replay uses frozen current and historical readings from the [natural-dialogue evaluation](../natural-dialogues/). It checks every emitted question for original source ownership, the expected root and candidate types, exact lexical spans, and scoped relations, while preserving the input circuit. The receipt binds the checks to the question rules, schema, controlled tests, frozen pack, and projection hashes. [Aggregate receipt](receipt.json)

The denominator is 1,358 deduplicated user turns in 631 conversations. Of these, 329 have a terminal question mark, 508 have a parsed interrogative clause, and 285 have both. The stage emitted 97 goals. Sixty-three were WH and 34 were polar, including 13 second-person modals flagged as possible questions or indirect requests. Thirty-six had an exact marked relation and one retained a reference option. The mechanical indicators and emitted-goal counts describe structural exposure. Human precision and recall over natural requests remain unmeasured.

## Blinded excerpt review

```sh
node libs/semantics/eval/question-goals/run.mjs --private-evidence
```

The optional command creates an owner-only local packet and a separate answer key under `.cache/question-goals/`. It reuses the command review privacy screen for short, single-line current excerpts and omits cases with reference options or other potentially historical evidence. A deterministic ranking samples distinct conversations and aims for three WH, two other polar, and three second-person modal excerpts. It assigns the decoded grammatical evidence and projected interpretation to A/B without disclosing their identities in the packet. The screen admitted 62 turns. The packet includes eight distinct conversations with three WH, two other polar, and three second-person modal excerpts. Only counts and integrity hashes appear in the receipt.

The reviewer judges each decoded variant against the screened excerpt. The rubric calls for a partial result when the source establishes a more specific asked target than a generic unknown-value field conveys. It also asks the reviewer to preserve uncertainty about indirect requests and avoid making up answers or judging capability. The sample covers only screened excerpts with a projected goal. It cannot establish accuracy outside this subset or measure missed questions.

## Paired Sol judgment

| Variant | Adequate | Partial | Inadequate | Preferred |
| --- | ---: | ---: | ---: | ---: |
| Decoded grammatical evidence | 1 | 3 | 4 | 0 |
| Decoded question goal | 1 | 6 | 1 | 6 |

The projected goal improved three ratings from inadequate to partial. Five ratings stayed the same, and two pairs had no preference. The additional target and intent fields helped the reviewer recognize when a value was sought and when an utterance could also function as a request.

Both variants were adequate on one ability question with a clear subject, action, and modal. Elsewhere, a generic unknown-value target left out the requested attribute and its bearer, a definition and its concept, or a comparison criterion and alternatives. Some modal results preserved ambiguity while omitting essential details such as the expression to modify, the transformation, or the medium. The checked source anchors can carry these words in the utterance while the decoded goal still leaves their semantic roles unresolved. [Scrubbed judgments](review-sol.json)
