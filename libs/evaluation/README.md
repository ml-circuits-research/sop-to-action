# Stage evaluation

Each Markdown file under `libs/<owner>/cases/<stage>/` tests one stage using SOP circuits. The evaluator discovers the cases in their owning libraries. The runner opens a fresh in-memory knowledge store for each case, or simulates unavailable storage if declared. It compiles each stage once per storage mode for the run. Cases do not require a reader, a model checkpoint, or the installed knowledge database.

```sh
node libs/evaluation/run.mjs
node libs/evaluation/run.mjs --stage plan_to_tool
node libs/evaluation/run.mjs --smoke
node libs/evaluation/run.mjs --case realization/render-unsupported/greenhouse
node --test libs/evaluation/test/stage-cases.test.mjs
```

## Reproducible quick runs

`--stage NAME` and `--case ID` filter the corpus before selection. `--smoke` takes the first sorted case for each stage and family. `--sample N` takes up to `N` cases per included stage. The sampler ranks families and case IDs with SHA-256 and takes one case per family in each round. The same seed and fixture set select the same cases even if discovery order differs. The default seed is `stage-evaluation-v1`. Use either smoke or seeded sampling in a single run.

```sh
npm run eval:circuits -- --stage expression_validation --sample 5 --seed check-source-custody --timing
npm run eval:circuits -- --sample 3 --seed refactor-review --timing
```

The report's `selection` records the complete corpus size, the eligible count after filters, and the selected count. Seeded selections also report `perStage` and `seed`. Read the per-stage denominators before comparing aggregate verdicts. A sampled run checks its selected cases. The family coverage and case mix can differ from the full suite.

With `--timing`, compilation, fixture preparation, transformation, and result checking have separate durations. The warm p50 and p95 use transformations that reused a compiled context. A single selected case may have no warm observations for its stage. Timing is host-dependent and measures the selected boundary cases.

## Batch diagnosis

`diagnostics.groups` groups symbolic failures by stage and first failed check, then by fixture family. Each family row lists affected case IDs and up to three example receipts with evidence. Counts are relative to the selected cases in that family. Use `diagnostics.denominators` to compare batches of different sizes.

Positive exploration observations have separate groups for empty, negative, interrupted, or otherwise unassessable output. These observations do not change a symbolic pass into a failure. A negative observation records the exact output status and wire type when the evaluator can identify them. Authored empty contracts and empty observations from explicitly negative exploration are listed under `diagnostics.emptyControls`. A failed authored empty contract can appear there and under its failed check.

## Case contract

Frontmatter supplies the stable ID, stage, family, provenance, and Result variant metadata. All three sections use fenced SOP. Use `# empty` for an empty block.

- **Context** supplies case-local knowledge records, graph facts, session facts, templates, and policies.
- **Request** supplies the remaining input circuit. Optional `inputOrder` lists both sections' ordinary circuit wire IDs in their original invocation order. Knowledge store facts are loaded separately.
- **Result** contains one or more numbered variants. The runner validates every variant against the installed stage output signature and SOP schema. One variant must match the whole public output circuit, including output cardinality, typed values, and reference topology. Stable input references retain their literal addresses. Expected output addresses can be renamed consistently.
- **Exact** variants enumerate the expected slots. **Pattern** variants may omit slots when the authored legacy fixture asserted only part of a wire. Present slots still require valid schema kinds, cardinalities and reference targets. Optional absence assertions forbid specified optional slots in the matched wire. A variant that names a stage-internal wire must declare its ID and type up front. The runner validates the expected reference against that declaration before execution and checks the internal wire on a match.

The closed capital goal fixture accepts the index and direct graph methods as two complete variants. Both preserve the same requested subject and relation. A variant can accept an equivalent result without weakening other requirements. The same expected circuits can evaluate a replacement implementation using the `stageStrategies` option on `createStageRunner` or `runStageCorpus`. Each receipt identifies its strategy and reports the status, output count, waves, and firings. The summary counts exact and pattern variants. The shared evaluator also serves the legacy `eval:stages` command, which retains its earlier JSON receipt format.

## Symbolic criterion receipts

