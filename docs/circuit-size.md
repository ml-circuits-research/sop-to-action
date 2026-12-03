# Intermediate circuit size

Keep the handoff proportional to the request and its dependencies. Each stage should publish typed facts with stable addresses and references to the source and proof that justify them. Keep shared defaults in a catalog and give the stage access to the entries its rules need. Carry an earlier wire when a later stage needs it for input, reference resolution or a custody check. Preserve execution receipts and activation identity for replay, either on the live circuit or through a ledger that provides the same guarantees.

The runtime currently merges stage defaults by address, inserts a stage entry when declared, and passes the entire resulting active circuit to the next stage. It retains source and derived facts, defaults, internal witnesses, executable nodes and receipts. The boundary's public output is the subset of live wires written in that stage whose types appear in its output signature. Even a stage with one public wire can add several internal witnesses. A firing is a scheduler event. Its entry, task, output and receipt wires contribute to the inventory only when present. Knowledge records and graph edges reside in a separate store until an operation materializes an observation. [Stage boundary](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/kernel/src/wire-stages.mjs) · [Default merge](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/kernel/src/wire-context.mjs) · [Turn loop](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/runtime/program.mjs)

## Independent stage fixtures

Run from the repository root with Node 22.

```sh
node libs/evaluation/circuit-size.mjs > circuit-size.json
```

The 2,450 cases each start from their own authored Request and Context. Context below counts the wires installed in the circuit. The JSON separately counts authored knowledge-store facts. Defaults count the installed wires supplied to that case. Initial includes Request, circuit Context, defaults and any inserted stage entry. Live means the stage's final active snapshot, including diagnostics if an expected interruption was observed. Public counts both newly added and rewritten outputs that remain live. The JSON also reports surviving stage-written nonpublic wires, live receipts and retractions. Bytes are UTF-8 canonical SOP joined with newline separators, with no trailing newline. They measure serialization size rather than heap use, execution trace size or storage footprint.

Cells show **p50 / p95 / max** using nearest rank. Columns have independent distributions.

| Stage | Cases | Request wires | Context wires | Default wires | Initial wires | Live wires | Public wires | Live SOP bytes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `source_analysis` | 113 | 1 / 3 / 514 | 0 / 1 / 1 | 1 / 1 / 1 | 3 / 5 / 516 | 10 / 15 / 520 | 4 / 8 / 10 | 2,595 / 3,743 / 50,041 |
| `syntax_to_semantics` | 129 | 8 / 17 / 29 | 0 / 3 / 4 | 141 / 141 / 141 | 150 / 158 / 168 | 157 / 178 / 198 | 2 / 6 / 9 | 30,481 / 35,909 / 42,009 |
| `expression_analysis` | 151 | 2 / 4 / 20 | 0 / 0 / 2 | 94 / 94 / 94 | 97 / 99 / 115 | 109 / 118 / 148 | 7 / 14 / 21 | 17,472 / 19,811 / 27,863 |
| `expression_validation` | 123 | 4 / 16 / 50 | 10 / 24 / 24 | 87 / 87 / 87 | 103 / 114 / 138 | 118 / 149 / 189 | 4 / 11 / 19 | 18,390 / 25,196 / 32,031 |
| `syntax_to_plan` | 767 | 6 / 28 / 85 | 0 / 2 / 3 | 338 / 338 / 338 | 345 / 367 / 424 | 361 / 415 / 511 | 0 / 3 / 8 | 51,636 / 61,802 / 76,944 |
| `plan_refinement` | 217 | 3 / 15 / 117 | 0 / 1 / 19 | 165 / 165 / 165 | 169 / 182 / 294 | 175 / 183 / 296 | 1 / 3 / 3 | 27,895 / 28,941 / 49,047 |
| `plan_to_tool` | 115 | 7 / 38 / 118 | 0 / 5 / 11 | 21 / 21 / 21 | 32 / 60 / 151 | 33 / 61 / 161 | 2 / 12 / 14 | 5,364 / 7,831 / 27,444 |
| `tool_execution` | 176 | 5 / 13 / 61 | 0 / 1 / 3 | 0 / 0 / 0 | 5 / 13 / 61 | 8 / 23 / 68 | 2 / 6 / 12 | 807 / 2,953 / 12,311 |
| `effect_verification` | 114 | 15 / 54 / 98 | 0 / 10 / 137 | 24 / 24 / 24 | 41 / 79 / 164 | 47 / 87 / 168 | 1 / 1 / 1 | 7,558 / 21,768 / 137,946 |
| `result_to_reply` | 184 | 10 / 27 / 88 | 0 / 1 / 13 | 156 / 156 / 156 | 167 / 185 / 258 | 170 / 191 / 267 | 1 / 2 / 3 | 30,275 / 33,507 / 46,891 |
| `realization` | 229 | 2 / 15 / 64 | 1 / 2 / 4 | 0 / 0 / 0 | 4 / 17 / 65 | 7 / 20 / 68 | 1 / 1 / 2 | 694 / 2,535 / 7,371 |
| `session_export` | 132 | 5 / 22 / 23 | 7 / 14 / 15 | 0 / 0 / 0 | 15 / 23 / 24 | 17 / 24 / 27 | 0 / 2 / 3 | 1,829 / 2,990 / 3,761 |

Across the fixtures, no applied patch retracted a wire and every initial address survived its stage. Rewriting can still replace values at that address. For example, arithmetic lowering publishes pending value wires, and execution rewrites those same addresses with results. The kernel supports checked retractions of declared consumable types. [Arithmetic lowering](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/lowering/cases/plan_to_tool/benchmark%252Fworkshop-budget-arithmetic%252Fplan_to_tool.md) · [Arithmetic execution](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/execution/cases/tool_execution/benchmark%252Fworkshop-budget-arithmetic%252Ftool_execution.md) · [Wave executor](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/kernel/src/wave-executor.mjs)

