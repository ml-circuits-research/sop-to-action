---
title: Olivaw
---

# Olivaw

Olivaw turns a supported English question into a circuit of typed SOP Lang wires. A factual question can retrieve one sourced value. A bare comparison can retrieve two descriptions independently and join the results in the requested order. An explicit categorical comparison can compare two sourced graph values by country or birthplace. Each intermediate circuit gives you a place to check the compiler before judging the dialogue.

The [rewrite guide](rewrite-phases.md#logical-boundaries-a1a7) maps A1 through A7 to the responsible libraries and separately describes the twelve installed demo phases. The [refactoring plan](https://github.com/ml-circuits-research/sop-to-action/blob/main/refactory_plan.md) records the proposed architecture beyond the shipping system.

The [current handoff](https://github.com/ml-circuits-research/sop-to-action/blob/main/statusandplans.md) records what was implemented, what remains stage-local, the latest circuit and SQLite counts, known test limits, and the next measured experiments. The native A4 library now composes advisory SOP creative paths; its `authority=none` output is separate from the installed demo story route. Strict and metaphorical reply modes remain an isolated A7 experiment, with factual uncertainty preserved in both. [Native creative planning](rewrite-phases.md#native-a4-plan-refinement) · [Mode experiment](rewrite-phases.md#native-a7-realization)

Follow a conversation about Portugal's capital and currency to see which stage explains an unresolved meaning, a session-memory read, or a missing capability. The native A2 replay covers 631 historical conversations and another 400 external cases from official benchmarks. [Results by source and boundary](semantic-stage.md#a2-on-published-benchmark-inputs) [Stage responsibilities and semantic evaluation](semantic-stage.md#what-each-stage-can-explain)

The native planning suites can run without the demo. A3 checks goal and constraint continuity across 108 A2 inputs. A4 checks refinement of those same 108 handoffs and 14 additional SQLite controls. On the original official sample, A4 retained 47 provisional subgoals and left all 193 obligations pending. In the controls, five obligations yielded a scoped graph read. [A3 continuity](rewrite-phases.md#native-a3-goal-formation) · [A4 refinement and coverage](rewrite-phases.md#native-a4-plan-refinement)

The [test location guide](https://github.com/ml-circuits-research/sop-to-action/blob/main/test/README.md) maps library suites, stage cases and composed runtime regressions to their commands.

For an end-to-end example, follow an English request to summarize a pasted passage through a shared semantic directive, its sentence-count constraint, tool results and the actual chat reply. The same source contract also supplies wording edits. [Validating supplied text stage by stage](supplied-text.md)

The [supplied editing audit](source-edit-audit.md) measures where natural editing requests with attached text stop in the current circuit.

Presentation constraints now have a shared contract across factual lookup, arithmetic and literal text results. [Answer obligations and boundary checks](answer-obligations.md)

A tentative surface relation preserves the parser owner while testing another reading against original occurrences. Exact lexical projection retains complete source-backed arguments. [Surface roles and component validation](surface-roles.md)

Expression parsing now has separate neutral analysis, source/tree validation and SOP arithmetic compilation. [Source-backed expression circuits](expression-circuits.md)

Imperative arithmetic and literal counting share source-owned argument roles, independent layout checks and validated tool input order. [Source-backed action arguments](action-application.md)

Quoted-data ownership now has shared field and structural proofs for count, repeat and reverse. Its independent evaluation records the admission regressions measured before source-first analysis. [Quoted-data ownership and measured limits](literal-ownership.md)

The twelve-stage runtime scans quote boundaries before semantic interpretation. Declared SOP forms can ground quoted Repeat, Reverse and Count with a supported presentation suffix, including turns with an empty reader result. [Source regions and verification](source-regions.md) · [Worked presentation trace](architecture.md#format-a-quoted-action-without-reader-syntax)

The ordered reshape tool copies source payload into bullet lines or a paragraph, with exact input and output ranges for every unit. [Reshape contracts and measured transfer](reshape.md)

The semantic stage records which words belong together, which references can be resolved, and what survives into the next turn. One replay follows “its” from a precise source span to Uruguay and a separate capital lookup. Another follows the same object into an email and then a revision. [Semantic evidence, constraints, and context](semantic-stage.md) · [Rule compression and experiments](rule-experiments.md#object-port-factoring-result)

The same pipeline can also compile a bounded arithmetic expression into ordered operations, calculate differences or a conditional continuation for an explicit sample sequence, transform a supplied text span, and extract a sentence-bounded summary from a passage included in the request. The evaluation page shows how these methods performed on real benchmark turns. [Measured benchmark iteration](evaluation.md#computational-tasks-on-the-conversation-benchmark) · [Supplied-passage example](architecture.md#extract-a-summary-from-a-supplied-passage)

Olivaw can also draft a short request from an addressee and an explicitly stated object, preserving grounded qualifiers such as “of the invoice for January”. A formal request email or letter can select a layout backed by the requested tone. [Trace the document plan](architecture.md#draft-a-document-from-source-material)

A delivered story can be revised across consecutive turns. The trace identifies the exact previous artifact and the source sentences retained in a shorter version. [Follow a revision](architecture.md#revise-a-delivered-text)

For supplied-passage editing, the trace records which rule licenses each replacement and which original characters it covers. [Worked editing trace](architecture.md#edit-wording-in-a-supplied-passage)

A singular property question can also select a named graph relation and render its evidence in controlled English. Follow “What is the capital of Portugal?” from syntax through the Wikidata edge to the three template fields. [Worked CNL example](architecture.md#from-a-capital-question-to-controlled-english)

For two simple assertions, the trace can show the subject, predicate and polarity comparisons behind a conditional contradiction finding. [Worked claim comparison](architecture.md#check-two-assertions-for-direct-opposition)

The independent WildChat information panel measures the effect of required semantic evidence with controlled facts and with the installed SQLite pack. [Results and limits](evaluation.md#context-witnesses-on-independent-requests)

Before planning, the semantic stage can bind “its” to a previously described topic, including after intervening turns that leave the topic intact. Within one turn it can also preserve several possible antecedents, each with its original word position and grammatical role. Named sessions can retain their eligible frames in SQLite. [Follow a reference through the circuit](architecture.md#resolve-a-reference-before-planning) · [Conversation history](rewrite-phases.md#conversation-history-and-active-context)

Grounding a property question in dialogue can use exact graph evidence to support an open antecedent and retain competing candidates. [Reference evidence and its limits](relation-evidence.md)

Use the [wire reference](wire-reference.md) alongside the trace. It lists every production wire type, its fields, cardinality, reference targets and the interpreter that uses it.

| Step | What to inspect | How to check it |
| --- | --- | --- |
| 1. Install the knowledge | Sources, licenses, schema validation, SQLite and in-memory fixtures | Look up a record and follow an identified graph edge. [Knowledge guide](knowledge.md) |
| 2. Trace a turn | The reader, goal, plan, invocation, evidence and English reply for one question | Run the Saturn example and inspect the fired rules in the debugger. [Worked trace](architecture.md) |
| 3. Test a translation | Read a production SOP rule and the typed input and output contracts for its stage | Replay a Markdown case or compare available strategies on the same case. [Rewrite phases](rewrite-phases.md) · [Transformation contracts](circuit-transformations.md) |
| 4. Inspect measured rule experiments | Guard induction, output-field induction, and installed object-port factoring | [Measured results](rule-experiments.md) |
| 5. Measure progress | Stage tests, a repeatable dialogue sample, observable reply checks and unscored turns | Locate the first incorrect boundary, then replay through the delivered reply. [Evaluation](evaluation.md) |

The [intermediate circuit size report](circuit-size.md) measures the request, catalog and working circuit separately and traces the size of three linked examples.

The [layer coverage inventory](layer-coverage.md) lists every installed rule and binding, its source and the intermediate cases where it fired. The [reserved conversation measurement](evaluation.md#transfer-on-a-reserved-wildchat-sample) reports how often unseen turns produced a nonempty circuit at each boundary. These figures answer different questions.

A short fiction request can now select a character through a declared role or a graph property, search a world of actions, replay their effects and render verified events. [Worked story](architecture.md#from-a-fiction-request-to-an-event-sequence) · [Measured limits on real requests](evaluation/fiction.md)

A sentence budget can also constrain a description drawn verbatim from an indexed record. [Worked factual example](architecture.md#reusing-the-bound-for-a-factual-description) · [Independent evaluation](evaluation.md#source-backed-output-with-a-sentence-count)

When shortening an addressed draft, the extractor can retain an exact recipient header without spending a body-sentence slot. Composed requests can also retain a verified sentence expressing the act and its object through successive revisions. [Two-turn circuit trace](semantic-stage.md#what-crosses-a-turn-boundary) · [Measured revision quality](evaluation.md#preserving-document-obligations-across-revisions)
