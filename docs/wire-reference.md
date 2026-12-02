# Production wire reference

A SOP declaration has an ID, a type, and named attributes. For example, `@call tool.lookup input=$step` declares a lookup request whose `input` refers to the wire `@step`. Atoms are bare tokens, strings are quoted, references start with `$`, and rule variables start with `?`. Repeat an attribute to supply multiple values. IDs and attributes are distinct. Every type below is closed. The validator allows reserved `core.*` metadata and checks references against the circuit and any supplied reference wires. The schema declarations `core.module`, `core.type`, and `core.slot` describe the contracts and sit outside the application inventory. [SOP parser](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/core/sop.mjs) · [Schema validator](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/core/schema-validator.mjs)

Cardinality is per wire. `1` means required once, `0–1` optional once, `1+` required and repeatable, and `0+` optional and repeatable. The type column gives the schema kind or allowed values. The meaning column also describes runtime restrictions where applicable.

## Reader input and upstream syntax

The reader adapter applies local normalization settings before selecting a syntax candidate from the sibling `soplang-nlu` reader. The reader emits the four upstream wire types below. They describe grammar within one message. The planner supplies grounding and meaning. The upstream schema admits all four types and several clause forms. The lookup grounding rules require one interrogative clause and reject circuits containing a relation or coordination. A valid reader circuit can therefore yield an unsupported reply. Original text stays in `turn.input`; reader metadata and captured syntax help locate the boundary where interpretation changed. [Reader adapter](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/nlu/reader.mjs) · [Upstream syntax schema](https://github.com/ml-circuits-research/soplang-nlu/blob/main/schemas/syntax/schema.sop)

The adapter takes the first nonempty candidate that passes its reader-result filter. The production runtime checks the selected circuit against the syntax schema before the planning stages. A live BrainVSS read of “What is Saturn?” produced a copular clause with `Saturn` as its grammatical subject and `What` as its complement. The grounding world handles the question word in either role. The same reader produced a schema-valid imperative for “Summarize this story.” The lookup rules handle interrogatives.

### `nlu.input_replacement`

One regular-expression substitution, applied in declaration order. The normalizer can report the IDs of rules that changed the text. [Installed admission rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/admission/normalization.sop)

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `pattern` | 1 | string | JavaScript regular-expression pattern. |
| `flags` | 1 | atom | Flags passed to the regular expression. |
| `replacement` | 1 | string | JavaScript replacement text. |

### `turn.input`

Original user input. The unsupported-reply path points to this wire.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `text` | 1 | string | User text before reader normalization. |

### `syntax.clause`

A verb with its dependent words and arguments, or a fragment without a verb.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `form` | 1 | `imperative`, `declarative`, `interrogative`, `fragment`, `nonfinite` | Grammatical form. |
| `verb` | 0–1 | string | Main verb. |
| `auxiliary` | 0+ | string | Auxiliary words. |
| `negation` | 0+ | string | Negation words. |
| `subject` | 0–1 | ref to `syntax.nominal` or `syntax.coordination` | Grammatical subject when present. |
| `complement` | 0+ | ref to `syntax.nominal` or `syntax.coordination` | Objects, predicative complements, or independent nominals in a fragment. |
| `modifier` | 0+ | string | Clause modifiers outside nominals and relation markers. |
| `discourse` | 0+ | string | Listener-directed words such as “please.” |
| `ellipsis` | 0–1 | ref to `syntax.clause` | Clause whose verb, auxiliaries, and negation a fragment shares. |

### `syntax.nominal`

A noun and its dependents, or an expression that can stand in a noun's position.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `head` | 1 | string | Head word, name, pronoun, number, or other nominal expression. |
| `dependent` | 0+ | string | Ordered words dependent on the head. |

### `syntax.relation`

A syntactic connection between two wires, optionally marked by prepositions, possessives, or subordinators.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `from` | 1 | ref to `syntax.clause`, `syntax.nominal`, or `syntax.coordination` | Starting wire. |
| `to` | 1 | ref to `syntax.clause`, `syntax.nominal`, or `syntax.coordination` | Ending wire. |
| `marker` | 0+ | string | Marking words, such as “in” or infinitival “to.” |
| `negation` | 0+ | string | Negation words attached to the relation. |
| `attachment` | 0–1 | `ambiguous` | Clause-level relation whose precise attachment is unresolved. |

### `syntax.coordination`

Parallel syntactic wires joined by conjunctions.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `conjunct` | 1+ | ref to `syntax.clause`, `syntax.nominal`, or `syntax.relation` | Participating wires. |
| `conjunction` | 0+ | string | Joining words. |

## Planning

The active program grounds supported interrogatives and paired imperatives with or without a supported explicit criterion. Refinement selects a method for the goal, then emits one lookup step or two ordered steps with a join. Lowering emits one invocation per step. [Planning schema](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/schema/planning/plan.sop) · [Worked trace](architecture.md)

### `ground.lexeme`

A stage default giving a question word its lookup relation. Installed examples map `what` and `who` to `description`, and `where` to `coordinates`.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `word` | 1 | string | Matchable question word. |
| `relation` | 1 | atom | Lookup relation. |

### `ground.pair_lexeme`

Declares a binary imperative as a request for two lookups of the same relation. Grounding checks the syntax shape and preserves source order.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `verb` | 1 | string | Normalized imperative verb. |
| `form` | 1 | atom | Coordination or marked relation. |
| `join` | 1 | string | Normalized joining word for that form. |
| `relation` | 1 | atom | Relation requested for each operand. |

### `ground.criterion`

A declarative binding from a syntactic property phrase to a planning relation.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `marker` | 1 | string | Normalized syntactic relation marker. |
| `word` | 1 | string | Head of the criterion nominal. |
| `relation` | 1 | atom | Lookup method scope. |

### `plan.goal`

Grounded request for a relation and label, attributed to the originating clause.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `syntax.clause` | Clause used to ground the request. |
| `relation` | 1 | atom | Requested lookup relation. |
| `label` | 1 | string | Label formed from the nominal's dependents and head. |
| `right_label` | 0–1 | string | When present, the second lookup label. The first operand is in `label`. |
| `criterion` | 0–1 | atom | Explicit categorical comparison property, when requested. |

### `plan.method`

A reusable method declaration. An explicit categorical criterion requires a unique scoped graph method. For flat record lookups the rules select a single method. They first consider methods with the same relation, then fall back to methods with no relation when there is no scoped match. The chosen tier must contain exactly one eligible method. A tie in the scoped tier blocks fallback.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `operation` | 1 | atom | Operation offered by the method. Active operations are `lookup` and `graph_lookup`. |
| `limit` | 1 | integer 1–99 | Maximum retained lookup evidence records. |
| `relation` | 0–1 | atom | Relation scope for method eligibility. Omit for the fallback tier. |
| `predicate` | 0–1 | string | Full IRI of the outgoing graph predicate. |
| `subject_namespace` | 0–1 | string | Namespace in which the graph subject must resolve uniquely. |

### `plan.selection`

Internal evidence for the unique method selection. Both unary and binary expansion consume the same choice as a premise.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `goal` | 1 | ref to `plan.goal` | Goal to expand. |
| `method` | 1 | ref to `plan.method` | Winning declared method. |

### `plan.pair`

Declares an ordered join across two lookups. Plan identity, including the distinction between two identical labels, is preserved through step references.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `goal` | 1 | ref to `plan.goal` | Originating goal. |
| `left` | 1 | ref to `plan.step` | Step for the first operand. |
| `right` | 1 | ref to `plan.step` | Step for the second operand. |
| `criterion` | 0–1 | atom | Explicit categorical comparison property, when requested. |

### `plan.step`

A bound operation ready to lower into a typed invocation. Method and goal references preserve the refinement decision.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `goal` | 1 | ref to `plan.goal` | Grounded goal being implemented. |
| `method` | 1 | ref to `plan.method` | Selected method. |
| `operation` | 1 | atom | Operation to lower. Lowering supports `lookup` and `graph_lookup`. |
| `label` | 1 | string | Label passed to lookup. |
| `relation` | 1 | atom | Relation passed to lookup. |
| `limit` | 1 | integer 1–99 | Evidence bound copied from the selected method. |
| `predicate` | 0–1 | string | Full IRI of the outgoing graph predicate. |
| `subject_namespace` | 0–1 | string | Namespace in which the graph subject must resolve uniquely. |

## Knowledge and source evidence

The knowledge schemas cover flat facts, graph assertions, and names. Their `source` fields identify source releases, and `source_id` records external identity rather than a circuit reference. The source catalogs provide attribution, license, revision and source hashes. [Knowledge packs and provenance](knowledge.md)

### `kb.record`

Source-oriented fact returned by normalized exact-label lookup and referenced by the result.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `label` | 1 | string | Display label. |
| `relation` | 1 | atom | Field such as `description` or `coordinates`. |
| `value` | 1 | string | Source-derived scalar text. |
| `source` | 1 | atom | Release key. |
| `source_id` | 1 | string | Release-specific source record identifier. |

### `kb.edge`

Typed graph assertion. Subject, predicate, and object are identifiers, and the portable builder requires IRI forms. The store and graph CLI expose these wires.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `subject` | 1 | string | Start IRI. |
| `predicate` | 1 | string | Relation IRI. |
| `object` | 1 | string | Destination IRI. |
| `source` | 1 | atom | Graph release key. |
| `source_id` | 1 | string | Evidence identifier such as a source row or source IRI. |

### `kb.label`

An English name or alias used to build the graph's normalized label index.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `term` | 1 | string | IRI of the named graph term. |
| `text` | 1 | string | Display name or alias. |
| `source` | 1 | atom | Label release key. |
| `source_id` | 1 | string | Source identifier. The portable builder requires the term IRI here. |
| `preferred` | 0–1 | boolean | The label release identifies this English name as preferred for display. |

## Invocation, result, and rendering

The native primitives execute flat record lookup, graph lookup and template rendering. A factual reply links to its result, which links to the plan step and the matching source records. [Production runtime](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/runtime/program.mjs) · [Template world](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/cnl/answers.sop)

### `tool.lookup`

Activation for the indexed lookup primitive.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `input` | 1 | ref to `plan.step` | Selected lookup step with its arguments. |

### `tool.graph_lookup`

Resolves an exact label in the method's namespace, follows a bounded outgoing predicate and returns its unique object identity with source-edge evidence. A name with multiple candidates produces an ambiguous result before traversal.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `input` | 1 | ref to `plan.step` | Selected graph step and its bounds. |

### `tool.result`

Lookup outcome. The tool reads up to `limit + 1` rows to detect overflow. It returns `ambiguous` when the row limit is exceeded or the selected rows disagree in value. It retains up to `limit` evidence records. Only `found` supplies a value.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `step` | 1 | ref to `plan.step` | Executed step. |
| `status` | 1 | atom | Native lookup emits `found`, `missing`, `ambiguous`, or `unavailable`. |
| `value` | 0–1 | string | Value selected for a `found` result. |
| `label` | 1 | string | Requested label. |
| `relation` | 1 | atom | Requested relation. |
| `evidence` | 0+ | ref to `kb.record` or `kb.edge` | Matching source evidence retained by the invocation. |
| `term` | 0–1 | string | Object IRI from a successful graph lookup; used for identity comparison. |

### `cnl.result_wording`

A declarative phrase for a branch that did not produce a single value.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `status` | 1 | atom | Missing, ambiguous or unavailable result. |
| `text` | 1 | string | English wording for that result. |

### `cnl.result_phrase`

Internal wording projected from one lookup result.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `result` | 1 | ref to `tool.result` | Originating result. |
| `value` | 1 | string | Value or status wording. |

### `cnl.comparison_status`

Internal join of the two results named by the plan, classified before wording is selected. The public comparison inherits these four fields.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `pair` | 1 | ref to `plan.pair` | Originating join. |
| `left_result` | 1 | ref to `tool.result` | Result of the first step. |
| `right_result` | 1 | ref to `tool.result` | Result of the second step. |
| `status` | 1 | atom | Found if both operands were found, incomplete otherwise. |
| `criterion` | 0–1 | atom | Explicit property comparison. |
| `outcome` | 0–1 | atom | Canonical term comparison: SAME, DIFFERENT, or INCOMPLETE. |

### `cnl.comparison`

Joined answer, carrying the ordered values and their sources through realization.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `pair` | 1 | ref to `plan.pair` | Requested join. |
| `status` | 1 | atom | Aggregate outcome, found or incomplete. |
| `left_result` | 1 | ref to `tool.result` | Lookup outcome and provenance for this operand. |
| `left_label` | 1 | string | Lookup label. |
| `left_value` | 1 | string | Description or status wording. |
| `left_status` | 1 | atom | Original lookup outcome. |
| `right_result` | 1 | ref to `tool.result` | Lookup outcome and provenance for this operand. |
| `right_label` | 1 | string | Lookup label. |
| `right_value` | 1 | string | Description or status wording. |
| `right_status` | 1 | atom | Original lookup outcome. |
| `criterion` | 0–1 | atom | Explicit property comparison. |
| `outcome` | 0–1 | atom | Canonical term comparison: SAME, DIFFERENT, or INCOMPLETE. |

### `cnl.template`

Controlled natural language template matched by status. The installed set includes a template for each lookup status and an `unsupported` template for turns without a result.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `status` | 1 | atom | Outcome handled by the template. |
| `scope` | 0–1 | atom | `comparison` selects a template for a joined pair. Unary templates omit scope. |
| `pattern` | 1 | string | Rendered text with optional `{field}` placeholders. Each placeholder reads one value from the source wire. |
| `outcome` | 0–1 | atom | Selects wording for the requested graph comparison outcome. |

### `cnl.render`

Activation for controlled natural language realization. The active rules pass two inputs, a source and a template.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `input` | 1+ | ref | In the active program, a `tool.result`, `cnl.comparison` or `turn.input`, plus a `cnl.template`. |

### `chat.reply`

Delivered text and its immediate provenance. A successful turn produces one reply with nonempty text.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `text` | 1 | string | Rendered reply. |
| `result` | 1 | atom | Outcome copied from the template's `status`. |
| `source` | 1 | ref | In the active program, a `tool.result`, `cnl.comparison` or `turn.input`. |
| `template` | 1 | ref to `cnl.template` | Template used for rendering. |

## Stage program and execution evidence

The stage program names the six boundaries from syntax grounding to realization. Each stage has a rule world, an interface, an input/output signature, and a budget file. The loader checks dependencies and dispatches graph rewrites or registered native operations. The runtime can capture stage input, output, waves, and rule-firing witnesses. A trace includes the stage's rule world, defaults path, and a fingerprint over the stage program, rule world, preferences, and context. [Stage program](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/program.sop) · [Stage loader and executor](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/core/wire-stages.mjs) · [Wave executor](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/core/wave-executor.mjs)

### `wire.stage`

Declares a named stage. The graph requires one root with no predecessors. Other stages declare one or more acyclic predecessor edges. Each edge must join matching schema names and at least one shared wire type.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `name` | 1 | atom | Unique stage name. |
| `entry` | 0–1 | atom | Activation wire type synthesized when the stage has an entry. Graph rewrites use `exec.graph`. |
| `input_schema` | 1 | atom | Incoming boundary schema identifier. |
| `output_schema` | 1 | atom | Outgoing boundary schema identifier. |
| `rule_world` | 1 | atom | File path relative to `knowledge/stages/`, containing rules or bindings. |
| `interface` | 1 | atom | Production uses `graph_rewrite` or `native`. |
| `input_type` | 0+ | atom | Admitted input wire types. |
| `output_type` | 0+ | atom | Stage output wire types. |
| `policy` | 0–1 | atom | Registered activation type for observing unresolved inputs in the generic executor. The installed program leaves it unset. |
| `policy_world` | 0–1 | atom | Rule-world name attached to a policy activation. Requires `policy` and defaults to the stage rule world. |
| `policy_input` | 0+ | atom | Additional wire IDs passed as references to the policy activation. |
| `root` | 0–1 | boolean | Whether this stage starts the dependency graph. |
| `after` | 0+ | atom | Predecessor stage names. |
| `internal_type` | 0+ | atom | Writable working types outside the stage output signature. |
| `consume_type` | 0+ | atom | Types the wave executor allows this stage to retract. |
| `require_output` | 0+ | string | Required output selector or alternatives separated by spaces around an ASCII pipe. |
| `require_on_input` | 0+ | string | `guard => required-output` with the guard evaluated on stage input. |
| `require_on_output` | 0+ | string | `guard => required-output` with the guard evaluated on stage output. |
| `preference_world` | 0–1 | atom | Settings path relative to `knowledge/preferences/`. The production loader expects it. |
| `context_world` | 0+ | atom | Additional facts loaded from paths relative to `knowledge/`. |

Required-output selectors name a declared output type and can test attribute values or use `nonempty.field=true`. They are checked after the stage reaches quiescence.

### `wire.stage_preference`

Static execution budget. The loader requires exactly one matching budget per stage. Settings files can also carry schema-checked inputs such as `plan.method` and `ground.lexeme`. A method's `relation` scopes its applicability to a goal. The planned conversational preference system instead models owner, source, scope, effective interval, turn overrides, and authorized commits. [Installed stage settings](https://github.com/ml-circuits-research/sop-to-action/tree/main/knowledge/preferences/defaults) · [Proposed preference operations](action-tool-design.md)

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `stage` | 1 | atom | Stage name. |
| `max_waves` | 1 | integer ≥1 | Scheduler wave budget. |
| `max_firings` | 1 | integer ≥1 | Scheduler activation budget. The graph interpreter also uses this value for its separate rule-firing budget. |

### `exec.graph`

Executable entry for a graph rewrite. Its input references delimit what the activation sees.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `stage` | 1 | atom | Stage running the activation. |
| `rule_world` | 1 | atom | World providing its rules. |
| `interface` | 0–1 | atom | Interpreter identifier. The loader sets `graph_rewrite` for graph entries. |
| `input` | 0+ | ref | Input wires made available to the interpreter. |
| `output` | 0+ | ref | Optional scheduler output addresses used for dependency tracking. Production graph entries emit outputs through patches. |

### `exec.binding`

Connects an activation type to a native primitive. The type must be an admitted input of the stage and can be bound once there.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `type` | 1 | atom | Invocation wire type. |
| `primitive` | 1 | atom | Registered primitive name. Production binds `tool.lookup` to `indexed_lookup` and `cnl.render` to `render_template`. |

### `exec.receipt`

Scheduler completion evidence. The ID is `receipt.` followed by the activation ID. The scheduler uses it to avoid firing the same activation again. A stage recognizes writes from receipts whose scope names that stage.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `activation` | 1 | atom | Completed activation's wire ID. |
| `operation` | 1 | atom | Completed activation's wire type. |
| `writes` | 0+ | atom | IDs of wires added or rewritten by the activation. |
| `scope` | 0–1 | atom | Scheduler's stage name when provided. |

### `wire.diagnostic`

Unresolved-input observation emitted by the generic scheduler when a blockage-observation policy is active. The installed lookup stages do not declare such a policy.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `stage` | 1 | atom | Stage observing the blockage. |
| `status` | 1 | atom `unresolved` | Observation kind. |
| `node` | 1 | ref | Activation waiting for an input. |
| `expected` | 1 | atom | ID of the missing wire. The absent target is represented as an atom. |

### `graph.rule`

An ordered set of typed selectors with a consequent. Rule declarations live in the stage's rule world. [Rule schema](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/schema/execution/rule.sop) · [Interpreter](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/core/graph-rules.mjs) · [Preflight](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/core/graph-rule-preflight.mjs)

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `stage` | 0–1 | integer ≥0 | Rule stratum within one interpreter invocation. Defaults to zero. |
| `when` | 1+ | string | Positive selectors joined by shared variables. |
| `unless` | 0+ | string | Independent negative guards. Any matching guard blocks the current binding. |
| `emit` | 0+ | string | New wire declarations, or full replacements when addressed with `at`. |
| `update` | 0+ | string | Attribute merge into a matched wire. Requires `at` and preserves its type. |
| `consume` | 0+ | variable | ID of a matched wire to retract. |

A rule needs at least one `emit`, `update`, or `consume`. Selectors omit the leading declaration ID. For example, the lowering rule joins a lookup step ID to the invocation that refers to it.

```sop
@lower.lookup graph.rule when="plan.step id=?step operation=lookup" emit="tool.lookup ref.input=?step"
```

- **Positive joins.** The selector type chooses a wire type. A bare field tests decoded values. Constants compare case-insensitively. A variable binds the decoded value on its first occurrence and compares subsequent bindings exactly. `id` addresses the wire ID. Each repeated selector is joined to the current binding.
- **Virtual fields.** `first.` and `last.` select an end of an ordered attribute. `all.` returns its full ordered list and `rest.` drops the first item. `count.` gives its length, including zero. `fold.` gives lowercase values. `next.` gives the safe-integer successor of a single integer value. `field.var.NAME` reads the attribute named by a bound scalar variable and `count.field.var.NAME` counts its values.
- **Comparisons in the core interpreter.** `matches.` applies a constant JavaScript regular expression with `iu` flags. `capture.` uses such a regex to bind named groups. `different.` tests inequality with a literal or an already bound variable. `adjacent.` takes a quoted pair of variables and binds neighboring values. `before.` compares a scalar with a bound scalar in lexical order. `outside.` checks that a value is absent from a bound list. These operators can address virtual fields, as in `different.id=?goal`.
- **Negative guards.** Each `unless` checks the circuit snapshot at the start of its numeric stratum with the positive binding. Wires emitted in the same stratum can feed later positive matches. They do not enter the negative snapshot.
- **Outputs.** `ref.field` writes one reference, `refs.field` expands an ordered list into references, `string.field` forces a string, and repeated `words.field` joins scalar or list parts with spaces. A plain field writes a scalar, with explicit literal token kinds preserved and variable scalars encoded by the emitter. `as=?name` binds a generated ID for references elsewhere in the same firing. `at` addresses an already matched ID. Each output accepts at most one of these address fields. Replacements and consumption require a matched witness.
- **Preflight and execution.** Read patterns must use declared input, internal, or output types. Writes must use declared internal or output types. Statically named fields must be allowed by the closed schema. Dynamically selected fields resolve at runtime. The wave executor enforces the stage write and retraction signature, and the stage validates its typed inputs, outputs, and references. Rules run under the firing budget. Firings record rule IDs, matched wire IDs, and produced and consumed wires for replay.

## Static action design

The action design declares 33 operation signatures, with proposed plans, artifacts, bindings, providers, and permits. Its static examples exercise design contracts. The production loader registers flat record lookup, graph lookup and template rendering, with graph rules for the surrounding translations. [Action tool design](action-tool-design.md) · [Design operation signatures](action-tools/operations.sop)
