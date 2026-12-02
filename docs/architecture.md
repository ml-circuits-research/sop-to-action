# Follow a question through the wire runtime

With the portable database installed, run this command from the repository root.

```sh
npm run chat -- --db knowledge/data/browser.sqlite --once "What is Saturn?" --debug
```

In a measured run BrainVSS admitted one candidate. The final reply was “Saturn is the sixth planet from the Sun in the Solar System.” The trace shows exactly where those words came from.

| Boundary | Evidence in the trace |
| --- | --- |
| Reader → syntax | Two `syntax.nominal` wires have heads `What` and `Saturn`. One interrogative `syntax.clause` binds Saturn as subject and What as complement. |
| Syntax → goal | `ground.complement` matches the clause and the declared interrogative lexeme. It emits one `plan.goal` with the clause reference, label `Saturn` and relation `description`. |
| Goal → refined plan | The configured fallback lookup method supplies operation `lookup` and limit 8. One `plan.step` references the goal and method. |
| Plan → invocation | `lower.lookup` emits a `tool.lookup` referencing that step. |
| Invocation → sourced result | The indexed lookup emits a `tool.result` with status `found` plus the evidence wire `simplewiki.802.description`. The result references both the step and the record. |
| Result → reply circuit | `reply.result` emits a `cnl.render` that references the result and the selected template. |
| Reply circuit → English | The rendering primitive binds the template to the evidence-backed value. One `chat.reply` retains the result and template references. |

