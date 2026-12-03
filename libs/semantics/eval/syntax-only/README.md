# Syntax-only semantic goal gate

Run `node libs/semantics/eval/syntax-only/run.mjs` from the repository root. The gate reads saved SOP directly from the checksummed formalizer pack and supplies structured turn identity. It never submits original text to the semantic API. It applies three controls to every turn.

- Supply only native syntax wires. The grammatical family, clause scope, structural attachments and unresolved inventory must be the same. Structured identity can have a generated address in this view.
- Add synthetic source attributes, a supplied passage, or forged lexical spans in separate rejection checks. Each must fail at the strict input boundary. The source attribute uses a getter that throws if read.
- Select the typed input explicitly from the mixed fixture. The resulting output and goal closures must be identical to the direct native result.

Use `--holdout PATH` with a saved rotating formalizer snapshot to run the same gate on an independent sample. The [holdout tool](../natural-dialogues/holdout.mjs) can capture a reproducibly seeded sample that excludes the frozen WildChat conversations.

The gate independently checks eligible matrix clauses, native dependency paths, all unresolved clauses, outcome references, and each goal's complete reference closure. The focused [unit tests](../../test/syntax-only-goals.test.mjs) cover token payload getters that throw if read, actual committed dialogue output, distinct and coordinated request forms, reported and nested clauses, competing relation owners, and structured assistant-turn scope.

| Pool | Turns | Turns with hypotheses | Imperative roots | Interrogative roots | Unresolved relationships | Added roots |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Fixed | 340 | 234 | 85 | 196 | 47 | 94 |
| WildBench | 16 | 7 | 7 | 3 | 2 | 5 |
| WildChat | 1,002 | 666 | 551 | 288 | 117 | 290 |
| Combined | 1,358 | 907 | 643 | 487 | 166 | 389 |

All 1,358 turns pass the strict boundary checks with zero mechanical failures. The evaluator verifies identical original-clause and dependency evidence for each of the 741 roots in the [frozen single-matrix reference](single-matrix-receipt.json). The 389 new roots occur in 166 groups whose relationship stays unresolved. Each goal closure keeps its own native clause and dependency evidence and its owned participant sites. The group and sibling goals stay outside each individual closure.

The 1,130 roots retain 1,230 unresolved clause occurrences at their own scope, including 52 imperative or interrogative forms. Of these, 304 have verified native dependency relations and 926 are unattached at the single-root level. The groups separately retain 427 clauses outside any member's verified dependency path, including 30 imperative or interrogative forms. There are 427 turns with no licensed goal, including 117 with coordinated request forms, and 24 turns with missing syntax. A focused unit covers explicit request form with an unknown predicate. The frozen replay contains zero such roots.

These are structural measurements over saved native syntax. The gate leaves speech-act and argument meanings unresolved and gives no estimate of semantic fidelity. [Frozen aggregate receipt](receipt.json)

The older surface experiments keep their named profiles in the separate legacy entry and retain their original denominators.