Each Markdown case receipt contains `criteria` entries with an `id`, `status`, and applicable `evidence` or `reason`. Counts, addresses, matching graph names and failure details identify what was checked. A stage summary counts each criterion separately.

| Criterion group | What the runner checks |
| --- | --- |
| `stage_setup`, `knowledge_context`, `input_schema` | Stage and storage configuration are valid. Any controlled knowledge satisfies its schema. The case circuit and retained defaults form a valid typed input. |
| `result_declarations`, `absence_declarations`, `internal_declarations` | The Result policy and graphs are well formed, output types belong to the stage, absence assertions refer to legal fields, and any explicitly named internal reference has an allowed type and is used by the expected graph. |
| `result_slot_schema`, `result_reference_schema` | The expected values meet declared kind and cardinality requirements. Expected references target input, declared expected outputs or declared internal references of compatible types. Exact variants enumerate required fields. |
| `stage_execution`, `actual_output_schema`, `stage_status` | The interpreter returned an outcome. The public outputs satisfy their schemas. The observed scheduler status agrees with the case's expected status, including an intentionally expected interruption. |
| `output_cardinality`, `output_type_inventory` | The public inventory can match a whole variant or contain the required subgraph, depending on Result policy. |
| `pinned_output_addresses`, `internal_custody`, `output_bindings` | Preallocated IDs are still present, declared internal references have matching actual wires, and expected bindings, ordered values, and references agree consistently with a complete alternative. |
| `required_pattern`, `forbidden_pattern` | In constraints mode, the required subgraph has witnesses and the forbidden subgraph has no match. |

`pass` and `fail` mean the criterion was applied. `not_applicable` means the case or surviving graphs have no condition of that kind. `not_reached` marks checks left after an earlier failure. A stage summary reports `applicable = pass + fail` and `total` across all four categories. The case verdict still checks every applicable condition. For example, an exact empty Result can pass on cardinality with zero outputs while having no bindings to compare. A forbidden-pattern failure can have an actual matching witness in its receipt. The `admissibility.signals` observations explain extra evidence and carry no verdict weight.

## Admissibility

Set `resultPolicy: "constraints"` to evaluate an open set of outputs. Put a required SOP graph under `### Required`. Its typed wires and fixed role bindings must jointly match a subgraph of the public output. Optional `### Forbidden` declares a forbidden subgraph. An output that contains all required bindings and contains no forbidden match may pass with additional schema-valid outputs. The required pattern must constrain at least one slot.

Optional `### Signal N` SOP subgraphs record named indicators in the receipt. For example, a fixture can look for preference evidence, context support, or an explicit assumption wire whenever the installed stage exports that evidence. Signals are binary observations of the output circuit. The receipt lists actual witness wire IDs for matching signals and mandatory or forbidden patterns. Signals have no score weight. They do not measure latent assumptions or rank unexpressed reasoning. The runner also reports whether any numbered example matched. Exact and pattern examples are schema-checked but do not gate admissibility.

The closed capital goal requires the goal and relation binding. Its examples demonstrate two admissible strategies and record separate method indicators. The conformance test also omits the graph-method example and checks that the registered graph strategy still passes.

## Optional review after symbolic checks

`--review-limit N` exports a local manifest for possible manual or model review. The whole selected run must clear its symbolic checks. Every case reports `subjectiveEligibility.eligible` and an associated `reason`, including when no manifest is requested. Each candidate needs the expected and actual status `quiescent`, substantive output and a positive eligibility decision. Empty results, pending-only output, expected interruptions and declared forbidden-pattern controls stay outside. The runner also checks exact negative status atoms on public outputs and on templates referenced by actual `cnl.render` outputs. For example, a successful rendering test with reply status `unsupported` passes the symbolic case and is ineligible for review with reason `explicit_negative_output`. The gate uses the recorded circuit and declared statuses, so review eligibility by itself carries no assessment of prose quality.

```sh
npm run eval:circuits -- --stage realization --sample 5 --seed final-review --review-limit 2
```

