# Offline graph rule induction

Run from the repository root.

```sh
node tools/induce-graph-rules.mjs eval/fixtures/rule-induction/syntax-to-action.sop
node tools/induce-graph-rules.mjs eval/fixtures/rule-induction/request-to-requirement.sop --json
node --test test/rule-induction.test.mjs
```

Each pack supplies one task and the input and output signatures for a rule.
The signatures name roles, SOP fact types and scalar fields. Input fields can
include `id` and `count.<field>`, which use the graph matcher’s ID and
cardinality selectors. A signature's repeated `guard` slots mark which fields
the search may constrain to a literal. Each example names the exact input
facts and its single expected output for a positive case. Bindings identify
the matching facts for every role on positive training examples. Negative
examples and held-out examples can omit role bindings. The tool validates all
annotation types and slots against the closed
[induction schema](../../../tools/rule-induction.schema.sop).

The fixed inference bias uses equality for annotated input columns that vary
across positive training cases and have identical value sequences. It can copy
an input column into a same-valued output, or emit a constant non-reference
output. Reference outputs copy matched IDs or other input values. The search
enumerates those output choices and subsets of invariant candidate guards.
For each output mapping, it retains the inclusion-minimal guard sets that
match every training case. Multiple surviving hypotheses are reported as
ambiguous. Held-out cases score those hypotheses without selecting among them.
An incidental correlation across examples can become a join. The JSON report
shows each inferred join and the held-out results for review.

Scoring uses the repository's graph engine and compares the whole emitted fact
with the expected fact, ignoring its generated ID. The CLI prints an executable
`graph.rule` when the hypothesis is unique and passes supplied held-out replay.
With `--json`, it reports alternatives, sample counts, generated and passing
candidate counts, replay results and measured milliseconds. It writes no files.
The importable API is `induceGraphRules(packSop)`.

| Boundary | Train positive / negative | Held-out positive / negative | Executed candidates | Measured induction and replay |
| --- | ---: | ---: | ---: | ---: |
| Syntax clause and nominal to action | 2 / 4 | 1 / 1 | 16 | 10.6 ms |
| Request and service to provider requirement | 2 / 1 | 1 / 2 | 2 | 16.1 ms |

Both fixtures retain one hypothesis that passes all supplied examples. The
first uses a distractor nominal to challenge the reference join. The second
requires copying a format value absent from training and checks a mismatched
action and absent service. Timings are illustrative single local runs and
exclude interpreter startup and module loading.

The examples are typed graph fragments. The author supplies types, role
alignment, output fields, and the candidate guard fields. The tool searches
up to 1,024 candidates and emits one fresh fact per firing. Its hypothesis
space uses conjunctions with scalar equality or literal guards, constant
non-reference values and input copies. Syntax parsing, discovery of roles from
raw text, list-valued output, disjunction, graph updates and cross-rule search
are outside that hypothesis space. Replay on the supplied examples establishes
those case outcomes. Interactions with other graph rules and schemas depend on
the production boundary where a candidate is installed.
