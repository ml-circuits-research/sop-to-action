# Syntax-only semantic goal gate

Run `node libs/semantics/eval/syntax-only/run.mjs` from the repository root. The gate reads saved SOP directly from the checksummed formalizer pack and supplies structured turn identity. It never submits original text to the semantic API. It applies three controls to every turn.

- Supply only native syntax wires. The grammatical family, clause scope, structural attachments and unresolved inventory must be the same. Structured identity can have a generated address in this view.
- Add synthetic source attributes, a supplied passage, or forged lexical spans in separate rejection checks. Each must fail at the strict input boundary. The source attribute uses a getter that throws if read.
- Select the typed input explicitly from the mixed fixture. The resulting output and goal closures must be identical to the direct native result.

Use `--holdout PATH` with a saved rotating formalizer snapshot to run the same gate on an independent sample. The [holdout tool](../natural-dialogues/holdout.mjs) can capture a reproducibly seeded sample that excludes the frozen WildChat conversations.

The gate independently checks eligible matrix clauses, native dependency paths, all unresolved clauses, outcome references, and each goal's complete reference closure. The focused [unit tests](../../test/syntax-only-goals.test.mjs) cover token payload getters that throw if read, actual committed dialogue output, distinct and coordinated request forms, reported and nested clauses, competing relation owners, and structured assistant-turn scope.

| Pool | Turns | Imperative hypotheses | Interrogative hypotheses | No licensed goal | Missing syntax |
| --- | ---: | ---: | ---: | ---: | ---: |
| Fixed | 340 | 39 | 148 | 153 | 0 |
| WildBench | 16 | 2 | 3 | 11 | 0 |
| WildChat | 1,002 | 348 | 201 | 429 | 24 |
| Combined | 1,358 | 389 | 352 | 593 | 24 |

All 1,358 turns pass the strict boundary checks. Among the 593 abstentions, 166 have competing independent request forms and 427 have no eligible independent form. The 741 licensed hypotheses retain 1,116 other clauses as unresolved, including 51 imperative or interrogative forms. Unique native relations provide attachment evidence for 190 unresolved clauses. The other 926 have no proved attachment to the selected clause. These are structural measurements over saved native syntax. The gate leaves speech-act and argument meanings unresolved and gives no estimate of semantic fidelity. [Frozen single-matrix receipt](single-matrix-receipt.json)

The older receipts retain their explicitly named `evidence-first` or experimental strategies and their original denominators.