The `reviewManifest` field reports `mode: "manual"`, `seed`, `limit`, `eligible_cases`, `selected`, `entries`, and `reason`. The reason is `ready_for_optional_review` when the manifest contains candidates, `symbolic_checks_not_cleared` when the selected run fails a symbolic criterion, or `no_eligible_actual_circuits` when the successful run supplies none. The API can also report `no_selected_cases` for an empty selection. `eligible_cases` counts candidates before the run-wide gate and limit, while `selected` counts actual entries. Each entry contains the case ID, stage, family, any supplied origin, `context_sop`, `request_sop`, `actual_sop` and `criteria`. The limit and seed determine which eligible candidates are included.

Manifest generation is local. It supplies review inputs and carries no subjective score. The symbolic pass and fail counts retain their original denominators and determine the CLI exit status. Model or human ratings belong to a separate evaluation with its own rubric and denominator.

## Provenance

Linked cases can declare `scenario`, one-based `step`, and `predecessor`. The loader checks continuity across stage directories. These links record fixture lineage. Each stage case still runs on its independently declared Context and Request.

A source beginning with `eval/stages/` identifies the fixture's original JavaScript authoring path and case ID. Those source modules remain available in [the historical corpus at `5089c9c`](https://github.com/ml-circuits-research/sop-to-action/tree/5089c9c/eval/stages). The active expected circuits live in the phase-local Markdown. The compatibility command reads the ordered historical ID list and reconstructs the original fixture interface, including interleaved circuit inputs, store facts, absence constraints and internal references. The consolidation check reproduced all 1,546 case receipts and the stage summaries byte for byte.

Synthetic cases identify their construction or seed. Where a matrix has a deterministic generator, its `generate.mjs` lives alongside that phase's cards. From the repository root, check the generated files with `node tools/eval-library-cases-high.mjs --check` and `node tools/eval-library-cases-low.mjs --check`. Use `--write` to materialize those matrices. The generators derive their expected outputs from declared tables, annotated source geometry, and hand-authored seed cards.

## Input-first exploration and reviewed examples

Use `resultPolicy: "exploration"` to run a typed Context and Request before any output example exists. Mark the task's intended direction with `expectation: "positive"`, `"negative"`, or `"unspecified"`. A card can include `## Checks` with `### Required`, `### Forbidden`, and optional signals. These patterns express independent source, role, or content constraints. The runner still checks stage status and schemas when a card has no authored patterns.

For example, the planning card `exploration/choose-capital-method/plan_refinement` requires a capital lookup bound to the named entity. It lets the installed strategy choose the method. Review a captured candidate before adding it as an example.

```sh
case_file=libs/planning/cases/plan_refinement/exploration%2Fchoose-capital-method%2Fplan_refinement.md
node libs/evaluation/observation.mjs capture "$case_file" > candidate.json
node libs/evaluation/observation.mjs promote "$case_file" candidate.json approved-review.json
```

Capture requires an explicitly positive task, an independent Required pattern that checks a source or content slot, all applicable symbolic checks passing, and a nonempty result eligible for review. The candidate receipt includes the actual SOP, strategy, criteria, and three SHA-256 digests for the authored fixture and checks, the candidate, and the compiled catalog. The catalog digest incorporates the stage program fingerprint, strategy identity, and installed schema declarations.

The reviewer supplies one JSON object with `decision: "approved"`, a `reviewer` name, `reviewerKind` of `"human"` or `"model"`, an ISO UTC `reviewedAt` timestamp with milliseconds, and the exact `fixtureDigest`, `candidateDigest`, and `catalogDigest` from the receipt. Promotion reruns the case, verifies the three digests and actual SOP, and adds an independently validated example with the review provenance. The reviewer record is an explicit assertion. The tools perform no model call.

The example remains advisory. A future admissible result may differ from it. Promotion checks that the captured output is portable as an example under the case's declared references. Output references to undeclared stage-internal wires need an explicit portable representation before promotion.

Use `npm run --silent eval:circuits -- --library planning --sample 20 --seed stage-review` to sample 20 cases from each planning stage. The selection receipt identifies the owning library, eligible count and per-stage sample size. A library with no installed rewrite stages has its component tests in its own test directory.