In the interactive CLI, `/debug` explains the **last completed user turn**. Each stage shows its program and defaults, fired rules or operations, and emitted wires. Use `/debug full` for its full input circuit. [CLI guide](https://github.com/ml-circuits-research/sop-to-action/blob/main/demo-chat/README.md)

## Follow two independent branches

Run `npm run chat -- --once "Compare Saturn and Jupiter." --debug` with the portable database. In the measured run, `ground.pair_coordination` emitted one description goal. Refinement selected one method and emitted two steps and their ordered `plan.pair`. Lowering produced two invocations. Execution returned the Saturn record `simplewiki.802.description` and the Jupiter record `simplewiki.408.description`. The render input then pointed to a single `cnl.comparison` with both result references. Changing the question to ask for comparison by mass is outside this method's declared scope. [Compilation and joins](circuit-transformations.md)

## Compare a named graph property

Run `npm run chat -- --once "Compare Eiffel Tower and Mount Fuji by country." --debug` against the portable pack. The criterion selects a scoped method for P17. Refinement passes that predicate and the subject namespace to both steps. Each `tool.graph_lookup` resolves one subject and returns a `tool.result` with a canonical object IRI and a `kb.edge` source reference. The final comparison binds those results in order and emits DIFFERENT for France and Japan. With Courboin and Cheveuges it emits SAME for France. Two ambiguous subject labels, as in Paris and Rome, yield INCOMPLETE.

Birthplace uses another method declaration with P19 and the same interpreter. Replies reflect the assertions in the installed snapshot. The current graph projection carries neither statement qualifiers nor dates, and its objects are entity identifiers. Numeric magnitudes and time-qualified comparisons require additional contracts. [Wire contracts](wire-reference.md) · [Stage and dialogue evaluation](evaluation.md)

## Follow a calculation

Run `npm run chat -- --once "What is (12+8)*3-4? Answer with only the number." --debug full`. The reader can lose punctuation in its nominal heads. A rewrite joins the admitted request with its bounded expression span in the original turn and emits a typed parser activation. The parser consumes the complete expression and publishes the ordered expression tree as SOP wires. Refinement binds the root. Lowering allocates value slots and tool activations; a parent can run once its operands are ready. The root value here is 56. The arithmetic template renders the result.

A stage may load several rule modules. A rule can also schedule a declared native primitive within that stage. The debugger shows the paths alongside the actual firings. Source spans, operands, final values and unsupported forms are independently testable. For numeric sequence questions, extrapolation beyond the supplied observations requires a stated model assumption. For literal text tasks, the action acts on a bound source string. [Wire contracts](wire-reference.md) · [Benchmark evidence](evaluation.md#computational-tasks-on-the-conversation-benchmark)

## Who owns each part

The [wire reference](wire-reference.md) lists the contract for each type in the trace, including rule guards, method declarations and template bindings.

The sibling `soplang-nlu` reader produces the four upstream syntax types. This project owns the local data, plan, execution and dialogue schemas. Production loads the knowledge packs built here. The stage declarations bind each input and output contract to an interpreter and its SOP worlds. Lookup and template rendering are native operations. The remaining translation stages execute graph rules. [Schemas and ownership](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/schema/README.md) · [Stage declarations](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/program.sop) · [Stage defaults](https://github.com/ml-circuits-research/sop-to-action/tree/main/knowledge/preferences/defaults) · [CNL templates](https://github.com/ml-circuits-research/sop-to-action/tree/main/knowledge/cnl)

The Node scheduler executes ready nodes against the same circuit revision, checks their changes and commits a wave. The stage budget limits work and the proof checker can replay execution evidence. The executor supports a declared repair policy for blocked work. The installed chat plan currently performs indexed lookup. [Runtime](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/runtime/program.mjs) · [Scheduler](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/core/wave-executor.mjs) · [Proof checker](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/core/wave-proof.mjs) · [Repair and method selection](circuit-transformations.md)

## Find the first divergence

If a question produces no goal, inspect the admitted clause, interrogative binding and syntax rules. If a step exists but lookup returns `missing`, inspect its normalized label and relation in the selected database. If multiple values or a truncated candidate set produce `ambiguous`, inspect the candidate records. An unavailable index produces `unavailable` on an otherwise planned lookup. Fallback replies can also make it to `chat.reply`. Use the expected circuit at each boundary to distinguish successful delivery from fulfilling the request. [Evaluation](evaluation.md)

## From a capital question to controlled English

Run `npm run chat -- --once "What is the capital of Portugal?" --debug` with the portable pack. BrainVSS supplies an interrogative clause with “What” in complement position and “capital” as subject. An `of` relation connects “capital” to “Portugal”. The property grounding rules retain the relation as evidence on the goal. Refinement selects the method that reads the capital predicate. The indexed graph returns the triple `Q45 → P36 → Q597`, and its English object label is “Lisbon”.

The following abbreviated circuit uses short IDs for readability. The statement points to the sourced tool result. Its property name comes from the grammatical property noun.

```sop
@statement cnl.property_statement result=$result attribute="capital" entity="Portugal" value="Lisbon"
@template.property_statement cnl.template scope=property_statement status=found
  pattern="The {attribute} of {entity} is {value}."
@render cnl.render input=$statement input=$template.property_statement
```

The installed production rule creates that final activation.

```sop
@property.render graph.rule stage=1
  when="cnl.property_statement id=?statement"
  when="cnl.template id=?template scope=property_statement status=found"
  emit="cnl.render ref.input=?statement ref.input=?template"
```

Realization delivers “The capital of Portugal is Lisbon.” The same stages answer “What is the country of Mount Fuji?” with “The country of Mount Fuji is Japan.” A lookup with multiple matching entities or conflicting object values has no unique value to assert. In the installed pack “What is the capital of France?” currently triggers clarification because several entity IDs match “France”. A temporal qualifier needs its own evidence and grounding. The question “What was the capital of Portugal in 1200?” is outside the supported property frame. [Grounding](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/property.sop) · [CNL production rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/result-to-reply/property.sop) · [Template](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/cnl/answers.sop)

### Template selection and composition

The current program loads 25 `cnl.template` wires. Five handle general outcomes, five handle comparisons, four cover arithmetic, seven cover sequences, three cover literal text transformations, and one renders a sourced property statement. Three additional `cnl.result_wording` wires supply phrases for unsuccessful comparison operands. Eight templates have fixed text. The most detailed take seven distinct fields. Template fields are data references resolved by the message circuit and interpolated from its selected source.

Each installed scope, status and outcome combination has one applicable template. There is no random stylistic selection, recent-template memory or nested template call. For a comparison, the reply circuit obtains each operand's status and wording, joins the two by their plan-step references, and renders the combined message once. For the capital question, it assembles one statement directly from the sourced result and the queried property. A future style choice must preserve the underlying statement and its evidence, respect explicit constraints such as “just the name”, choose exactly one admissible variant and leave a replayable decision in the trace.

## Continuing a factual request

After a singular description or property lookup actually supplies the selected answer, the reply rules can emit a `session.focus` carrying the subject, relation, producing turn number, and result ID. The stage declaration identifies which output types can cross the turn boundary. The session runtime commits the new frame after the full pipeline has delivered one response. A delivered reply with no exported wires clears the previous frame. A thrown error before delivery leaves the last committed state intact. Frames are isolated per session. References within a frame are rebound together; references outside the exported frame are rejected.

In a measured BrainVSS/SQLite conversation, “What is the capital of Iceland?” established the `capital` relation. “And Portugal?” triggered a fresh graph lookup and produced “The capital of Portugal is Lisbon.” “What about Belgium?” then gave “The capital of Belgium is Brussels.” The current fragment supplies the new entity. The preceding turn supplies the property. The value in each reply comes from a new result with its own graph evidence. A missing or ambiguous lookup delivers that status and expires the frame. A separate session starts empty.

Current grounding admits two marked question fragments with a case-bearing nominal and checks their grammatical roles. Quoted instructions, bare noun fragments and extra qualifications fall outside these frames. Capitalization is an imperfect proxy for a name. Dialogue-level pronoun resolution, durable preferences and editing an earlier draft need additional representations. [Export rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/result-to-reply/focus.sop) · [Continuation rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/followup.sop)
