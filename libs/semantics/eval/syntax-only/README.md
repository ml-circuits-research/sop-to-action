# Syntax-only semantic goal gate

Run `node libs/semantics/eval/syntax-only/run.mjs` from the repository root. The gate reads saved SOP directly from the checksummed formalizer pack and supplies structured turn identity. It never submits original text to the semantic API. It applies three controls to every turn.

- Supply only native syntax wires. The grammatical family, clause scope, structural attachments and unresolved inventory must be the same. Structured identity can have a generated address in this view.
- Add synthetic source attributes, a supplied passage, or forged lexical spans in separate rejection checks. Each must fail at the strict input boundary. The source attribute uses a getter that throws if read.
- Select the typed input explicitly from the mixed fixture. The resulting output and goal closures must be identical to the direct native result.

Use `--holdout PATH` with a saved rotating formalizer snapshot to run the same gate on an independent sample. The [holdout tool](../natural-dialogues/holdout.mjs) can capture a reproducibly seeded sample that excludes the frozen WildChat conversations.

The gate independently checks eligible matrix clauses, native dependency paths, all unresolved clauses, outcome references, and each goal's complete reference closure. The focused [unit tests](../../test/syntax-only-goals.test.mjs) cover token payload getters that throw if read, actual committed dialogue output, distinct and coordinated request forms, reported and nested clauses, competing relation owners, and structured assistant-turn scope.

The following table and counts record the frozen matrix-only baseline.

| Pool | Turns | Turns with hypotheses | Imperative roots | Interrogative roots | Unresolved relationships | Added roots |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Fixed | 340 | 234 | 85 | 196 | 47 | 94 |
| WildBench | 16 | 7 | 7 | 3 | 2 | 5 |
| WildChat | 1,002 | 666 | 551 | 288 | 117 | 290 |
| Combined | 1,358 | 907 | 643 | 487 | 166 | 389 |

All 1,358 turns pass the strict boundary checks with zero mechanical failures. The evaluator verifies identical original-clause and dependency evidence for each of the 741 roots in the [frozen single-matrix reference](single-matrix-receipt.json). The 389 new roots occur in 166 groups whose relationship stays unresolved. Each goal closure keeps its own native clause and dependency evidence and its owned participant sites. The group and sibling goals stay outside each individual closure.

The 1,130 roots retain 1,230 unresolved clause occurrences at their own scope, including 52 imperative or interrogative forms. Of these, 304 have verified native dependency relations and 926 are unattached at the single-root level. The groups separately retain 427 clauses outside any member's verified dependency path, including 30 imperative or interrogative forms. There are 427 turns with no licensed goal, including 117 with coordinated request forms, and 24 turns with missing syntax. A focused unit covers explicit request form with an unknown predicate. The frozen replay contains zero such roots.

These are structural measurements over saved native syntax. The gate leaves speech-act and argument meanings unresolved and gives no estimate of semantic fidelity. [Frozen aggregate receipt](receipt.json)

## Coordinated partial hypotheses

The current 1,358-turn replay adds 164 composite roots across 157 turns, citing 241 observed request-form conjuncts. The 643 ordinary imperative and 487 ordinary interrogative roots retain their original clause anchors. Licensed turns rise from 907 to 1,022, and unresolved groups rise from 166 to 197. Among formerly single-matrix turns, 28 keep their ordinary root and move formerly unattached material into the composite or the shared group. The evaluator independently checks each current clause scope and retains the frozen pre-composite scope digest. Of the 117 turns previously unlicensed with a coordinated request form, two still abstain.

Ordinary unresolved clause occurrences fall from 1,230 to 1,080, and ordinary unattached occurrences from 926 to 776. Unattached clauses under the shared outcome group rise from 427 to 469. Native scoped dependent relation occurrences rise from 304 to 390 when composite evidence is included. The frozen aggregate receipt remains the historical baseline.

On the 480 official-benchmark turns, the live replay adds 78 composite roots and 36 licensed turns. MT-Bench adds 27 roots and 16 licensed turns, IFEval adds 46 roots and 18 licensed turns, and ARC-Challenge adds five roots and two licensed turns. Baseline matrix root counts stay constant in each pool. These counts measure recovery over saved native structure. The composite retains the native relation evidence and leaves activation and the eventual response unresolved.

The older surface experiments keep their named profiles in the separate legacy entry and retain their original denominators.

## Input-first Markdown cases

Run the [112 Markdown cases](cases/) directly from the repository root.

```sh
node libs/semantics/eval/syntax-only/cases.mjs
node libs/semantics/eval/syntax-only/cases.mjs --verify-source
```

Each file contains `Context`, `Request`, and `Result`. Context uses up to four earlier saved native user circuits with their original message positions. The frozen reader pack lacks native assistant readings, so assistant positions stay absent. Request holds the current saved native syntax. The runner constructs the text-free current identity from the heading. Result defines structural acceptance criteria derived from the fixture syntax. These cases contain no generated reply or expected semantic circuit.

The optional source check rebuilds the selection in memory from the [checksummed formalizer pack](../natural-dialogues/inputs.sha256) and compares every file. The selection covers all 26 repository-authored fixed scenarios. It excludes the fixed scenario marked as an external adaptation and every external replay pool. Cases are stratified by input clause structure and context availability, with hashed scenario and turn identifiers as tie-breakers. The builder and runner both check for duplicate current syntax after normalizing addresses and wire order. Use `--write` to regenerate the selected Markdown files from the same snapshots.

The fixed case set includes 89 with earlier syntax and 281 earlier frame occurrences. They cover 14 multiple-matrix turns, 14 matrices with clause attachment, and 12 turns with coordinated request forms and no independent matrix. The frozen baseline has 38 turns with no licensed goal. The current runner has 26. The current runner verifies 88 ordinary roots, 13 composite roots, and nine historical options across six cases. One case also has a local option. The zero-frame comparison preserves roots, sites, local options, and local preferences. Any historical option must cite the original clause and port within an actual earlier frame.

The source scenarios span factual questions, creative revision, instructional sequences, calculation, and conversational follow-ups. Scenario labels and structural checks do not establish speaker intent or response correctness. All selected current readings contain native syntax. Missing syntax and the form-only predicate are covered by the focused unit tests.
