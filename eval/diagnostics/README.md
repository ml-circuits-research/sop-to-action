# Parser differential replay

Run from the repository root.

```sh
node eval/diagnostics/parser-differential.mjs
node eval/diagnostics/parser-differential.mjs --json
node eval/diagnostics/parser-differential.mjs --fresh
```

The default replays six frozen syntax inputs offline. Each pair uses the same English text, a fresh session, decision-table strategy, memory catalog, and seed 101. The HMM output is the observed parser input. The spaCy output is the reference for these three cases, with explicit assertions for the expected auxiliary, subject, and action. The archive records the upstream revision and reference model in the script. Replay uses the checked-out downstream code and knowledge.

The assertions check the question kind and semantic action alongside a narrow answer check for the requested fact. The elephant case shows a changed core answer. Both penguin-flight replies contain the correct negative fact, although the HMM route produces irrelevant definitions. The penguin-swimming case is a control with the same answer and route.

`--json` adds syntax roles, question and intent fields, entities, plan steps and rewrites, findings with source wire IDs, and the decision-table operation trace. These observations can guide follow-up investigations. The experiment varies syntax input only. Independent attribution to knowledge, planning, strategy, or tools remains unknown.

`--fresh` also runs the currently installed HMM and spaCy parsers against the same inputs. It reports whether their SOP circuits match the archive, changed, or are unavailable. Changed parses are replayed through the same pipeline. The archived assertions still govern the command's exit status.

## Task stage contracts

```sh
node eval/diagnostics/stage-contract.mjs
node eval/diagnostics/stage-contract.mjs --strict
```

This offline probe replays a date extraction request with one explicit date and a second request with no date in the supplied text. The reference comes from reading the two payloads. The probe checks the requested intent and extraction type, goal and artifact type, a goal-linked registered provider whose declared capability tags satisfy the task, the tool's findings, and the final reply. Any eligible provider can pass.

[Stored observations](stage-contract.observed.json) include the actual intent, goal, step and finding wires, the operation summaries, and the reply. The date-present case passes through the final reply. In the date-absent case, the extractor reports no dates and emits no extraction finding. The first mismatch is the reply, which offers unrelated facts instead of describing the missing date. This identifies the first boundary whose output fails its contract. The specific cause within the reply path needs a separate intervention. The source-evidence control concerns the supplied payload and makes no claim about catalog coverage.

The default command prints a fresh JSON report. `--strict` exits nonzero on any mismatch, including the recorded date-absent reply mismatch.
