# Wire runtime

The runtime validates input from the sibling `soplang-nlu` reader and carries the admitted syntax into a sequence of executable stages. The stages declare input types, output types, dependencies, and interpreter entries in SOP. The host loads the declared worlds, checks the stage program, runs it, and returns the single `chat.reply`. [Runtime entry](../src/runtime/program.mjs) · [Stage program](../knowledge/stages/program.sop)

| Boundary | Effect |
| --- | --- |
| Admission | Normalize configured forms of the input and validate the admitted `syntax.*` wires. |
| Syntax to plan | Join a supported interrogative clause and nominal with a declared lookup relation. Retain the source clause in the goal. |
| Plan refinement | Apply the configured method to produce a typed lookup step with the label, relation, and result limit. |
| Plan to tool | Create a lookup invocation bound to that step. |
| Tool execution | Query the chosen store and publish the result and eligible source record wires. |
| Result to reply | Select a CNL template for the typed outcome, including the fallback when no plan exists. |
| Realization | Render the template from its bound data and emit `chat.reply`. |

Stage settings and lexical and method declarations live under [`knowledge/preferences/defaults/`](../knowledge/preferences/defaults/). The English reply patterns live in [`knowledge/cnl/`](../knowledge/cnl/), and the [closed schemas](../knowledge/schema/) define the wire fields and reference types. Native semantics implement indexed lookup and template rendering. SOP graph rules supply request and template selection.

## Execution and inspection

The graph matcher binds variables against typed wires, applies guards, and publishes the declared effects. The scheduler executes ready nodes against one circuit revision, validates their proposed changes, and commits a wave before exposing its outputs to subsequent work. Its execution records can be checked independently with the proof checker. [Graph matcher](../src/core/graph-rules.mjs) · [Scheduler](../src/core/wave-executor.mjs) · [Proof checker](../src/core/wave-proof.mjs)

To localize a failed question, compare admitted syntax against the planned label and relation, then inspect `tool.result` and its evidence references. A successful execution trace establishes what ran and what was delivered. Correctness depends on whether the question was interpreted correctly and whether its selected source supports the answer.

## Extending a capability

Use an independent conversation to identify the first boundary that loses the requested action or its arguments. Record an expected output circuit and a contrasting input that must stay unmatched. Add a source assertion, a rule or a preference in the owning stage, then replay that boundary and a fresh example with different entities. A new native primitive needs a typed invocation, input and output contracts, evidence wires, and a test through the same scheduler. CNL wording belongs to template wires.

The common interpreter is implemented in Node. Its present planning vocabulary has one lookup method. A second interpreter could implement the same stage contract and replay the saved input/output circuits. The current distribution contains a single interpreter. Session-scoped preferences, learning new rules and conflict-driven revisions of dialogue plans are open work.

The [circuit transformation contracts](circuit-transformations.md) define how a goal becomes a connected fragment, how candidate methods should be selected, and how to test a translation independently of the final wording.