## Linked runtime slices

The three continuity benchmarks start from a single authored circuit each. They run selected installed stages, merge defaults at each boundary and feed the actual active circuit into the next stage. Each ends with the expected reply. The replays start at planning and finish at realization, with the earlier semantic stages, effect verification and session export outside the slice. The JSON reports p50, p95 and max by linked stage. With one observation at `syntax_to_plan` and three elsewhere, p95 equals max throughout. [Continuity test](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/evaluation/test/benchmark-continuity.test.mjs)

Each stage cell shows **final live wires / public wires**. A blank marks a stage outside that scenario's slice.

| Scenario | Seed wires | Syntax to plan | Refinement | Lowering | Execution | Result to reply | Realization | Defaults added | Final SOP bytes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Estonia capital | 5 | 359 / 1 | 515 / 1 | 524 / 1 | 527 / 2 | 657 / 2 | 661 / 1 | 620 | 118,602 |
| Possessive-preserving contraction expansion | 4 | | 172 / 1 | 181 / 1 | 187 / 3 | 331 / 1 | 335 / 1 | 312 | 71,842 |
| Workshop budget arithmetic | 46 | | 214 / 1 | 243 / 14 | 250 / 7 | 395 / 1 | 399 / 1 | 312 | 73,156 |

All 16 linked stages recorded zero retractions. Added defaults account for 78–94% of final live wire counts in these slices. The arithmetic seed already contains expression grammar facts. These counts support measuring catalog materialization separately from request-specific growth. The fixture tails also show why wire count and bytes need separate observations. Use the distributions as regression baselines. They supply no basis for a universal size cap, and they do not estimate wave peaks, full reader-to-export turns or conversation history.

## Contents by library

| Library | Example |
| --- | --- |
| Semantics | Expression validation publishes a verified expression with source offsets, ordered token proofs and operand proofs. [Verified arithmetic expression](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/semantics/cases/expression_validation/expression_validation%252Farithmetic-neutral-ir%252Fseals-exact-ordered-operator-and-operands.md) |
| Completion | A graph-path primitive reads a declared path and retains source evidence for in-scope branches. Completion has an empty installed stage list. Its observations enter through the invoking stage's signature. [Primitive test](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/completion/test/graph-path.test.mjs#L39) · [Library declaration](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/completion/src/index.mjs) · [Planning lexical-path case](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/planning/cases/syntax_to_plan/syntax_to_plan%252Flexical-path%252Funknown-clean-role-reads-source-edges.md) |
| Planning | The capital request yields a source-linked `plan.goal`; refinement binds that goal to a method and produces a `plan.step`. [Goal](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/planning/cases/syntax_to_plan/benchmark%252Festonia-capital%252Fsyntax_to_plan.md) · [Refined step](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/planning/cases/plan_refinement/benchmark%252Festonia-capital%252Fplan_refinement.md) |
| Lowering | Emits a typed `tool.graph_lookup` invocation referencing the plan step. [Lookup lowering](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/lowering/cases/plan_to_tool/benchmark%252Festonia-capital%252Fplan_to_tool.md) |
| Execution | Lookup publishes a `tool.result` and its supporting edge; effect verification can separately certify a linked answer obligation. [Lookup result](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/execution/cases/tool_execution/benchmark%252Festonia-capital%252Ftool_execution.md) · [Effect verification](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/execution/cases/effect_verification/effect_verification%252Fanswer-obligation%252Fexact-payload-verifies-one-sentence.md) |
| Realization | Reply selection emits a property statement and a render instruction; realization follows the template reference and emits `chat.reply`. [Selection](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/realization/cases/result_to_reply/benchmark%252Festonia-capital%252Fresult_to_reply.md) · [Reply](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/realization/cases/realization/benchmark%252Festonia-capital%252Frealization.md) |
| Memory | Exports a `session.artifact` from a linked delivered result for later turns. [Delivered summary](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/memory/cases/session_export/session_export%252Fdelivered-artifact-routes%252Fsummary-maximum.md) |
| Kernel | Provides typed addressing and reproducible wave execution, including receipts across resume. [Resume test](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/kernel/test/wire-executor.test.mjs#L232) |
| Knowledge | Supplies store-backed labels, records and graph edges. The capital case seeds store knowledge and publishes the particular edge selected by lookup. [Capital knowledge context](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/execution/cases/tool_execution/benchmark%252Festonia-capital%252Ftool_execution.md) |
| Evaluation | Runs stage fixtures and validates actual stage-to-stage composition separately. [Continuity test](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/evaluation/test/benchmark-continuity.test.mjs) |

## Multiple independent goals

The reference planner already keeps competing method candidates and preference edges local to their goal. In the two-goal regression both goals have surviving methods, yet the planner publishes no selection or plan. A supported paired comparison produces two ordered steps under one goal and a `plan.pair` joining them. The chat adapter requires exactly one final `chat.reply`. The linked replays each exercise one goal. [Two-goal regression](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/planning/test/method-candidates.test.mjs#L114) · [Paired comparison](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/planning/cases/plan_refinement/plan_refinement%252Fpair-scoped%252Fstation.md) · [Turn loop](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/runtime/program.mjs)

For independent goals, keep one turn circuit with a stable address per goal. Share source and context by reference. Give each goal its own selection, step, outcome and verification evidence, with explicit references to that goal or its owned predecessor. Express ordering or dependencies directly when the request supplies them. Compose a single reply from the ordered per-goal outcomes, including individually unresolved goals. This is an architecture target. A future linked test should check two distinct goals through composition, with a variant in which one outcome is unresolved, and measure per-goal growth separately from any shared catalog overhead.
