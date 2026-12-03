# Stage evaluation

Each Markdown file under `cases/<stage>/` tests one stage using SOP circuits. The runner opens a fresh in-memory knowledge store for each case, or simulates unavailable storage if declared. It compiles each stage once per storage mode for the run. Cases do not require a reader, a model checkpoint, or the installed knowledge database.

```sh
node libs/evaluation/run.mjs
node libs/evaluation/run.mjs --stage plan_to_tool
node libs/evaluation/run.mjs --smoke
node libs/evaluation/run.mjs --case realization/render-unsupported/greenhouse
node --test libs/evaluation/test/stage-cases.test.mjs
```

## Case contract

Frontmatter supplies the stable ID, stage, family, provenance, and Result variant metadata. All three sections use fenced SOP. Use `# empty` for an empty block.

- **Context** supplies case-local knowledge records, graph facts, session facts, templates, and policies.
- **Request** supplies the remaining input circuit. Optional `inputOrder` lists both sections' ordinary circuit wire IDs in their original invocation order. Knowledge store facts are loaded separately.
- **Result** contains one or more numbered variants. The runner validates every variant against the installed stage output signature and SOP schema. One variant must match the whole public output circuit, including output cardinality, typed values, and reference topology. Stable input references retain their literal addresses. Expected output addresses can be renamed consistently.
- **Exact** variants enumerate the expected slots. **Pattern** variants may omit slots when the authored legacy fixture asserted only part of a wire. Present slots still require valid schema kinds, cardinalities and reference targets. Optional absence assertions forbid specified optional slots in the matched wire. A variant that names a stage-internal wire must declare its ID and type up front. The runner validates the expected reference against that declaration before execution and checks the internal wire on a match.

The closed capital goal fixture accepts the index and direct graph methods as two complete variants. Both preserve the same requested subject and relation. A variant can accept an equivalent result without weakening other requirements. The same expected circuits can evaluate a replacement implementation using the `stageStrategies` option on `createStageRunner` or `runStageCorpus`. Each receipt identifies its strategy and reports the status, output count, waves, and firings. The summary counts exact and pattern variants. Smoke mode runs the first file in each stage and family in sorted order and records the full, eligible, and tested denominators.

## Admissibility

Set `resultPolicy: "constraints"` to evaluate an open set of outputs. Put a required SOP graph under `### Required`. Its typed wires and fixed role bindings must jointly match a subgraph of the public output. Optional `### Forbidden` declares a forbidden subgraph. An output that contains all required bindings and contains no forbidden match may pass with additional schema-valid outputs. The required pattern must constrain at least one slot.

Optional `### Signal N` SOP subgraphs record named indicators in the receipt. For example, a fixture can look for preference evidence, context support, or an explicit assumption wire whenever the installed stage exports that evidence. Signals are binary observations of the output circuit. The receipt lists actual witness wire IDs for matching signals and mandatory or forbidden patterns. Signals have no score weight. They do not measure latent assumptions or rank unexpressed reasoning. The runner also reports whether any numbered example matched. Exact and pattern examples are schema-checked but do not gate admissibility.

The closed capital goal requires the goal and relation binding. Its examples demonstrate two admissible strategies and record separate method indicators. The conformance test also omits the graph-method example and checks that the registered graph strategy still passes.

## Provenance

Linked cases can declare `scenario`, one-based `step`, and `predecessor`. The loader checks continuity across stage directories. These links record fixture lineage. Each stage case still runs on its independently declared Context and Request.

A source beginning with `eval/stages/` preserves an existing authored test and its ID. Synthetic cases identify their construction or seed. These stage receipts measure typed transformations under controlled input, separate from end-to-end reader or answer coverage.

The high-stage generator migrates the existing authored expected circuits without observing the runtime. Its added boundary cases vary directive witness custody, geometry, and policy. Its arithmetic lowering cases vary ordered operators and graph structure, including sharing, disconnected subgraphs, registration order, and root selection. Their expected tool circuits come from the input graph and its declared operations. The realization matrix tests exact interpolation across template structures and literal data with line breaks, combining marks, right-to-left text, placeholders, and other punctuation. It also checks the stage contract for blank replies.
