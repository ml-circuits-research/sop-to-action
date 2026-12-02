# Reformatting supplied text

A structural transformation retains the source payload and changes its presentation. The first two forms convert prose sentences into bullet lines and consecutive numbered items into a paragraph. Each preserves payload order and repeated units. A request to simplify the wording adds a separate obligation.

The source and requested shape are SOP values. The planner binds the owning directive, its supplied passage, input unit, output layout and any explicit output count. A selected method produces a typed step. The native semantics of `tool.reshape` segments that step's source and emits the result together with its copied units. Every unit includes its text and UTF-16 ranges in the original input and rendered output. CNL rendering publishes the value of the linked result.

| Boundary | Independent evidence |
| --- | --- |
| Source admission | The reader sees the directive and retains the untouched passage with exact original offsets. |
| Goal binding | The operation, supplied source, format, count and wording constraint all belong to the directive. Negation or an additional unsupported operation leaves it unresolved. |
| Method refinement | The method supports the input unit and output layout. A competing eligible method needs an explicit resolution. |
| Tool lowering | The invocation consumes the selected step and its exact source. |
| Tool execution | Copied unit slices match both source and output, cover every payload and preserve order and repetition. |
| Public reply | The visible text matches the receipt-backed result and fulfills the requested count and format. |

For bullet output, an explicit count constrains the number of source sentences. If the requested count would require merging or discarding payload, the structural method reports a mismatch. For paragraph output, the layout consists of one paragraph regardless of the number of source list items.

Numbered input uses one consistent flat marker style and consecutive indices. Wrapped items, mixed or nested lists, and uncertain sentence boundaries can require a different method. Resource bounds and typed failures allow the planner and evaluator to distinguish unsupported structure from invalid source provenance.

## Stage and chat checks

The production implementation was frozen at `3803a2f` before scoring the independent panel. Five isolated execution cases exercise unit preservation, exact source ranges, count mismatch, crossed source bounds and mixed list markers. Nineteen other cases exercise grounding, preservation constraints, method selection, invocation routing and CNL result selection. Four direct tool tests cover repeated payloads, Unicode, CRLF list separators, decimals, incompatible sources, counts and method metadata. [Execution fixtures](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/stages/reshape-cases.mjs) · [Planning fixtures](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/stages/reshape-planning-cases.mjs)

Through the public CLI, this request delivered both original sentences as separate bullet lines:

```sh
npm run chat -- --debug --once 'Reformat this passage as two bullet points without changing the wording: Close valve 4 before 07:15. Record the pressure in the Briar log.'
```

```text
- Close valve 4 before 07:15.
- Record the pressure in the Briar log.
```

The original 22-turn supplied-text panel improved from **1/14 to 3/14** verified positive deliveries. Both previously unsupported structural cases passed the original wording and format checks. Seven controls passed on both versions, and one further positive remained reader-unscored. Two changed admission geometries required new reader outputs. Reusing the old full-input readings cannot measure that source-admission gain.

## Independent transfer and remaining losses

The later occurrence-bound source-selector iteration improves this same panel to **6/8** delivered positives on its existing syntax and **7/8** after selective source-envelope refresh. Both comparisons retain all five controls. A new independent cross-operation panel delivers 4/11 positives against a 1/11 baseline, with identical saved reads. The publication below records the original reshape release. [Selector integration, additional counterexamples and model provenance](supplied-text.md#what-transferred)

The independent panel froze eight positives and five controls before candidate outputs were inspected. Baseline `19237c0` delivered 0/8 and the new pipeline delivered **1/8**, while controls remained **5/5**. Exact source admission increased from 1/8 to 6/8. Six of the thirteen turn projections changed, so only those turns were read again. All inputs had a usable reading. Direct replay of the old readings still scored 0/8. [Frozen gold, both syntax snapshots, results and reproduction](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/reshape-transfer)

Supplying the correct typed step, source and method directly to tool execution verified **7/8** positives and **2/2** source-shape controls from that panel. One intended prose paragraph contained a hard CRLF break. The sentence-input contract declined it. Source and result offsets were checked against the actual raw turn and reply, including retained duplicate units. The other three end-to-end controls concern request interpretation and are outside this isolated tool boundary.

On the broader saved fixed, WildBench and three WildChat cohorts, 1,368 turn executions retained the same replies and outcomes, with 45 completed required-stage paths. None of those turns changed its admission geometry. The new operation raises coverage on a measured structural family. Broad conversation capability remains limited.
