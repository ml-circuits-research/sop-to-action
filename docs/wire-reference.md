# Production wire reference

A SOP declaration has an ID, a type, and named attributes. For example, `@call tool.lookup input=$step` declares a lookup request whose `input` refers to the wire `@step`. Atoms are bare tokens, strings are quoted, references start with `$`, and rule variables start with `?`. Repeat an attribute to supply multiple values. IDs and attributes are distinct. Every type below is closed. The validator allows reserved `core.*` metadata and checks references against the circuit and any supplied reference wires. The schema declarations `core.module`, `core.type`, and `core.slot` describe the contracts and sit outside the application inventory. [SOP parser](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/core/sop.mjs) · [Schema validator](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/core/schema-validator.mjs)

Cardinality is per wire. `1` means required once, `0–1` optional once, `1+` required and repeatable, and `0+` optional and repeatable. The type column gives the schema kind or allowed values. The meaning column also describes runtime restrictions where applicable.

## Reader input and upstream syntax

The reader adapter applies local normalization settings before selecting a syntax candidate from the sibling `soplang-nlu` reader. The reader emits the four upstream wire types below. They describe grammar within one message. The semantic interpreter links supported references to contextual evidence, and the planner grounds requested operations. The upstream schema admits all four types and several clause forms. Each lookup frame declares its accepted clause forms and attachments. Simple copular descriptions admit no relation, while explicit property questions and about-topic descriptions bind a specific relation. A valid reader circuit can therefore yield an unsupported reply. Original text stays in `turn.input`; reader metadata and captured syntax help locate the boundary where interpretation changed. [Reader adapter](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/nlu/reader.mjs) · [Upstream syntax schema](https://github.com/ml-circuits-research/soplang-nlu/blob/main/schemas/syntax/schema.sop)

The adapter takes the first nonempty candidate that passes its reader-result filter. The production runtime checks the selected circuit against the syntax schema before the planning stages. A live BrainVSS read of “What is Saturn?” produced a copular clause with `Saturn` as its grammatical subject and `What` as its complement. The grounding world handles the question word in either role. For “Summarize this passage:” followed by a supplied passage, the adapter sends only the directive to the reader. The extraction rules then join its syntax to the verified passage.

### `nlu.input_replacement`

One regular-expression substitution, applied in declaration order. The normalizer can report the IDs of rules that changed the text. [Installed admission rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/admission/normalization.sop)

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `pattern` | 1 | string | JavaScript regular-expression pattern. |
| `flags` | 1 | atom | Flags passed to the regular expression. |
| `replacement` | 1 | string | JavaScript replacement text. |

### `nlu.source_envelope`

Declares how the reader separates an opted-in directive from a supplied passage. A recognized directive with a malformed boundary yields no syntax. The adapter parses an admitted directive by itself and preserves admission metadata for replay. [Boundary reader](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/nlu/source-envelope.mjs)

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `purpose` | 1 | atom | Consumer of the envelope. Installed values are `extract`, `edit`, `reshape`, `nominal_operation`, and `document`. |
| `directive_role` | 0–1 | `affirmative_operation` | Allows the shared rules to attest an affirmative imperative or second-person modal instruction over the bounded passage. Edit, extract, reshape, and nominal operations opt in. A layout alone determines source boundaries. |
| `verb` | 1+ | string | Lowercase opening verb that opts into this boundary. |
| `prefix` | 0+ | string | Lowercase phrase of one to four words permitted before the verb, such as `please` or `could you`. |
| `marker_slot` | 0+ | ref to `nlu.marker_slot` | Ordered word slots defining the source marker. |
| `quote_pair` | 0+ | string | Opening and closing characters for an optional whole-body quotation. |
| `legacy_marker` | 0+ | string | Former marker spellings eligible for exact revalidation of a historical raw-span capture. |
| `separator` | 0–1 | string | Inline punctuation delimiter. Specify it when the envelope has no referenced layout policy. |
| `layout` | 0+ | `line`, `question_line` | Optional layout delimiters. The first LF or CRLF can separate the header from the source. `question_line` also permits a terminal question mark before that line break and omits it from the parsed header. Subsequent line breaks stay in the source. |
| `layout_policy` | 0–1 | ref to `nlu.source_layout` | Shared delimiter and address policy. An envelope using it omits both inline `separator` and `layout`. |
| `activation` | 0–1 | `separator` | Reserve the configured opening only when punctuation or a configured layout delimiter is present. An omitted value reserves the opening even when a delimiter is missing. |
| `max_header` | 1 | integer 1–1,024 | Longest directive before the separator, in UTF-16 code units. |
| `family` | 0–1 | atom | Optional group of compatible operations. Edit and reshape share `transform`; each consumer independently proves its operation and constraints. |
| `opener_frame` | 0+ | ref to `nlu.opener_frame` | Alternative sequences after the opening verb that qualify an otherwise valid source boundary. Matching keeps all directive words in the parsed header. |

### `nlu.source_layout`

Shared admission policy for editing and extractive summarization. Layout establishes which substring to parse as the directive and which to preserve as source data.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `separator` | 1 | string | Punctuation followed by one space, tab, LF, or CRLF. Later whitespace remains in the passage. |
| `form` | 0+ | `line`, `question_line` | Optional LF or CRLF separation. The question form omits the terminal question mark and any following horizontal whitespace from the parsed directive. |
| `address` | 0+ | string | Lowercase opening phrase allowed before an envelope verb when a delimiter is present. The phrase remains in the parsed directive. |

### `nlu.opener_frame`

Restricts source admission for broadly used verbs such as “give” and “provide.” The ordered sequence must match at the start of the remaining header immediately after the verb.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `slot` | 1+ | ref to `nlu.marker_slot` | Ordered token classes to match. The classifier proceeds to ordinary syntax analysis after admission. |

### `nlu.marker_slot`

One position in a source-marker grammar. For example, a modifier can admit “exact” or “following” and can be omitted. The containing envelope specifies the order.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `token` | 1+ | string | Accepted lexical alternatives at this position. |
| `optional` | 0–1 | boolean | Allows the entire position to be omitted. |
| `numeric_suffix` | 0+ | string | Lowercase hyphen suffixes that may follow a positive integer from 1 to 99. An empty string permits a bare numeral in the slot. |

### `turn.context`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `number` | 1 | integer ≥1 | Position of the current turn in this session. Successful delivery commits the number. |

### `session.artifact`

The session export rules join the public reply to its producer in the completed turn. The selected context frame supplies a copy with a turn-qualified address. The pair of producing turn and local address identifies evidence in the original trace.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `kind` | 1 | enum | Story, description, paragraph, definition, summary, edited text, email, letter, note, message, announcement or post. |
| `text` | 1 | string | Exact reply delivered to the user. |
| `turn` | 1 | positive integer | Producing turn number in this session. |
| `reply_id` | 1 | string | Address of the producing public reply. |
| `evidence_id` | 1 | string | Address of the result that supports that reply. |
| `required_count` | 0–1 | integer ≥1 | Number of carried required units for this artifact. |

### `session.required_unit`

An exact unit carried with an artifact and required in a successful revision. The original rendering evidence remains addressable by its producing turn and local address. An addressed document with a supplied body carries its verified address header as structure. The initial render inserts the admitted body verbatim, and extraction draws its body sentences from that text.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `artifact` | 1 | ref to `session.artifact` | Artifact containing the unit. |
| `role` | 1 | atom | Semantic role of the unit. |
| `predicate` | 1 | atom | Grounded act or relationship. |
| `argument` | 1 | string | Exact role argument approved by the plan. |
| `budget` | 1 | `sentence`, `structural` | Required unit's explicit treatment in the sentence budget. Structural units such as an address header consume no sentences. |
| `text` | 1 | string | Exact text of the required unit. |
| `start` | 1 | integer ≥0 | Inclusive UTF-16 offset in the current artifact. |
| `end` | 1 | integer ≥1 | Exclusive UTF-16 offset in the current artifact. |
| `origin_id` | 1 | string | Address of the original render evidence. |
| `origin_turn` | 1 | integer ≥1 | Turn where this unit was first rendered. |

### `session.focus`

A completed factual turn can export its request frame for later use. The retained producer address is a turn-qualified provenance value. A supported follow-up uses its selected focus together with fresh evidence for the new result. [Session contract](architecture.md#continuing-a-factual-request)

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | integer ≥1 | Number of the turn that produced this frame. |
| `kind` | 1 | `description`, `property` | Type of the supported prior request. |
| `relation` | 1 | atom | Requested relation retained for the new lookup. |
| `entity` | 1 | string | Original subject of the delivered factual answer. |
| `attribute` | 0–1 | string | Original natural-language property noun for a property question. |
| `result_id` | 0–1 | string | Tool-result address in the producing turn's trace. |

### `session.history_policy`

Declares which exported types can make a whole prior frame eligible for retrieval, and which types establish a cutoff. The production adapter validates these names against the program's declared carry types. [Installed history policy](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/preferences/defaults/session-history.sop)

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `carry_type` | 1+ | atom | Carried wire type that makes a frame eligible. |
| `barrier_type` | 0+ | atom | Carried wire type that establishes a cutoff at its event turn. |

### `session.history_view`

Attests a selected nonadjacent frame. Its member addresses retain the origin turn, and its current turn must agree with the current context before semantics or planning can use the available focus or artifact.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source_turn` | 1 | integer ≥1 | Completed turn that produced the selected frame. |
| `current_turn` | 1 | integer ≥1 | Turn that can consult the selected frame. |
| `input` | 1+ | ref to `session.focus`, `session.artifact`, `session.required_unit`, or `session.history_boundary` | Exact ordered frame membership. A boundary at the origin turn conflicts with availability. |

### `session.history_boundary`

Records a completed turn that ends earlier context. The installed SOP rules can emit it for a linked lookup reply without a new carry frame, an unavailable drafting goal, or a blank unsupported turn. A boundary overrides a conflicting eligible frame from the same turn.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | integer ≥1 | Turn that established the boundary. |
| `source_id` | 1 | string | Local address of the grounded goal or turn input supporting the boundary. |

### `ground.session_member_available`

Internal evidence in semantic interpretation and planning. The rule checks the source and current turns for an adjacent frame, or the admitted history view for a nonadjacent frame. Standalone typed follow-up fixtures can supply a focus context without numbered dialogue.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `member` | 1 | ref to `session.focus` or `session.artifact` | Exact focus or artifact that can be interpreted in this context. |
| `source_turn` | 1 | integer ≥1 | Producing turn recorded on the member. |
| `current_turn` | 0–1 | integer ≥1 | Current numbered turn, where present. |
| `view` | 0–1 | ref to `session.history_view` | History witness used to admit a member from a nonadjacent frame. |

### `ground.followup_subject`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `syntax.clause` | Current fragment with a continuation marker. |
| `target` | 1 | ref to `syntax.nominal` | New subject named in the fragment. |
| `label` | 1 | string | Lookup label built from the new nominal. |

### `turn.input`

Original user input. The unsupported-reply path points to this wire. Arithmetic, sequence, and text transformation use it to recover literal input when punctuation, signs, spacing, or casing matter.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `text` | 1 | string | User text before reader normalization. |

### `turn.passage`

Verified slice of the original input. Its offsets are UTF-16 indices into `turn.input.text`. The passage remains separate from directive syntax.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Full original turn. |
| `boundary` | 1 | string | ID of the envelope declaration used by the reader. |
| `directive_end` | 1 | integer ≥1 | Exclusive end of the directive sent to the reader, before any source marker. |
| `marker_start` | 0–1 | integer ≥1 | Inclusive start of a declared source marker in the original input. |
| `marker_end` | 0–1 | integer ≥1 | Exclusive end of that marker. |
| `start` | 1 | integer ≥1 | Inclusive passage start, after the delimiter. |
| `end` | 1 | integer ≥1 | Exclusive passage end. |
| `text` | 1 | string | Exact original text in the passage span. |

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

## Nominal phrase evidence

### `sem.nominal_phrase_policy`

Declares qualifier markers and a regular expression for allowed gaps between the source words of a phrase.

| Attribute | Cardinality | Type or values |
| --- | --- | --- |
| `marker` | 1+ | string |
| `gap` | 1 | string |

### `sem.nominal_phrase_query`

Internal semantic-stage request to assemble source-aligned nominal phrases from one turn.

| Attribute | Cardinality | Type or values |
| --- | --- | --- |
| `turn` | 1 | turn.input |
| `anchor` | 1 | turn.lexical_span at the first word of the same directive |
| `policy` | 1 | sem.nominal_phrase_policy |
| `input` | 1+ | turn.input, turn.passage, turn.lexical_span, syntax.clause, syntax.nominal, syntax.relation, sem.nominal_phrase_policy |

### `sem.nominal_phrase`

An exactly aligned nominal constituent and the evidence for its lexical span. A qualified phrase includes a contiguous chain of noun-owned modifiers. Each modifier has a supported marker and an independently aligned nominal target.

| Attribute | Cardinality | Type or values | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | turn.input | Original source turn. |
| `root` | 1 | syntax.nominal | Head nominal of the phrase. |
| `governor` | 1 | syntax.clause or syntax.relation | The single incoming clause or relation owning this root. |
| `role` | 1 | subject, complement, relation_target | The slot occupied by the root on that governor. |
| `policy` | 1 | sem.nominal_phrase_policy | Policy used to check permitted qualifier markers and word gaps. |
| `nominal` | 1+ | syntax.nominal | Root followed by its owned descendant nominals in source order. |
| `relation` | 0+ | syntax.relation | Owned qualifier edges in source order. |
| `span` | 1+ | turn.lexical_span | Aligned words that support the phrase, in source order. |
| `start` | 1 | integer | Inclusive UTF-16 offset. |
| `end` | 1 | integer | Exclusive UTF-16 offset. |
| `text` | 1 | string | Exact substring at those offsets. |

### `sem.supplied_directive`

Records the locally aligned outer clause and its source ownership when the envelope declares the affirmative operation role. Semantic matching is independent of the envelope’s purpose value. A later consumer for that purpose checks the operation’s target, pending coordination, and other constraints.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Current turn that supplied both directive and passage. |
| `passage` | 1 | ref to `turn.passage` | Exact passage admitted from that turn. |
| `envelope` | 1 | ref to `nlu.source_envelope` | Declaration that owns the passage boundary and licenses the opening verb. |
| `clause` | 1 | ref to `syntax.clause` | Outer clause that directs the operation. |
| `form` | 1 | `imperative`, `modal` | Verified imperative or second-person modal request. |
| `verb` | 1 | string | Lowercase directive verb licensed by the envelope. |
| `verb_span` | 1 | ref to `turn.lexical_span` | Aligned opening verb in the directive. |
| `listener` | 0–1 | ref to `syntax.nominal` | Bare second-person subject. Required by the modal rule and absent from the imperative. |
| `listener_span` | 0–1 | ref to `turn.lexical_span` | Modal listener's aligned head. |
| `modal_span` | 0–1 | ref to `turn.lexical_span` | Aligned modal auxiliary preceding the listener. |
| `pending_coordination` | 0+ | ref to `syntax.coordination` | Complete original coordination inventory for this turn in canonical ID order. These obligations stay pending at local verification. |

### `sem.supplied_directive_shape`

Temporary role tuple computed by the shared SOP matcher. The semantic stage publishes the tuple as `sem.supplied_directive`. The planning stage independently computes it again and compares every role and the complete canonical pending list with the published tuple.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Current turn that supplied both directive and passage. |
| `passage` | 1 | ref to `turn.passage` | Exact passage admitted from that turn. |
| `envelope` | 1 | ref to `nlu.source_envelope` | Declaration that owns the passage boundary and licenses the opening verb. |
| `clause` | 1 | ref to `syntax.clause` | Outer clause that directs the operation. |
| `form` | 1 | `imperative`, `modal` | Verified imperative or second-person modal request. |
| `verb` | 1 | string | Lowercase directive verb licensed by the envelope. |
| `verb_span` | 1 | ref to `turn.lexical_span` | Aligned opening verb in the directive. |
| `listener` | 0–1 | ref to `syntax.nominal` | Bare second-person subject. Required by the modal rule and absent from the imperative. |
| `listener_span` | 0–1 | ref to `turn.lexical_span` | Modal listener's aligned head. |
| `modal_span` | 0–1 | ref to `turn.lexical_span` | Aligned modal auxiliary preceding the listener. |
| `pending_coordination` | 0+ | ref to `syntax.coordination` | Complete original coordination inventory for this turn in canonical ID order. These obligations stay pending at local verification. |

### `ground.supplied_directive_candidate`

Planning proof that the one published local tuple matches the independently reconstructed shape, including all pending coordination. Source, nominal, and relative rules can use the local proof to build partial evidence. Reshape can build a frame and preserve residual obligations. Its goal also requires complete coverage and a unique output role.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `evidence` | 1 | ref to `sem.supplied_directive` | Sole published tuple that agrees with the original syntax and lexical evidence. |

### `ground.supplied_directive`

Closed coordination authority for the existing edit and extract consumers. It requires the exact local proof and an empty pending coordination inventory. Each operation still checks its own scope.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `evidence` | 1 | ref to `sem.supplied_directive` | Verified uncoordinated tuple required by edit and extract grounding, including nominal summary. |

### `sem.directive_relation_policy`

Declares which relation markers admit local endpoint proof and which connective permits distribution to separate nominal members.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `marker` | 1 | string | Licensed single-word relation marker. |
| `conjunction` | 0–1 | string | Connective licensed for projection to coordinated nominals. |

### `sem.directive_relation`

Source-bound proof of an original directive relation. A direct port retains the original endpoint, and a projected port points at one nominal from the original coordination under the same edge. Projection offers a target to a consumer for interpretation. The original relation and coordination remain in syntax.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Current turn containing the aligned directive. |
| `directive` | 1 | ref to `sem.supplied_directive` | Locally verified directive that owns the passage. |
| `passage` | 1 | ref to `turn.passage` | Admitted source paired with this directive. |
| `edge` | 1 | ref to `syntax.relation` | Original relation in the reader graph. |
| `from` | 1 | ref to `syntax.clause` or `syntax.nominal` | Original governor written in the syntax. |
| `to` | 1 | ref to `syntax.nominal` or `syntax.clause` | Direct endpoint or one original coordinated nominal. |
| `policy` | 1 | ref to `sem.directive_relation_policy` | Marker and optional connective policy. |
| `marker_span` | 1 | ref to `turn.lexical_span` | Unique original marker occurrence. |
| `target_span` | 1 | ref to `turn.lexical_span` | Aligned head or verb of the target. |
| `group` | 0–1 | ref to `syntax.coordination` | Original coordination for a projected endpoint. |
| `conjunction_span` | 0–1 | ref to `turn.lexical_span` | Aligned connective licensing projection. |
| `member` | 0+ | ref to `syntax.nominal` | Original ordered member list for a projected endpoint. |

### `sem.directive_relation_shape`

Transient reconstructed relation tuple. The semantic publisher exposes it as a relation port. The planner recomputes the complete tuple before a consumer may use that port.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Current turn containing the aligned directive. |
| `directive` | 1 | ref to `sem.supplied_directive` | Locally verified directive that owns the passage. |
| `passage` | 1 | ref to `turn.passage` | Admitted source paired with this directive. |
| `edge` | 1 | ref to `syntax.relation` | Original relation in the reader graph. |
| `from` | 1 | ref to `syntax.clause` or `syntax.nominal` | Original governor written in the syntax. |
| `to` | 1 | ref to `syntax.nominal` or `syntax.clause` | Direct endpoint or one original coordinated nominal. |
| `policy` | 1 | ref to `sem.directive_relation_policy` | Marker and optional connective policy. |
| `marker_span` | 1 | ref to `turn.lexical_span` | Unique original marker occurrence. |
| `target_span` | 1 | ref to `turn.lexical_span` | Aligned head or verb of the target. |
| `group` | 0–1 | ref to `syntax.coordination` | Original coordination for a projected endpoint. |
| `conjunction_span` | 0–1 | ref to `turn.lexical_span` | Aligned connective licensing projection. |
| `member` | 0+ | ref to `syntax.nominal` | Original ordered member list for a projected endpoint. |

### `ground.directive_relation`

Independently verified relation port. Operation-specific consumers still have to license its target and check their remaining obligations.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `evidence` | 1 | ref to `sem.directive_relation` | Published port whose entire tuple matches the reconstruction. |

### `ground.directive_relation_endpoint`

Candidate endpoint with a unique lexical head in the admitted header.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Current turn. |
| `node` | 1 | ref to `syntax.clause` or `syntax.nominal` | Original endpoint. |
| `kind` | 1 | `nominal`, `clause` | Grammatical node family. |
| `span` | 1 | ref to `turn.lexical_span` | Exact aligned head or verb. |

### `ground.directive_relation_owner`

Witness for the written governor under a particular directive.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `directive` | 1 | ref to `sem.supplied_directive` | Local directive licensing consideration of the governor. |
| `from` | 1 | ref to `syntax.clause` or `syntax.nominal` | Actual clause or nominal owner. |
| `span` | 1 | ref to `turn.lexical_span` | Aligned governor head or verb. |

### `ground.directive_relation_edge`

Original relation, anchored by the owner, marker, and passage before target projection.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Current turn containing the aligned directive. |
| `directive` | 1 | ref to `sem.supplied_directive` | Locally verified directive that owns the passage. |
| `passage` | 1 | ref to `turn.passage` | Admitted source paired with this directive. |
| `edge` | 1 | ref to `syntax.relation` | Original relation in the reader graph. |
| `from` | 1 | ref to `syntax.clause` or `syntax.nominal` | Original governor written in the syntax. |
| `target` | 1 | ref to `syntax.clause`, `syntax.nominal`, or `syntax.coordination` | Actual target in the original syntax. |
| `policy` | 1 | ref to `sem.directive_relation_policy` | Marker and optional connective policy. |
| `marker_span` | 1 | ref to `turn.lexical_span` | Unique original marker occurrence. |

### `ground.directive_relation_group`

Candidate coordination under a declared marker and connective. The projector compares the aligned distinct endpoints with the original cardinality and order.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `binding` | 1 | ref to `ground.directive_relation_edge` | Exact parent relation. |
| `group` | 1 | ref to `syntax.coordination` | Original pending coordination. |
| `conjunction_span` | 1 | ref to `turn.lexical_span` | Aligned original connective. |
| `member` | 1+ | ref to `syntax.nominal` | Ordered original member list. |
| `aligned` | 0+ | ref to `syntax.nominal` | Distinct members with aligned endpoints. |
| `size` | 1 | integer 2–8 | Original conjunct count. |

### `ground.directive_relation_order_conflict`

Records an original coordination whose adjacent member heads fail the lexical order check.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `binding` | 1 | ref to `ground.directive_relation_edge` | Original relation whose target group has conflicting order evidence. |

### `ground.supplied_owner`

A classified source nominal governed directly by the verified directive or attached to its clause or object by the supported source relation.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `directive` | 1 | ref to `sem.supplied_directive` | Verified operation binding the source to its directive. |
| `turn` | 1 | ref to `turn.input` | Current turn containing both directive and passage. |
| `passage` | 1 | ref to `turn.passage` | Admitted passage selected by the nominal. |
| `clause` | 1 | ref to `syntax.clause` | Governing outer clause. |
| `nominal` | 1 | ref to `syntax.nominal` | Classified source selector. |
| `edge` | 0–1 | ref to `syntax.relation` | Owning relation for an attached source selector. A direct object has no edge. |

### `sem.supplied_selector`

Recovers a source selector when the reader places a licensed source word in the clause's modifier list. The matcher requires the selector head and modifier to be adjacent in the same turn's admitted directive. Each consumer confirms that the selector belongs to its own source target.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `directive` | 1 | ref to `sem.supplied_directive` | Verified operation binding the source to its directive. |
| `turn` | 1 | ref to `turn.input` | Current turn containing both directive and passage. |
| `passage` | 1 | ref to `turn.passage` | Admitted passage selected by the nominal. |
| `clause` | 1 | ref to `syntax.clause` | Governing outer clause. |
| `nominal` | 1 | ref to `syntax.nominal` | Classified source selector. |
| `edge` | 0–1 | ref to `syntax.relation` | Owning relation for an attached source selector. A direct object has no edge. |
| `head_span` | 1 | ref to `turn.lexical_span` | Exact head of the source nominal. |
| `marker_span` | 1 | ref to `turn.lexical_span` | Immediately following clause modifier licensed as part of the source selector. |

### `ground.supplied_operation_policy`

Maps a result noun to a supported operation and states how the noun can carry a count.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `artifact` | 1 | string | Result-noun head recognized by this policy. |
| `operation` | 1 | `summary`, `bullet_list` | Operation chosen by the policy. |
| `unit` | 1+ | string | Unit words licensed for an embedded or separately attached cardinal. |
| `default_budget` | 0–1 | boolean | Permits the result noun without an embedded count. A separate budget may still be present. |
| `descriptor` | 0–1 | string | Explicit format descriptor required by this policy, such as “bullet” in a counted bullet list. |
| `separate` | 0–1 | boolean | Permits a separately attached quantity under the result noun. |

### `ground.supplied_operation_object`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `artifact` | 1 | ref to `syntax.nominal` | Result nominal matching the declared noun and count form. |
| `policy` | 1 | ref to `ground.supplied_operation_policy` | Policy used to classify the nominal. |
| `token` | 0–1 | string | Embedded cardinal spelling, if specified. |
| `governor` | 1 | ref to `syntax.nominal` | Exact nominal that must own the source edge. A separately attached quantity can govern that edge. |
| `marker_policy` | 1 | ref to `graph.value_class` | Source markers allowed for the selected governor. |
| `quantity` | 0–1 | ref to `sem.supplied_quantity` | Verified count and unit evidence for the nominal output. |
| `quantity_edge` | 0–1 | ref to `syntax.relation` | Exact link from the artifact to the separate quantity. |
| `quantity_nominal` | 0–1 | ref to `syntax.nominal` | Separate quantity nominal to account for during scope closure. |
| `count_span` | 0–1 | ref to `turn.lexical_span` | Aligned cardinal from the quantity proof. |
| `descriptor_span` | 0–1 | ref to `turn.lexical_span` | Aligned explicit layout descriptor for a result nominal whose count can appear separately. |

### `ground.supplied_quantity_anchor`

Candidate end of the selected source phrase. An after-source marker must immediately follow this aligned span.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `operation` | 1 | ref to `sem.supplied_nominal_operation` | Owner of the source phrase and requested result. |
| `tail` | 1 | ref to `turn.lexical_span` | Aligned final source word, selector, or relative predicate. |
| `governor` | 0–1 | ref to `syntax.clause` | Verified source-relative clause that may own the nearby quantity edge. |

### `ground.supplied_quantity_parent`

A candidate original attachment to an output quantity. The separate count grammar reads this same contract for both before-source and after-source attachments.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Turn containing the output and quantity attachment. |
| `artifact` | 1 | ref to `syntax.nominal` | Result nominal whose output is quantified. |
| `policy` | 1 | ref to `ground.supplied_operation_policy` | Result descriptor and allowed unit words. |
| `edge` | 1 | ref to `syntax.relation` | Original relation to the separately stated quantity. |
| `edge_span` | 1 | ref to `turn.lexical_span` | Aligned marker of the quantity relation. |
| `descriptor_span` | 1 | ref to `turn.lexical_span` | Exact explicit layout descriptor. |
| `operation` | 0–1 | ref to `sem.supplied_nominal_operation` | Source-bound operation that owns the marker after its source. |
| `marker_policy` | 0–1 | ref to `graph.value_class` | Marker eligibility used for the after-source interpretation. |
| `target` | 1 | ref to `syntax.nominal` or `syntax.coordination` | Raw quantity target, or the individual target selected by a verified relation port. |
| `first` | 1 | integer ≥ 0 | Expected first lexical position of the quantity phrase. |
| `relation` | 0–1 | ref to `ground.directive_relation` | Verified port for the original edge. Required for a projected member. |

### `ground.supplied_quantity_form`

Candidate structural reading of a complete counted nominal. The common quantity verifier checks count and unit spans before it exposes semantic evidence.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Turn that contains the nominal request. |
| `artifact` | 1 | ref to `syntax.nominal` | Result nominal whose output is quantified. |
| `nominal` | 1 | ref to `syntax.nominal` | Nominal bearing the quantity. It can be the result itself or its separately attached quantity. |
| `policy` | 1 | ref to `ground.supplied_operation_policy` | Allowed units and result descriptor. |
| `token` | 1 | string | Cardinal spelling passed to the existing word or numeral resolver. |
| `unit` | 1 | string | Licensed unit belonging to this cardinal. |
| `edge` | 0–1 | ref to `syntax.relation` | Original artifact-to-quantity relation for a separate amount. |
| `edge_span` | 0–1 | ref to `turn.lexical_span` | Aligned marker of the quantity relation. |
| `descriptor_span` | 0–1 | ref to `turn.lexical_span` | Aligned explicit output descriptor, when the policy requires one. |
| `cardinal_occurrence` | 1 | integer 1–3 | Ordinal of the cardinal in the quantity nominal's dependent slot. |
| `unit_field` | 1 | `head`, `dependent` | Original syntax slot containing the unit. |
| `unit_occurrence` | 1 | integer 1–3 | Ordinal of the unit within that slot. |
| `operation` | 0–1 | ref to `sem.supplied_nominal_operation` | Verified source-bound nominal operation that owns an after-source count. |
| `marker_policy` | 0–1 | ref to `graph.value_class` | Policy allowing the after-source marker to describe output quantity in a complete operation frame. |
| `relation` | 0–1 | ref to `ground.directive_relation` | Exact verified relation port consumed for a direct or projected quantity, when present. |

### `sem.supplied_quantity`

Binds the format and quantity to the same admitted directive. Adjacent count and unit tokens agree with the syntax and their UTF-16 offsets lie within its directive range. Planning still resolves the count spelling and checks all remaining obligations.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Turn that contains the nominal request. |
| `artifact` | 1 | ref to `syntax.nominal` | Result nominal whose output is quantified. |
| `nominal` | 1 | ref to `syntax.nominal` | Nominal bearing the quantity. It can be the result itself or its separately attached quantity. |
| `policy` | 1 | ref to `ground.supplied_operation_policy` | Allowed units and result descriptor. |
| `token` | 1 | string | Cardinal spelling passed to the existing word or numeral resolver. |
| `unit` | 1 | string | Licensed unit belonging to this cardinal. |
| `edge` | 0–1 | ref to `syntax.relation` | Original artifact-to-quantity relation for a separate amount. |
| `edge_span` | 0–1 | ref to `turn.lexical_span` | Aligned marker of the quantity relation. |
| `descriptor_span` | 0–1 | ref to `turn.lexical_span` | Aligned explicit output descriptor, when the policy requires one. |
| `passage` | 1 | ref to `turn.passage` | Passage whose admission specifies the directive ceiling and source. |
| `count_span` | 1 | ref to `turn.lexical_span` | Unique aligned cardinal occurrence within the directive. |
| `unit_span` | 1 | ref to `turn.lexical_span` | Unique aligned unit immediately after the cardinal. |
| `operation` | 0–1 | ref to `sem.supplied_nominal_operation` | Verified source-bound nominal operation that owns an after-source count. |
| `marker_policy` | 0–1 | ref to `graph.value_class` | Policy allowing the after-source marker to describe output quantity in a complete operation frame. |
| `relation` | 0–1 | ref to `ground.directive_relation` | Exact verified relation port consumed for a direct or projected quantity, when present. |

### `ground.supplied_slot_span`

Closes the optional recipient role. A present recipient requires one same-turn span that agrees with the original syntax. An absent recipient leaves the span empty.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `scope` | 1 | ref to `ground.request_shape` | Exact request frame that licenses the recipient. |
| `turn` | 1 | ref to `turn.input` | Turn in which the role was checked. |
| `role` | 1 | `recipient` | Recipient role discharged by this proof. |
| `span` | 0–1 | ref to `turn.lexical_span` | Unique matching lexical occurrence, or absent when the role was omitted. |

### `sem.supplied_nominal_operation`

Evidence that a complement or recipient construction requests a declared result over the admitted source. The semantic role keeps the original result, participant, and source syntax. Operation-specific planning still checks the entire budget and remaining obligations.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `directive` | 1 | ref to `sem.supplied_directive` | Verified supplied directive licensing the nominal request. |
| `turn` | 1 | ref to `turn.input` | Turn containing the directive and source. |
| `passage` | 1 | ref to `turn.passage` | Source bytes admitted from that turn. |
| `clause` | 1 | ref to `syntax.clause` | Outer directive that governs the request. |
| `nominal` | 1 | ref to `syntax.nominal` | Source nominal selecting the passage. |
| `edge` | 0–1 | ref to `syntax.relation` | Inherited source owner edge, populated with the same relation as `source_edge`. |
| `frame` | 1 | ref to `ground.request_shape` | Exact complement and recipient roles selected by the declared form. |
| `policy` | 1 | ref to `ground.supplied_operation_policy` | Result interpretation and unit policy. |
| `artifact` | 1 | ref to `syntax.nominal` | Outer result nominal, such as “a two-bullet list.” |
| `source_edge` | 1 | ref to `syntax.relation` | Owning “of” relation from the result nominal to the source. |
| `artifact_span` | 1 | ref to `turn.lexical_span` | Aligned head of the result nominal. |
| `marker_span` | 1 | ref to `turn.lexical_span` | Aligned source marker immediately following the result head. |
| `source_span` | 1 | ref to `turn.lexical_span` | Aligned head of the selected source nominal. |
| `recipient_span` | 0–1 | ref to `turn.lexical_span` | Aligned bare recipient of the request, when present. |
| `count_span` | 0–1 | ref to `turn.lexical_span` | Aligned cardinal in the result or its owned quantity nominal, when present. |
| `quantity` | 0–1 | ref to `sem.supplied_quantity` | Count, unit, and optional format descriptor owned by the requested output. |
| `source_selector_span` | 0–1 | ref to `turn.lexical_span` | Verified postposed source modifier that the reader attached to the source nominal. |
| `descriptor_span` | 0–1 | ref to `turn.lexical_span` | Aligned explicit layout descriptor for a result nominal whose count can appear separately. |

### `sem.supplied_relative`

The source noun owns a neighboring closed relative such as “that follows” or “shown below.” The matcher preserves the original syntax and records lexical evidence from the admitted directive.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `directive` | 1 | ref to `sem.supplied_directive` | Verified operation whose source nominal owns the relative. |
| `turn` | 1 | ref to `turn.input` | Turn containing the directive and passage. |
| `passage` | 1 | ref to `turn.passage` | Admitted passage selected by the relative phrase. |
| `clause` | 1 | ref to `syntax.clause` | Outer directive governing the source object. |
| `nominal` | 1 | ref to `syntax.nominal` | Classified source nominal that owns the relative. |
| `edge` | 0–1 | ref to `syntax.relation` | Source attachment to the directive or its object, when the source is an indirect target. |
| `relative_clause` | 1 | ref to `syntax.clause` | Closed finite or reduced relative predicate. |
| `relative_edge` | 1 | ref to `syntax.relation` | Exact original edge joining that clause to the source nominal. |
| `head_span` | 1 | ref to `turn.lexical_span` | Aligned source noun head immediately before the relative. |
| `verb_span` | 1 | ref to `turn.lexical_span` | Aligned lexical predicate of the relative. |
| `marker_span` | 0–1 | ref to `turn.lexical_span` | Aligned relative marker for the finite frame. |
| `locative_span` | 0–1 | ref to `turn.lexical_span` | Aligned source locative for the reduced frame. |
| `tail_span` | 1 | ref to `turn.lexical_span` | Final aligned word of the verified relative, used to check a neighboring attachment. |

### `sem.supplied_attachment`

Records a task-output reading available for an original attachment to the source relative. The policy licenses a candidate interpretation. Extraction, editing, or reshape must still recognize the entire target and account for all remaining syntax. The record does not establish that the source-relative reading is uniquely determined.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `relative` | 1 | ref to `sem.supplied_relative` | Verified source relative that governs the original relation. |
| `edge` | 1 | ref to `syntax.relation` | Original relation eligible for task interpretation. |
| `marker_span` | 1 | ref to `turn.lexical_span` | Marker that immediately follows the relative in the admitted directive. |
| `policy` | 1 | ref to `graph.value_class` | Installed marker eligibility for this interpretation. |

### `ground.supplied_clear_clause`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `clause` | 1 | ref to `syntax.clause` | Verified directive with no unconsumed clause modifier. |
| `selector` | 0–1 | ref to `sem.supplied_selector` | Proof that the sole clause modifier belongs to the source role, when present. |
| `tail_preservation` | 0–1 | ref to `sem.reshape_preservation_tail` | Wording-preservation evidence for a clause modifier tied to an owned source reshape. |

### `sem.tentative_nominal_phrase`

Extends `sem.nominal_phrase` with the same fields. Its one incoming relation carries an ambiguous attachment. The body, its exact span and its inner qualifiers are verified. A consuming frame must establish that the recorded relation and role belong to its request before using the body.

| Attribute | Cardinality | Type or values | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | turn.input | Original source turn. |
| `root` | 1 | syntax.nominal | Head nominal of the verified body. |
| `governor` | 1 | syntax.relation | Sole incoming relation with an unresolved attachment. |
| `role` | 1 | relation_target | Candidate role of the body on the incoming relation. |
| `policy` | 1 | sem.nominal_phrase_policy | Policy used to verify the body. |
| `nominal` | 1+ | syntax.nominal | Root followed by its owned descendants. |
| `relation` | 0+ | syntax.relation | Verified inner qualifiers. |
| `span` | 1+ | turn.lexical_span | Aligned words in source order. |
| `start` | 1 | integer | Inclusive UTF-16 offset. |
| `end` | 1 | integer | Exclusive UTF-16 offset. |
| `text` | 1 | string | Exact source substring. |

### `sem.terminal_constituent_query`

The same-turn lexical span marks the start boundary of a proposed terminal constituent. The native check compares the complete original tail with the independently grounded text.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `input` | 1+ | ref to `turn.input` or `turn.lexical_span` | Execution inputs for checking the boundary and suffix. |
| `turn` | 1 | ref to `turn.input` | Original source text. |
| `boundary` | 1 | ref to `turn.lexical_span` | Aligned occurrence immediately before the proposed text. |
| `text` | 1 | string | Expected complete terminal constituent. |

### `sem.terminal_constituent_check`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `query` | 1 | ref to `sem.terminal_constituent_query` | Boundary and constituent proposal tested. |
| `status` | 1 | enum | Matched or unverified. |

## Opt-in semantic reference ranking

### `sem.reference_policy`

Names the active preference profile.

| Attribute | Cardinality | Domain |
| --- | --- | --- |
| `name` | 1 | `string` |

### `sem.reference_preference`

Assigns an ordinal rank to one candidate origin within a profile. Lower ranks have priority. Duplicate applicable rows conflict.

| Attribute | Cardinality | Domain |
| --- | --- | --- |
| `policy` | 1 | `sem.reference_policy` |
| `origin` | 1 | `previous_description` or `prior_mention` |
| `rank` | 1 | `integer` |

### `ground.reference_ranking_scope`

Pairs a competing candidate set with its unique grammatical site.

| Attribute | Cardinality | Domain |
| --- | --- | --- |
| `basis` | 1 | `sem.candidate_set` |
| `site` | 1 | `sem.reference_site` |

### `ground.reference_checked`

Records a candidate whose underlying source passes the physical evidence checks.

| Attribute | Cardinality | Domain |
| --- | --- | --- |
| `candidate` | 1 | `sem.reference_candidate` |

### `ground.reference_ranking_issue`

Records a reason for withholding a selection and its precedence.

| Attribute | Cardinality | Domain |
| --- | --- | --- |
| `basis` | 1 | `sem.candidate_set` |
| `status` | 1 | `policy_conflict` or `evidence_conflict` or `unranked` |
| `priority` | 1 | `integer` |

### `ground.reference_minimum`

Identifies a rank on this candidate set for which no lower rank exists.

| Attribute | Cardinality | Domain |
| --- | --- | --- |
| `basis` | 1 | `sem.candidate_set` |
| `ranking` | 1 | `sem.reference_rank` |

### `sem.reference_rank`

One application of a preference row to an existing candidate.

| Attribute | Count | Domain | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | `turn.input` | Turn containing the reference. |
| `mention` | 1 | `sem.mention` | Mention being ranked. |
| `candidate` | 1 | `sem.reference_candidate` | Licensed proposal being scored. |
| `policy` | 1 | `sem.reference_policy` | Active profile. |
| `preference` | 1 | `sem.reference_preference` | Row supplying the origin and rank. |
| `origin` | 1 | `prior_mention`, `previous_description` | Source of the proposal. |
| `rank` | 1 | integer | Rank copied from the preference row. |

### `sem.reference_decision`

The ranking outcome for a competing candidate set with a unique grammatical site. The underlying `sem.resolution_state` retains the candidate evidence and its ordinary resolution status. An assumption is stage-local and carries no authority to plan a factual lookup.

| Attribute | Count | Domain | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | `turn.input` | Turn containing the reference. |
| `mention` | 1 | `sem.mention` | Mention being ranked. |
| `basis` | 1 | `sem.candidate_set` | Raw licensed proposal set. |
| `site` | 1 | `sem.reference_site` | Unique grammatical site of this mention. |
| `candidate` | 1+ | `sem.reference_candidate` | Every proposal on the basis. |
| `policy` | 1+ | `sem.reference_policy` | Profile declarations considered. |
| `ranking` | 0+ | `sem.reference_rank` | Rank records available for inspection. |
| `status` | 1 | `assumed`, `tie`, `policy_conflict`, `evidence_conflict`, `unranked` | Outcome of applying the profile. |
| `selected` | 0–1 | `sem.reference_candidate` | Unique lowest-ranked proposal, present for `assumed`. |
| `selected_rank` | 0–1 | `sem.reference_rank` | Rank record for the selected proposal. |

Multiple profiles or applicable preference rows yield `policy_conflict`. A mention span or earlier head span that fails exact slicing against the raw turn yields `evidence_conflict`. A candidate origin without a row yields `unranked`. When several issues apply, the decision reports them in that priority order. With a complete ranking, equal minimum ranks yield `tie`; a single minimum yields `assumed`. The opt-in rules produce ranks and decisions only when a policy is supplied. [Rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-semantics/reference-ranking.sop) · [Schema](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/schema/semantic/reference-ranking.sop)

## Dialogue property-reference evidence

The dialogue semantic stage publishes these wires with its ordinary reference evidence. [Relation evidence contracts](relation-evidence.md)

### `relation.lexeme`

Declares a property term, graph predicate, candidate term namespace and source release.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `head` | 1 | string | Accepted property term. |
| `predicate` | 1 | string | Exact outgoing predicate IRI. |
| `namespace` | 1 | string | Allowed prefix for candidate entity IRIs. |
| `source` | 1 | atom | Release identity required for usable edges. |

### `relation.constraint`

A caller-supplied exact object condition. Supply one current site or nominal and at least one object condition.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `site` | 0–1 | ref to `sem.reference_site` | Current grammatical reference site. |
| `property` | 0–1 | ref to `syntax.nominal` | Nominal owning the property term. |
| `require` | 0–1 | string | Exact object IRI that a candidate must attest to receive support. |
| `forbid` | 0–1 | string | Exact object IRI whose assertion excludes the subject candidate. |

### `relation.applicable_constraint`

Records why the current licensed property role owns the caller-supplied condition.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `role` | 1 | ref to `relation.role` | Licensed property slot. |
| `constraint` | 1 | ref to `relation.constraint` | Original caller-supplied condition. |
| `require` | 0–1 | string | Exact object IRI that a candidate must attest to receive support. |
| `forbid` | 0–1 | string | Exact object IRI whose assertion excludes the subject candidate. |

### `relation.scope`

The unresolved reference and its complete licensed semantic candidate set.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `state` | 1 | ref to `sem.resolution_state` | Previous semantic resolution state. |
| `basis` | 1 | ref to `sem.candidate_set` | Complete license inventory for the mention. |
| `turn` | 1 | ref to `turn.input` | Current raw input. |
| `mention` | 1 | ref to `sem.mention` | Open referent mention. |
| `span` | 1 | ref to `turn.lexical_span` | Exact lexical occurrence. |
| `candidate` | 0+ | ref to `sem.reference_candidate` | Original candidate proposal. |

### `relation.role`

A source-aligned property slot attached to the unbound current reference.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `scope` | 1 | ref to `relation.scope` | Unbound reference and its candidate set. |
| `site` | 1 | ref to `sem.reference_site` | Current grammatical reference site. |
| `property` | 1 | ref to `syntax.nominal` | Nominal owning the property term. |
| `span` | 1 | ref to `turn.lexical_span` | Exact lexical occurrence. |
| `clause` | 1 | ref to `syntax.clause` | Copular question clause owning the slot. |
| `term` | 1 | string | Normalized property term. |

### `relation.candidate`

Carries the original semantic proposal into property evidence checking after verifying its ownership.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `scope` | 1 | ref to `relation.scope` | Unbound reference and its candidate set. |
| `candidate` | 1 | ref to `sem.reference_candidate` | Original candidate proposal. |
| `label` | 1 | string | Candidate label submitted to the store. |

### `relation.block`

A scope issue that prevents choosing or applying a property demand.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `scope` | 1 | ref to `relation.scope` | Unbound reference and its candidate set. |
| `candidate` | 0–1 | ref to `sem.reference_candidate` | Original candidate proposal. |
| `reason` | 1 | `ownership_conflict`, `unlicensed_term`, `conflicting_lexicon`, `conflicting_role`, `unlicensed_role`, `conflicting_constraint` | Reason processing stopped or remained incomplete. |

### `relation.demand`

The exact graph predicate, namespace and release authorized for one current property slot.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `scope` | 1 | ref to `relation.scope` | Unbound reference and its candidate set. |
| `role` | 1 | ref to `relation.role` | Licensed property slot. |
| `lexeme` | 1 | ref to `relation.lexeme` | Declared policy that admitted the predicate. |
| `predicate` | 1 | string | Exact outgoing predicate IRI. |
| `namespace` | 1 | string | Allowed prefix for candidate entity IRIs. |
| `source` | 1 | atom | Release identity required for usable edges. |

### `relation.lookup`

A bounded read for one licensed candidate under one property demand.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `demand` | 1 | ref to `relation.demand` | Exact graph query authorized by the role. |
| `candidate` | 1 | ref to `sem.reference_candidate` | Original candidate proposal. |
| `label` | 1 | string | Candidate label submitted to the store. |
| `input` | 1 | ref to `relation.demand` | Referenced facts supplied to the scheduled operation. |

### `relation.receipt`

Reports the exact label read and its attributable outgoing edges, or the reason retrieval could not yield usable evidence.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `request` | 1 | ref to `relation.lookup` | Lookup that produced this receipt. |
| `status` | 1 | `resolved`, `unmatched_label`, `ambiguous_label`, `budget_exceeded`, `unavailable` | Outcome at this boundary. |
| `subject` | 0–1 | string | Unique resolved subject IRI when available. |
| `edge` | 0+ | ref to `kb.edge` | Attributed source assertion. |

### `relation.attested`

Rechecks that the returned subject, predicate and release support the candidate-specific assertion.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `demand` | 1 | ref to `relation.demand` | Exact graph query authorized by the role. |
| `candidate` | 1 | ref to `sem.reference_candidate` | Original candidate proposal. |
| `receipt` | 1 | ref to `relation.receipt` | Bounded retrieval receipt. |
| `edge` | 1 | ref to `kb.edge` | Attributed source assertion. |
| `object` | 1 | string | Object IRI attested by the edge. |

### `relation.excluded`

Cites exact positive evidence that the subject candidate has a forbidden object.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `demand` | 1 | ref to `relation.demand` | Exact graph query authorized by the role. |
| `candidate` | 1 | ref to `sem.reference_candidate` | Original candidate proposal. |
| `constraint` | 1 | ref to `relation.constraint` | Original caller-supplied condition. |
| `evidence` | 1 | ref to `relation.attested` | Assertion evidence for the candidate judgment. |

### `relation.support`

Cites an assertion that supports a candidate under the active object condition.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `demand` | 1 | ref to `relation.demand` | Exact graph query authorized by the role. |
| `candidate` | 1 | ref to `sem.reference_candidate` | Original candidate proposal. |
| `evidence` | 1 | ref to `relation.attested` | Assertion evidence for the candidate judgment. |

### `relation.open`

Retains a candidate without conclusive positive or forbidden evidence.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `demand` | 1 | ref to `relation.demand` | Exact graph query authorized by the role. |
| `candidate` | 1 | ref to `sem.reference_candidate` | Original candidate proposal. |
| `receipt` | 1 | ref to `relation.receipt` | Bounded retrieval receipt. |

### `relation.uncertain`

Retains a candidate affected by store availability, label ambiguity or edge-budget overflow.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `demand` | 1 | ref to `relation.demand` | Exact graph query authorized by the role. |
| `candidate` | 1 | ref to `sem.reference_candidate` | Original candidate proposal. |
| `receipt` | 1 | ref to `relation.receipt` | Bounded retrieval receipt. |
| `reason` | 1 | `ambiguous_label`, `budget_exceeded`, `unavailable` | Reason processing stopped or remained incomplete. |

### `relation.result`

Reports the slot outcome. An assumed candidate remains provisional and carries the supporting assertion references.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `scope` | 1 | ref to `relation.scope` | Unbound reference and its candidate set. |
| `demand` | 0–1 | ref to `relation.demand` | Exact graph query authorized by the role. |
| `cause` | 0–1 | ref to `relation.block` or `relation.uncertain` | Blocked or uncertain witness. |
| `status` | 1 | `assumed`, `tie`, `no_positive_support`, `ambiguous_label`, `budget_exceeded`, `unavailable`, `ownership_conflict`, `unlicensed_term`, `conflicting_lexicon`, `conflicting_role`, `unlicensed_role`, `conflicting_constraint` | Outcome at this boundary. |
| `selected` | 0–1 | ref to `sem.reference_candidate` | Unique candidate under a provisional assumption. |
| `proof` | 0+ | ref to `relation.support` | Supporting assertions used by the assumption. |

### `tool.reference_evidence`

Schedules the dialogue evidence rules and their declared reads in the semantic stage.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `input` | 1+ | ref | Referenced facts supplied to the scheduled operation. |

## Planning

The active program grounds supported interrogatives, directed singular requests, and paired imperatives with optional explicit criteria. For lookup, refinement selects a method and emits one step or two ordered steps with a join. Arithmetic, sequence, and text transformation use their own typed goals and steps within the same stage program. Lowering emits typed invocations. [Planning schema](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/schema/planning/plan.sop) · [Worked trace](architecture.md)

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

### `ground.property`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `word` | 1 | string | Noun naming the requested property. |
| `question` | 1+ | string | Question words that license this property frame. |
| `relation` | 1 | atom | Canonical relation used to select a graph method. |

### `ground.context_needed`

An internal grounding witness marks a bare context-dependent pronoun or a nominal starting with a declared demonstrative or personal possessive determiner. The comparison compiler checks its two operands, the property compiler checks the owner, and a copular lookup checks its selected entity. A marked listener or recipient does not invalidate an explicitly named owner. The marker supplies no resolved entity and expires with the turn. The current lexical classes retain case to distinguish forms such as “us” and “US”. [Marker rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/nominal-reference.sop)

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `nominal` | 1 | ref to `syntax.nominal` | Specific source nominal that needs a referent before an exact lookup. |

### `ground.property_roles`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `syntax.clause` | Present-tense copular question. |
| `question` | 1 | ref to `syntax.nominal` | Interrogative word. |
| `property` | 1 | ref to `syntax.nominal` | Grammatical subject or complement that names the property. |

### Directed request grounding

The request frame licenses a verb and specifies whether it takes one direct object or a recipient followed by a direct object. A modal question supplies the listener as its grammatical subject. In “Could you tell me the capital of Estonia?”, `you` is the listener, `me` is the recipient, and `the capital` is the object. The property rules join that object to its own `of` relation, which supplies the referent `Estonia`. Participant references reserve the listener and recipient so the property binder cannot use either as the referent. A copular property question supplies its interrogative as a participant for the same ownership check. [Request frames](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/preferences/defaults/request-ports.sop) · [Port rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/request-ports.sop) · [Property rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/property.sop)

### `ground.request_text`

A shared grounding witness for a nonempty turn that passes the quotation-punctuation guard. Both directed request moods and description scope use this witness.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `input` | 1 | ref to `turn.input` | Original turn checked for text and quotation punctuation. |

### `ground.request_form`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `verb` | 1+ | string | Lexical verbs admitted by this request frame. |
| `layout` | 1 | `object`, `recipient_object`, `recipient_with_object` | An object complement, two ordered complements, or a recipient complement and an object governed by a `with` relation. |
| `operation` | 1 | atom | Operation licensed by this frame. |
| `object` | 0+ | string | Optional case-folded object heads that restrict the frame. |
| `supplied_only` | 0–1 | boolean | Selects the supplied-directive grammar mode. The request shape requires the same mode on the form and head. Generic request-port rules accept ordinary forms. |

### `ground.request_head`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `syntax.clause` | Imperative or modal interrogative that owns the request. |
| `verb` | 1 | string | Folded verb admitted by the frame. |
| `participant` | 0–1 | ref to `syntax.nominal` | Listener in the subject position of an admitted modal interrogative. |
| `supplied_only` | 0–1 | boolean | Selects the supplied-directive grammar mode. The request shape requires the same mode on the form and head. Generic request-port rules accept ordinary forms. |

### `ground.outer_clause`

Evidence of a single governing clause. A separately recognized naming clause may attach to a nominal within the request.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `syntax.clause` | Clause eligible to own the request. |

### `ground.nominal_name`

The naming rules recognize a supported nonfinite naming clause linked to a nominal. The name stays distinct from that nominal and its attached role.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `owner` | 1 | ref to `syntax.nominal` | Nominal to which the naming clause attaches. |
| `clause` | 1 | ref to `syntax.clause` | Admitted nonfinite naming clause. |
| `link` | 1 | ref to `syntax.relation` | Syntactic link from the owner to its naming clause. |
| `name` | 1 | ref to `syntax.nominal` | Name supplied by the naming clause. |

### `ground.request_shape`

Binds argument positions before the selected frame checks any required object head.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `syntax.clause` | Owning clause. |
| `form` | 1 | ref to `ground.request_form` | Frame that supplied the argument layout. |
| `object` | 1 | ref to `syntax.nominal` | Bound object. |
| `participant` | 0+ | refs to `syntax.nominal` | Listener and any explicit recipient in role order. |
| `relation` | 0+ | refs to `syntax.relation` | Attachments used to identify the object's argument position. |

### `ground.request_ports`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `syntax.clause` | Clause that owns the argument roles. |
| `object` | 1 | ref to `syntax.nominal` | Object selected by the frame. |
| `participant` | 0+ | refs to `syntax.nominal` | Listener from the request head and any explicit recipient, in that order. |
| `operation` | 1 | atom | Operation supplied by the frame that selected the object. |
| `relation` | 0+ | refs to `syntax.relation` | Attachments retained from the argument layout. |

### `ground.property_target`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `syntax.clause` | Clause that owns the property request. |
| `property` | 1 | ref to `syntax.nominal` | Nominal naming the property and owning the relation to its referent. |
| `relation` | 1 | atom | Canonical relation selected for the property noun. |
| `participant` | 0+ | refs to `syntax.nominal` | Interrogative or request participants excluded from the referent role. |
| `wrapper` | 0+ | refs to `syntax.relation` | Governed request edges already used to bind the property role. |

### `ground.description_lexeme`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `verb` | 1 | string | Constructive or descriptive verb licensed by the frame. |
| `frame` | 1 | `object`, `about`, `recipient_about` | Shape of the arguments needed to request a factual description. |

### `ground.description_scope`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `syntax.clause` | Standalone clause owning the request. |
| `frame` | 1 | `object`, `about`, `recipient_about` | Applicable frame after scope and ambiguity checks. |
| `listener` | 0–1 | ref to `syntax.nominal` | Licensed addressee of a modal directive. |

### `ground.description_wrapper`

A nominal artifact head and its licensed topic marker determine the informational intent.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `head` | 1+ | strings | Folded artifact heads, such as `description` or `definition`. |
| `marker` | 1+ | strings | Folded relation markers licensed to bind the topic. |
| `intent` | 1 | description, definition | Intent supplied by the nominal artifact head. |

### `ground.information_relation`

Lookup policy shared by nominal wrappers, direct definition requests and meaning questions.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `intent` | 1 | description, definition | Syntactically licensed informational intent. |
| `predicate` | 1 | atom | Exact relation used to retrieve evidence for that intent. |

### `ground.description_length`

A configurable style policy translates `brief` and `short` on a description wrapper to one or two complete source sentences by default.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `word` | 1 | string | Folded style modifier. |
| `min` | 1 | integer 1–99 | Minimum number of sentences. |
| `max` | 1 | integer 1–99 | Maximum number of sentences. |

### `ground.description_target`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `syntax.clause` | Owning directive. |
| `target` | 1 | ref to `syntax.nominal` | Nominal supplying the lookup label. |
| `nominal` | 1+ | refs to `syntax.nominal` | Nominal arguments the frame has accounted for. |
| `relation` | 0+ | refs to `syntax.relation` | Attachments already explained by the frame. |
| `predicate` | 1 | atom | Requested lookup relation. |
| `wrapper` | 0–1 | ref to `syntax.nominal` | Object naming the requested informational artifact. |
| `governor` | 1 | ref to `syntax.clause` or `syntax.relation` | Argument owner established by the request frame. |
| `role` | 1 | complement, relation_target | Grammatical position of the lookup topic. |

### `ground.description_phrase`

Candidate qualified topic whose turn, root, governor and role match the grounded request.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `target` | 1 | ref to `ground.description_target` | Request that licenses the topic role. |
| `phrase` | 1 | ref to `sem.nominal_phrase` or `sem.tentative_nominal_phrase` | Aligned constituent that supplies the full label. |
| `nominal` | 1+ | refs to `syntax.nominal` | Root topic and its descendants in source order. |
| `relation` | 1+ | refs to `syntax.relation` | Owned inner qualifier edges verified by the assembler. |
| `text` | 1 | string | Exact topic substring. |

### `ground.description_label`

A label assembled after accounting for the nominals and relations in the request. The spelling may include an owned nominal qualifier.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `target` | 1 | ref to `ground.description_target` | Grounded request, referent and requested lookup predicate. |
| `text` | 1 | string | Label assembled in source order. |
| `phrase` | 0–1 | ref to `sem.nominal_phrase` or `sem.tentative_nominal_phrase` | Qualified source constituent after policy and scope checks. |
| `place_edge` | 0+ | refs to `syntax.relation` | Retained `in` edges that require geographic proof before lookup. |

### `ground.description_place_request`

Complete description candidate forwarded to refinement with one unresolved geographic qualifier.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `syntax.clause` | Owning request. |
| `phrase` | 1 | ref to `sem.nominal_phrase` or `sem.tentative_nominal_phrase` | Exact topic including its geographic candidate. |
| `edge` | 1 | ref to `syntax.relation` | Owned `in` qualifier requiring independent geographic evidence. |
| `label` | 1 | string | Full source label retained for lookup after verification. |

### `sem.definition_question_policy`

Lexical frame for a question with a question nominal, a target nominal and a do-supported verb.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `verb` | 1 | string | Folded interrogative predicate. |
| `auxiliary` | 1+ | strings | Folded auxiliaries licensed by the frame. |
| `question` | 1 | string | Folded question word. |
| `question_role` | 1 | subject, complement | Grammatical slot for the question word. |
| `target_role` | 1 | subject, complement | Grammatical slot for the term to define. |

### `sem.definition_question`

Internal witness used by the definition rules in `syntax_to_plan`.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Input containing the complete question. |
| `clause` | 1 | ref to `syntax.clause` | Clause governing the question and target roles. |
| `target` | 1 | ref to `syntax.nominal` | Term selected by the target role. |
| `phrase` | 1 | ref to `sem.nominal_phrase` | Source-aligned constituent at that role. |
| `policy` | 1 | ref to `sem.definition_question_policy` | Frame that licensed the roles. |
| `question_span` | 1 | ref to `turn.lexical_span` | Source question word. |
| `auxiliary_span` | 1 | ref to `turn.lexical_span` | Source auxiliary. |
| `verb_span` | 1 | ref to `turn.lexical_span` | Source interrogative predicate. |

### `graph.label_identity_policy`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `namespace` | 1 | string | Graph namespace for both independent exact-label observations. |
| `max_chars` | 1 | integer | Maximum normalized label length for this bounded observation. |

### `graph.label_identity_query`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `input` | 1 | ref to `graph.label_identity_policy` | Namespace and size limits. |
| `literal` | 1 | string | Full article-bearing label to resolve. |
| `alternate` | 1 | string | Proposed label after grammatical article removal. |

### `graph.label_identity_result`

Observes how two labels resolve in the sampled graph. It records matching-label identity independently of the source record retrieved by the alternate lookup. A definite-article alternate for a newly admitted capitalized title needs matching unique terms. A conflicting or ambiguous observation blocks any definite-article fallback. The existing lowercase grammar can still proceed when the graph does not observe one or both labels or when the graph is unavailable. Indefinite noun-kind lookups use lexical sense evidence.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `query` | 1 | ref to `graph.label_identity_query` | Exact pair and policy checked. |
| `status` | 1 | enum | Same, different, ambiguous, unobserved, unavailable, limited or invalid. |
| `literal_count` | 0–1 | integer | Zero, one, or at least two exact graph entities for the literal label. |
| `alternate_count` | 0–1 | integer | Zero, one, or at least two exact graph entities for the alternate label. |
| `literal_term` | 0–1 | string | Literal label's unique term if independently found. |
| `alternate_term` | 0–1 | string | Alternate label's unique term if independently found. |

### `ground.article_candidate`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `goal` | 1 | ref to `plan.goal` | Literal lookup goal, retained independently. |
| `nominal` | 1 | ref to `syntax.nominal` | Governed nominal with an independent determiner slot. |
| `literal` | 1 | string | Full proposed lookup label. |
| `article` | 1 | string | Actual article spelling from the source. |
| `alternate` | 1 | string | Remainder after the article. |

### `plan.article_absence`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `identity` | 1 | ref to `graph.label_identity_result` | Verified zero-hit side with valid cardinalities, or explicitly unavailable graph. |

### `plan.article_license`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `alternative` | 1 | ref to `plan.label_alternative` | Alternate allowed by the policy for this label pair. |
| `identity` | 1 | ref to `graph.label_identity_result` | Matching-label identity or permitted evidence absence on a pre-existing grammatical route. |

### `plan.label_alternative`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `goal` | 1 | ref to `plan.goal` or `plan.artifact_goal` | Original description request. The literal label remains on the ordinary goal or the bounded subject. |
| `nominal` | 1 | ref to `syntax.nominal` | Grammatical target bearing the article. |
| `article` | 1 | `a`, `an`, `the` | Determines which alternate lookup has appropriate semantics. |
| `label` | 1 | string | Conservatively recovered, article-free target spelling. |

### `plan.lexical_alternative`

A dictionary lookup may consider an attested form of the requested noun. The original goal, spelling and constituency remain available for verification.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `goal` | 1 | `plan.goal` | Original lexical definition request. |
| `phrase` | 1 | `sem.nominal_phrase` | Complete bare term supplied by the user. |
| `path` | 1 | `ground.path_result` | Result of the declared lexical graph query. |
| `edge` | 1 | `kb.edge` | Attributed noun-form relation from the exact source form to the candidate lemma. |
| `label` | 1 | string | Candidate dictionary headword. |

### `plan.label_choice`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `alternative` | 1 | ref to `plan.label_alternative` or `plan.lexical_alternative` | Grounding evidence for the additional probe. |
| `exact` | 1 | ref to `plan.step` | Original exact-label lookup, which has priority. |
| `identity` | 0–1 | ref to `graph.label_identity_result` | Separate exact-label identity observation when an article-bearing title alternate was admitted. |
| `fallback` | 1 | ref to `plan.step` | Probe for a description after `the`, or a noun-kind sense after `a/an`. |

### `plan.goal`

Grounded request for a relation and label, attributed to the originating clause.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `syntax.clause` | Clause used to ground the request. |
| `relation` | 1 | atom | Requested lookup relation. |
| `label` | 1 | string | Label formed from the nominal or its exact source constituent. |
| `definition` | 0–1 | ref to `sem.definition_question` | Evidence linking a lexical-definition question to its governed term. |
| `topic_phrase` | 0–1 | ref to `sem.nominal_phrase` or `sem.tentative_nominal_phrase` | Aligned source of the complete qualified lookup topic. |
| `topic_place` | 0–1 | ref to `ground.place_qualified` | Geographic proof for the exact `in` qualifier of that topic. |
| `property_source` | 0–1 | ref to `syntax.relation`, `session.focus` or `sem.reference` | Current relation, inherited property or resolved owner of the requested property. |
| `property_nominal` | 0–1 | ref to `syntax.nominal` | Current property noun used with a resolved owner. |
| `context` | 0–1 | ref to `session.focus` | Previous frame that supplied the missing relation. |
| `right_label` | 0–1 | string | When present, the second lookup label. The first operand is in `label`. |
| `criterion` | 0–1 | atom | Explicit categorical comparison property, when requested. |
| `surface_occurrence` | 0–1 | ref to `tool.surface_occurrence_result` | Exact region-verified lexical head used for the original factual argument. |

### `plan.method`

A reusable method declaration. An explicit categorical criterion requires a unique scoped graph method. For flat record lookups the rules select a single method. They first consider methods with the same relation, then fall back to methods with no relation when there is no scoped match. The chosen tier must contain exactly one eligible method. A tie in the scoped tier blocks fallback.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `operation` | 1 | atom | Operation offered by the method. Active operations are `lookup` and `graph_lookup`. |
| `limit` | 1 | integer 1–99 | Maximum retained lookup evidence records. |
| `relation` | 0–1 | atom | Relation scope for method eligibility. Omit for the fallback tier. |
| `predicate` | 0–1 | string | Full IRI of the outgoing graph predicate. |
| `subject_namespace` | 0–1 | string | Namespace in which the graph subject must resolve uniquely. |

### `plan.method_candidate`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `goal` | 1 | ref to `plan.goal`, `plan.extract_goal`, or `plan.artifact_goal` | Goal for which the method is eligible. |
| `method` | 1 | ref to `plan.method` or `plan.extract_method` | The declaration that met the applicability conditions. |
| `tier` | 1 | `scoped`, `default` | Comparison tier assigned by the applicability rule. |

### `plan.method_preference`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `preferred` | 1 | `scoped`, `default` | Tier that takes precedence when both tiers have eligible candidates. |
| `over` | 1 | `scoped`, `default` | Lower tier. Self-preferences have no effect. |

### `plan.method_dominance`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `goal` | 1 | ref to `plan.goal`, `plan.extract_goal`, or `plan.artifact_goal` | Shared owner of the two candidates. |
| `preferred` | 1 | ref to `plan.method_candidate` | Candidate on the higher side of the preference. |
| `over` | 1 | ref to `plan.method_candidate` | Candidate eliminated by this comparison. |
| `preference` | 1 | ref to `plan.method_preference` | Policy wire licensing this comparison. |

### `plan.method_survivor`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `goal` | 1 | ref to `plan.goal`, `plan.extract_goal`, or `plan.artifact_goal` | Goal whose candidates were compared. |
| `candidate` | 1 | ref to `plan.method_candidate` | Eligible method with no incoming dominance result. |

### `plan.selection`

Internal evidence for the unique method selection. Lookup and extraction expansion use this choice as a premise.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `goal` | 1 | ref to `plan.goal`, `plan.extract_goal`, or `plan.artifact_goal` | Goal to expand. |
| `method` | 1 | ref to `plan.method` or `plan.extract_method` | Winning declared method. |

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
| `goal` | 1 | ref to `plan.goal` or `plan.artifact_goal` | Grounded goal being implemented. |
| `method` | 1 | ref to `plan.method` | Selected method. |
| `operation` | 1 | atom | Operation to lower. Lowering supports `lookup` and `graph_lookup`. |
| `label` | 1 | string | Label passed to lookup. |
| `relation` | 1 | atom | Relation passed to lookup. |
| `limit` | 1 | integer 1–99 | Evidence bound copied from the selected method. |
| `bound` | 0–1 | ref to `plan.output_bound` | Sentence obligation on a bounded description lookup. |
| `subject` | 0–1 | ref to `plan.description_subject` | Grounded nominal and literal label shared by any exact and fallback probes. |
| `predicate` | 0–1 | string | Full IRI of the outgoing graph predicate. |
| `subject_namespace` | 0–1 | string | Namespace in which the graph subject must resolve uniquely. |

## Named article summaries

A bounded opening excerpt, attributed to a source record. An edition profile identifies whether the record contains article text or an opening extract derived from the first nonempty physical line. A source-qualified miss can use an explicitly declared alternate edition.

### `ground.article_edition`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `name` | 1 | string | Matched source expression. |
| `edition` | 1 | atom | Requested source edition. |

### `ground.article_publication_name`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `publication` | 1 | ref to `syntax.nominal` | Candidate publication phrase. |
| `name` | 1 | string | Publication phrase reconstructed from the nominal. |

### `ground.article_selection`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `clause` | 1 | ref to `syntax.clause` | Summary directive. |
| `summary` | 1 | ref to `syntax.nominal` | Grammatical object of the directive. |
| `publication` | 1 | ref to `syntax.nominal` | Matched publication expression. |
| `link` | 1 | ref to `syntax.relation` | Source attachment. |
| `edition` | 1 | atom | Requested source edition. |

### `ground.article_title`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `clause` | 1 | ref to `syntax.clause` | Summary directive. |
| `selection` | 1 | ref to `syntax.relation` | Clause or nominal attachment selecting the title. |
| `query` | 1 | ref to `sem.terminal_constituent_query` | Check that the grounded title consumes the source tail. |
| `edition` | 1 | atom | Requested source edition. |

### `plan.article_title_unverified`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `check` | 1 | ref to `sem.terminal_constituent_check` | Unsuccessful title alignment. No article lookup is formed. |

### `plan.article_summary`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `clause` | 1 | ref to `syntax.clause` | Summary directive. |
| `selection` | 1 | ref to `syntax.relation` | Attachment selecting an article title. |
| `title_check` | 1 | ref to `sem.terminal_constituent_check` | Matched source-tail check for this selection and title. |
| `edition` | 1 | atom | Requested source edition. |
| `label` | 1 | string | Article title for exact lookup. |

### `plan.article_source`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | atom | Required knowledge-record source. |
| `relation` | 1 | atom | Required text relation. |
| `url_prefix` | 1 | string | Required article URL prefix. |
| `name` | 1 | string | Edition attribution. |

### `plan.article_source_route`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `plan.article_source` | Declared source profile. |
| `result_status` | 1 | atom | Result classification when this route yields a usable extract. |

### `plan.article_lookup_policy`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `lookup_limit` | 1 | integer | Maximum records examined per route, with at least two to detect ambiguity. |
| `min_sentences` | 1 | integer | Minimum number of complete excerpt sentences. |
| `url_suffix_pattern` | 1 | string | Pattern matched against the entire suffix after the source URL prefix. |
| `missing` | 1 | atom | Result when all routes return empty. |
| `ambiguous` | 1 | atom | Result for multiple candidate records. |
| `invalid` | 1 | atom | Result when source or excerpt validation fails. |
| `unavailable` | 1 | atom | Result when the store is unavailable. |

### `plan.article_edition`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `edition` | 1 | atom | Requested edition identifier. |
| `route` | 1+ | ref to `plan.article_source_route` | Lookup order. Each empty lookup advances to the next route. Ambiguous records and invalid evidence end the lookup. |
| `lookup_policy` | 1 | ref to `plan.article_lookup_policy` | Lookup bounds and failure classifications. |
| `name` | 1 | string | Requested edition name. |

### `tool.article_summary`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `input` | 1+ | ref | Goal, edition, ordered routes, source profiles, lookup policy, and extract policy. |
| `goal` | 1 | ref to `plan.article_summary` | Request to execute. |
| `edition` | 1 | ref to `plan.article_edition` | Lookup and fallback policy. |
| `policy` | 1 | ref to `cnl.excerpt_policy` | Configured source-span selector. |
| `limit` | 1 | integer | Maximum selected sentences. |

### `tool.article_summary_result`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `invocation` | 1 | ref to `tool.article_summary` | Invocation that retrieved the article evidence. |
| `status` | 1 | atom | Lookup or extract outcome, including coverage of a successful extract. |
| `label` | 1 | string | Requested title. |
| `requested` | 1 | string | Requested edition name. |
| `edition` | 0–1 | string | Actual edition of the selected record. |
| `evidence` | 0–1 | ref to `kb.record` | Selected record with attributed source text. |
| `url` | 0–1 | string | Article URL from the selected record. |
| `text` | 0–1 | string | Selected complete sentences. |
| `span` | 0+ | ref to `cnl.source_span` | Exact source offsets for the selected sentences. |

## Arithmetic planning

SOP grounds an admitted clause and a source interval of up to 256 UTF-16 code units. Supported entry points include a literal expression, a calculation imperative, and a question such as “What is (12 + 4) × 3?” The expression-analysis stage runs a neutral parser against declared spellings, grouping, fixity, and binding powers. It records exact token offsets, whitespace gaps, and the parsed tree. The parser caps expressions at 40 tokens and also bounds tree depth. [Expression request rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/expression-analysis/request.sop) · [Neutral parser](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/runtime/expression-ir.mjs)

Expression validation checks the complete source and tree evidence, then publishes witnesses that planning rechecks against the current records. Planning owns arithmetic authorization, including the distinction between a literal and a calculation. SOP maps the verified operators to arithmetic primitives, including the expansion of “percent of” to division by 100 followed by multiplication. [Validation rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/expression-validation/ir-proof.sop) · [Arithmetic authorization and lowering](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/expression-authority.sop)

### `ground.expression`

Grounded source candidate. Its exact text, original turn, and bounds support a separate `tool.parse_expression_ir` invocation. The candidate can remain unplanned if validation or request scope fails.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `syntax.clause` | Clause used to ground the expression. |
| `input` | 1 | ref to `expr.grammar` | Declared neutral lexical and operator grammar. |
| `text` | 1 | string | Captured expression. |
| `presentation` | 1 | `plain`, `bare` | Grounded presentation request. Both modes currently use the same value-only success template. |
| `turn` | 0–1 | ref to `turn.input` | Original unmodified turn for a live expression request. |
| `start` | 0–1 | integer ≥ 0 | Inclusive absolute UTF-16 start of the captured expression. |
| `end` | 0–1 | integer ≥ 1 | Exclusive absolute UTF-16 end of the captured expression. |
| `scope` | 0–1 | ref to `ground.answer_content_scope` | Provisional content region, if a separate answer format was supplied. |
| `question_start` | 0–1 | integer | UTF-16 start of the opening question marker when the admitted expression frame is interrogative. The planner aligns it with the original clause before classifying prelude context. |
| `application_value` | 0–1 | ref to `tool.action_source_value` | Argument-role occurrence supplying this independent numeric parse. Its full application must close before it can compile. |

### `plan.arithmetic_node`

One node of the expression tree. A literal carries `literal`. A binary operation carries `left` and `right` in operand order.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `op` | 1 | `literal`, `add`, `subtract`, `multiply`, `divide` | Operation represented by the node. |
| `literal` | 0–1 | string | Decimal literal. |
| `left` | 0–1 | ref to `plan.arithmetic_node` | Left operand. |
| `right` | 0–1 | ref to `plan.arithmetic_node` | Right operand. |

### `plan.arithmetic_goal`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `ground.expression` or `ground.application_authority` | Provenance for a closed expression or a closed application with ordered argument roles. |
| `root` | 1 | ref to `plan.arithmetic_node` | Root of the expression tree. |
| `presentation` | 1 | `plain`, `bare` | Presentation requested by the grounding rule. |
| `parse` | 0–1 | ref to `expr.parse_result` | Original neutral parse authorized by SOP. Legacy staged plan fixtures may omit it. |

### `plan.arithmetic_step`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `goal` | 1 | ref to `plan.arithmetic_goal` | Grounded request. |
| `root` | 1 | ref to `plan.arithmetic_node` | Tree root to lower. |
| `presentation` | 1 | `plain`, `bare` | Presentation copied from the goal. |

### `plan.arithmetic_mapping`

Internal lowering state that allocates an address before its operation runs.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `node` | 1 | ref to `plan.arithmetic_node` | AST node being lowered. |
| `value` | 1 | ref to `tool.arithmetic_value` | Address allocated for that node's result. |

## Sequence planning

Sequence rules ground adjacent differences, adjacent percentage changes, and ordinal values from a single bracketed list. The original literal supplies signed decimal samples in source order. Samples are separated by commas or whitespace. The scanner accepts 2–256 samples with up to 80 digits per sample. The rate wording assumes one index step between samples. Time units, annualization, and uneven spacing are outside these rules. An ordinal counts positions from one. When the first sample has index zero, the tenth position has index nine. [Sequence schema](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/schema/planning/sequence.sop) · [Grounding rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/sequence.sop) · [Sequence primitive](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/runtime/sequence.mjs)

### `ground.sequence_request`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `word` | 1 | string | Request cue matched against an admitted nominal. |
| `operation` | 1 | `differences`, `percentages` | Adjacent change operation selected by the cue. |

### `ground.sequence_verb`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `word` | 1 | string | Verb accepted by a sequence imperative rule. |

### `ground.sequence_start`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `marker` | 1 | string | Relation marker of a starting-index declaration. |
| `word` | 1 | string | Head of the starting-index nominal. |

### `plan.sequence_goal`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `syntax.clause` | Grounded request clause. |
| `operation` | 1 | `differences`, `percentages`, `project` | Requested sequence calculation. |
| `anchor` | 1 | string | Expected source text immediately before the bracketed literal. |
| `extended_anchor` | 0–1 | string | Alternate source text immediately before the literal. |
| `position` | 0–1 | integer ≥1 | Requested ordinal position for `project`. |
| `start` | 0–1 | integer | Index of the first sample for `project`. |
| `explicit_start` | 0–1 | boolean | Indicates whether the start index was stated. The tool verifies an explicit index against the source. |

### `plan.sequence`

Inherits every `plan.sequence_goal` slot with the same cardinalities and carries one additional reference.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `syntax.clause` | Grounded request clause. |
| `operation` | 1 | `differences`, `percentages`, `project` | Requested sequence calculation. |
| `anchor` | 1 | string | Expected source text immediately before the bracketed literal. |
| `extended_anchor` | 0–1 | string | Alternate source text immediately before the literal. |
| `position` | 0–1 | integer ≥1 | Requested ordinal position for `project`. |
| `start` | 0–1 | integer | Index of the first sample for `project`. |
| `explicit_start` | 0–1 | boolean | Indicates whether the start index was stated. The tool verifies an explicit index against the source. |
| `goal` | 1 | ref to `plan.sequence_goal` | Grounded request being lowered. |

## Literal text transformation planning

The rules require admitted syntax and a complete supported request shape in the original turn. They capture an explicit payload from double quotes or a supported colon delimiter. “Spell backwards” also accepts a single unquoted word. A unique candidate becomes a goal. Stage rules select the operation and delimit the payload. [Text transformation schema](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/schema/planning/text-transform.sop) · [Grounding rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/text-transform.sop)

### `plan.text_payload`

Common slots inherited by both the goal and the step.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `mode` | 1 | `repeat`, `reverse`, `count`, `insert_after_word` | Text operation. |
| `text` | 1 | string | Literal text captured from the source. |
| `argument` | 0–1 | string | Literal substring to count or text to insert. Required by those two modes. |

### `plan.text_goal`

Inherits `plan.text_payload` and adds provenance references.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `mode` | 1 | `repeat`, `reverse`, `count`, `insert_after_word` | Text operation. |
| `text` | 1 | string | Literal text captured from the source. |
| `argument` | 0–1 | string | Literal substring to count or text to insert. Required by those two modes. |
| `source` | 1 | ref to `turn.input` | Original turn containing the command and payload. |
| `syntax` | 0–1 | ref to `syntax.clause` | Clause supplying syntactic evidence for the command. |
| `application` | 0–1 | ref to `ground.application_authority` | Shared ordered argument authority when the command is compiled as an application. |
| `source_application` | 0+ | ref to `sem.source_application` | Complete declared source forms that agree on exact action and ordered quote intervals. |
| `source_seal` | 0–1 | ref to `ground.source_tape_seal` | Required validation evidence for the source-form authority path. |
| `legacy_application` | 0+ | ref to `ground.application_authority` | Independent syntax-backed application that agreed on the same literal intervals and result. |
| `source_first` | 0–1 | ref to `source.literal_region` | Frozen original literal region in the first tool port. |
| `source_second` | 0–1 | ref to `source.literal_region` | Frozen original literal region in the second tool port. |
| `source_scope` | 0–1 | ref to `ground.source_answer_scope` | Frozen source-backed reply scope, when the request includes a presentation requirement. |

### `ground.text_candidate`

Internal grounding candidate. Inherits all `plan.text_goal` slots and adds none.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `mode` | 1 | `repeat`, `reverse`, `count`, `insert_after_word` | Text operation. |
| `text` | 1 | string | Literal text captured from the source. |
| `argument` | 0–1 | string | Literal substring to count or text to insert. Required by those two modes. |
| `source` | 1 | ref to `turn.input` | Original turn containing the command and payload. |
| `syntax` | 0–1 | ref to `syntax.clause` | Clause supplying syntactic evidence for the command. |
| `application` | 0–1 | ref to `ground.application_authority` | Shared ordered argument authority when the command is compiled as an application. |
| `source_application` | 0+ | ref to `sem.source_application` | Complete declared source forms that agree on exact action and ordered quote intervals. |
| `source_seal` | 0–1 | ref to `ground.source_tape_seal` | Required validation evidence for the source-form authority path. |
| `legacy_application` | 0+ | ref to `ground.application_authority` | Independent syntax-backed application that agreed on the same literal intervals and result. |
| `source_first` | 0–1 | ref to `source.literal_region` | Frozen original literal region in the first tool port. |
| `source_second` | 0–1 | ref to `source.literal_region` | Frozen original literal region in the second tool port. |
| `source_scope` | 0–1 | ref to `ground.source_answer_scope` | Frozen source-backed reply scope, when the request includes a presentation requirement. |

### `plan.text_step`

Inherits `plan.text_payload` and adds one reference.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `mode` | 1 | `repeat`, `reverse`, `count`, `insert_after_word` | Text operation. |
| `text` | 1 | string | Literal text captured from the source. |
| `argument` | 0–1 | string | Literal substring to count or text to insert. Required by those two modes. |
| `goal` | 1 | ref to `plan.text_goal` | Grounded transformation. |

## Source-bound extraction planning

Grounding joins an explicit summary directive to an admitted passage. Refinement uses the shared method selection rules to pick a compatible extraction method and resolve the sentence count. [Grounding rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/extract-source.sop) · [Refinement rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/plan-refinement/extract.sop)

### `ground.extract_request`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `syntax.clause` | Standalone summary directive. |
| `passage` | 1 | ref to `turn.passage` | Supplied passage identified by the envelope. |
| `object` | 1 | ref to `syntax.nominal` | Directive object referring to the supplied source. |
| `listener` | 0–1 | ref to `syntax.nominal` | Bare second-person subject verified for a modal request. Budget rules exclude this nominal from their source and count checks. |
| `selector` | 0–1 | ref to `sem.supplied_selector` | Aligned source selector consumed from the directive modifier when present. |
| `relative` | 0–1 | ref to `sem.supplied_relative` | Proof of the exact source-relative occurrence consumed by this request. |
| `relative_clause` | 0+ | ref to `syntax.clause` | Source-relative clauses proven by the attached role. These are accounted for when checking the remaining clauses. |
| `relative_edge` | 0+ | ref to `syntax.relation` | Owning source-relative edges. Remaining relations still require separate grounding. |
| `nominal_operation` | 0–1 | ref to `sem.supplied_nominal_operation` | Bound nominal-operation proof when the request names the result. |
| `artifact` | 0–1 | ref to `syntax.nominal` | Requested result nominal, such as “summary.” Its count or separate budget is resolved by the extraction planner. |
| `participant` | 0+ | ref to `syntax.nominal` | Participants and any separate quantity nominal accounted for by the verified request frame. |
| `source_edge` | 0+ | ref to `syntax.relation` | Closed source, recipient, and quantity relations of the nominal-operation frame. |

### `ground.extract_limit`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `syntax.clause` | Directive that governs the count. |
| `passage` | 1 | ref to `turn.passage` | Passage the count applies to. |
| `nominal` | 1 | ref to `syntax.nominal` | Attached sentence-count phrase. |
| `token` | 1 | string | Count word or digits taken from the phrase. |
| `mode` | 1 | `max`, `exact` | Maximum or exact sentence count. |
| `selector` | 0–1 | ref to `sem.supplied_selector` | Aligned source selector consumed from the directive modifier when present. |
| `relative` | 0–1 | ref to `sem.supplied_relative` | Proof of the exact source-relative occurrence consumed by this request. |
| `attachment` | 0–1 | ref to `sem.supplied_attachment` | Original attachment given a task-output interpretation under the shared policy. |
| `nominal_operation` | 0–1 | ref to `sem.supplied_nominal_operation` | Bound nominal-operation proof when the request names the result. |

### `ground.extract_number`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `word` | 1 | string | Recognized number word. |
| `value` | 1 | integer 1–99 | Count represented by the word. |

### `plan.artifact_revision_policy`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `default_limit` | 1 | integer 1–99 | Default target sentence budget for a shortening request. |

### `plan.artifact_target_proof`

The planning-stage join verifies that the selector, turn, object and lexical span describe the same occurrence. Plans consume the proof alongside the chosen artifact candidate.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `target` | 1 | `sem.artifact_target` | Target whose lexical selection was verified. |

### `plan.artifact_selection_proof`

Internal evidence that a selected artifact belongs to the current request and comes from the immediately preceding turn. A revision can report that it found prior text after this proof, even when the requested format is unsupported.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `reference` | 1 | `sem.artifact_reference` | Selection verified against the active turn, context, target and carried delivery. |

### `plan.artifact_revision_binding`

Internal proof that the selected artifact request has a matching lexical form and a single governed object. The same binding licenses both default and explicit revision limits.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `reference` | 1 | `sem.artifact_reference` | Selected artifact reference. |
| `target` | 1 | `sem.artifact_target` | Target of the selected reference. |
| `source` | 1 | `syntax.clause` | Clause that matched the revision form. |
| `object` | 1 | `syntax.nominal` | Single complement governed by the clause. |
| `artifact` | 1 | `session.artifact` | Carried text selected for revision. |
| `operation` | 1 | enum | Direction of change verified against the lexical form. |

### `plan.artifact_revision_limit`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `reference` | 1 | `sem.artifact_reference` | Selected artifact the limit applies to. |
| `token` | 1 | string | Source count awaiting interpretation. |

### `plan.artifact_revision_outcome`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `target` | 1 | `sem.artifact_target` | Revision target that could not be executed. |
| `status` | 1 | enum | Missing or ambiguous artifact, unsupported expansion or unsupported constraint. |

### `ground.document_act_frame`

A declared verb form, grammatical attachment and object port that license a communicative act.

| Attribute | Cardinality | Type or values |
| --- | --- | --- |
| `verb` | 1 | string |
| `attachment` | 1 | infinitival, participial |
| `object_port` | 1 | direct, prepositional |
| `object_marker` | 0–1 | string |
| `act` | 1 | request |

### `ground.document_act_head`

Matches a source predicate and its governing edge to one declared lexical frame.

| Attribute | Cardinality | Type or values |
| --- | --- | --- |
| `goal` | 1 | plan.document_goal |
| `predicate` | 1 | syntax.clause |
| `evidence` | 1 | syntax.relation |
| `frame` | 1 | ground.document_act_frame |

### `ground.document_object_port`

The request frame identifies an object in the syntax graph. A direct complement and an object of a preposition share this contract. For a qualified object, the semantic phrase must identify the same root, governor and grammatical role before the planner can bind its text.

| Attribute | Cardinality | Type or values |
| --- | --- | --- |
| `goal` | 1 | plan.document_goal |
| `act` | 1 | request |
| `predicate` | 1 | syntax.clause |
| `evidence` | 1 | syntax.relation |
| `governor` | 1 | syntax.clause or syntax.relation |
| `role` | 1 | complement or relation_target |
| `object_source` | 1 | syntax.nominal |
| `object_relation` | 0–1 | syntax.relation |

### `plan.document_act`

The communication act and its requested object, linked to the original predicate, nominal and governing syntax.

| Attribute | Cardinality | Type or values |
| --- | --- | --- |
| `goal` | 1 | plan.document_goal |
| `act` | 1 | request |
| `object` | 1 | string |
| `predicate` | 1 | syntax.clause |
| `evidence` | 1 | syntax.relation |
| `object_source` | 1 | syntax.nominal |
| `object_relation` | 0–1 | syntax.relation |
| `object_phrase` | 0–1 | sem.nominal_phrase |
| `object_qualifier_nominal` | 0+ | syntax.nominal |
| `object_qualifier` | 0+ | syntax.relation |

For a qualified object, `object` is the exact source phrase. The qualifier references identify its descendant nominals and the owning relations accounted for by the act. The prepositional object port uses `object_relation` for the separate edge from the predicate to the object.

### `plan.document_act_ready`

An executable document goal with one proved act and its optional addressee.

| Attribute | Cardinality | Type or values |
| --- | --- | --- |
| `goal` | 1 | plan.document_goal |
| `action` | 1 | plan.document_act |
| `format` | 1 | email, letter, note, message |
| `audience` | 0–1 | string |

### `plan.document_act_step`

A refinement binding a verified act, its object and its optional addressee to a concrete layout.

| Attribute | Cardinality | Type or values |
| --- | --- | --- |
| `ready` | 1 | plan.document_act_ready |
| `object` | 1 | string |
| `audience` | 0–1 | string |
| `audience_role` | 0–1 | plan.document_role |
| `register_source` | 0–1 | plan.document_register |
| `layout` | 1 | cnl.document_act_layout |

### `cnl.document_act_layout`

A document layout licensed to realize a specific act in a particular format.

| Attribute | Cardinality | Type or values |
| --- | --- | --- |
| `format` | 1 | email, letter, note, message, announcement, post |
| `address` | 0–1 | recipient, salutation |
| `addressed` | 1 | boolean |
| `template` | 1 | cnl.template |
| `act` | 1 | request |
| `register` | 0–1 | atom |

### `plan.register_policy`

Licenses a rendering register for specified tone words, document formats and a communicative act. The installed policy maps “formal” and “professional” request emails and letters to the formal register.

| Attribute | Cardinality | Type or values |
| --- | --- | --- |
| `tone` | 1+ | string |
| `format` | 1+ | atom |
| `act` | 1 | atom |
| `register` | 1 | atom |

### `plan.document_register`

Binds one tone role and one matching policy to the document act whose layout will use the register.

| Attribute | Cardinality | Type or values |
| --- | --- | --- |
| `action` | 1 | plan.document_act |
| `role` | 1 | plan.document_role |
| `policy` | 1 | plan.register_policy |
| `register` | 1 | atom |

### `plan.document_layout_register`

Internal layout selector for a ready act. A standard layout has no register selection. A registered layout carries the selection and its required register.

| Attribute | Cardinality | Type or values |
| --- | --- | --- |
| `ready` | 1 | plan.document_act_ready |
| `selection` | 0–1 | plan.document_register |
| `register` | 0–1 | atom |

### `plan.document_goal`

A request to draft a document. Its format can be recognized before the requested content is known.

| Attribute | Cardinality | Type or values |
| --- | --- | --- |
| `request` | 1 | turn.input |
| `clause` | 1 | syntax.clause |
| `artifact` | 1 | syntax.nominal |
| `format` | 1 | email, letter, note, message, announcement, post |

### `plan.document_role`

A requested feature of the document and the syntactic edge or supplied passage that supports it.

| Attribute | Cardinality | Type or values |
| --- | --- | --- |
| `goal` | 1 | plan.document_goal |
| `role` | 1 | audience, tone, content, purpose |
| `value` | 1 | string |
| `evidence` | 1 | syntax.nominal, syntax.relation, turn.passage |
| `target` | 0–1 | syntax.nominal |
| `predicate` | 0–1 | syntax.clause |

### `ground.document_scope`

Groups the source nodes accounted for by a goal so additional obligations can block execution. Owned qualifier nominals join the targets, and owned qualifier edges join the object relations.

| Attribute | Cardinality | Type or values |
| --- | --- | --- |
| `goal` | 1 | plan.document_goal |
| `evidence` | 0+ | syntax.nominal, syntax.relation, turn.passage |
| `target` | 0+ | syntax.nominal |
| `predicate` | 0+ | syntax.clause |
| `object_relation` | 0+ | syntax.relation |

### `ground.document_single_artifact`

A single document nominal admitted by the authoring grammar.

| Attribute | Cardinality | Type or values |
| --- | --- | --- |
| `artifact` | 1 | syntax.nominal |

### `plan.document_hole`

An unresolved requirement. A goal with a hole cannot license a completed draft.

| Attribute | Cardinality | Type or values |
| --- | --- | --- |
| `goal` | 1 | plan.document_goal |
| `reason` | 1 | missing_content, unbound_scope, ambiguous_audience, unsupported_tone, unverified_purpose, unsupported_act_format |
| `evidence` | 0–1 | syntax.clause, syntax.nominal, syntax.relation, syntax.coordination, plan.document_role |

### `plan.document_ready`

A draft with an explicitly supplied body and resolved supported constraints.

| Attribute | Cardinality | Type or values |
| --- | --- | --- |
| `goal` | 1 | plan.document_goal |
| `format` | 1 | email, letter, note, message, announcement, post |
| `audience` | 0–1 | string |
| `content` | 1 | string |
| `content_role` | 1 | plan.document_role |

### `plan.document_address`

Classifies a verified audience phrase before selecting an addressed layout. A descriptive phrase can be retained unchanged in a recipient header.

| Attribute | Cardinality | Type |
| --- | --- | --- |
| `role` | 1 | plan.document_role |
| `mode` | 1 | recipient, salutation |

### `plan.document_step`

A selected layout, its supported input values and their provenance.

| Attribute | Cardinality | Type or values |
| --- | --- | --- |
| `ready` | 1 | plan.document_ready |
| `passage` | 1 | turn.passage |
| `content` | 1 | string |
| `audience` | 0–1 | string |
| `audience_role` | 0–1 | plan.document_role |
| `layout` | 1 | cnl.document_layout |

### `plan.document_evidence`

Connects the authorized literal body to its original source before selecting a layout.

| Attribute | Cardinality | Type or values |
| --- | --- | --- |
| `ready` | 1 | plan.document_ready |
| `passage` | 1 | turn.passage |

### `cnl.document_layout`

Associates a document format and recipient requirement with a CNL template.

| Attribute | Cardinality | Type or values |
| --- | --- | --- |
| `format` | 1 | email, letter, note, message, announcement, post |
| `address` | 0–1 | recipient, salutation |
| `addressed` | 1 | boolean |
| `template` | 1 | cnl.template |

### `tool.template_render`

Executes a selected CNL template over scalar fields of its bound source wire.

| Attribute | Cardinality | Type or values |
| --- | --- | --- |
| `source` | 1 | ref |
| `template` | 1 | cnl.template |
| `input` | 1+ | ref |

### `tool.template_result`

The exact text produced by a particular template invocation.

| Attribute | Cardinality | Type or values |
| --- | --- | --- |
| `invocation` | 1 | tool.template_render |
| `value` | 1 | string |
| `required_count` | 0–1 | integer ≥1 |

### `tool.template_unit`

A template component located by its exact UTF-16 offsets in the render result.

| Attribute | Cardinality | Type or values |
| --- | --- | --- |
| `result` | 1 | ref to `tool.template_result` |
| `text` | 1 | string |
| `start` | 1 | integer ≥0 |
| `end` | 1 | integer ≥1 |
| `field` | 1 | atom |
| `budget` | 1 | `sentence`, `structural` |

### `plan.extract_goal`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `syntax.clause` | Grammatical evidence for the request. |
| `passage` | 1 | ref to `turn.passage` or `session.artifact` | Text on which the extraction operates. |
| `reference` | 0–1 | `sem.artifact_reference` | Prior delivery selected for a revision request. |
| `strict_reduction` | 0–1 | boolean | Require a proper subset of source sentences and a shorter public text. |
| `mode` | 1 | `max`, `exact` | Whether the count is a maximum or an exact requirement. |
| `limit` | 0–1 | integer 1–99 | Explicit sentence count. An omitted maximum uses the selected method's default. |
| `selector` | 0–1 | ref to `sem.supplied_selector` | Aligned source selector consumed from the directive modifier when present. |
| `relative` | 0–1 | ref to `sem.supplied_relative` | Proof of the exact source-relative occurrence consumed by this request. |
| `attachment` | 0–1 | ref to `sem.supplied_attachment` | Original attachment given a task-output interpretation under the shared policy. |
| `nominal_operation` | 0–1 | ref to `sem.supplied_nominal_operation` | Bound nominal-operation proof when the request names the result. |

### `plan.extract_method`

Declares extraction bounds, ranking preferences, and the sentence separator. The ranker scores content-word recurrence across unique sentences and adds a lead bonus to the first sentence.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `mode` | 0–1 | `max`, `exact` | Scope of a mode-specific method. Omit for a default method. |
| `default_limit` | 1 | integer 1–32 | Sentence limit when the request supplies no count. |
| `max_limit` | 1 | integer 1–32 | Largest allowed output sentence count. |
| `max_chars` | 1 | integer 1–50,000 | Largest allowed passage in UTF-16 code units. |
| `max_sentences` | 1 | integer 1–256 | Largest allowed number of source sentences. |
| `recurrence_weight` | 1 | integer 0–1,000 | Weight applied to mean content-word recurrence. |
| `lead_bonus` | 1 | integer 0–10,000 | Score added to the first source sentence. |
| `stop_word` | 0+ | string | Word excluded from the recurrence calculation. |
| `separator` | 1 | string | Nonempty whitespace used to join selected sentences. |

### `plan.extract_step`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `goal` | 1 | ref to `plan.extract_goal` | Grounded extraction request. |
| `passage` | 1 | ref to `turn.passage` or `session.artifact` | Passage bound to this step. |
| `method` | 1 | ref to `plan.extract_method` | Selected bounded extraction method. |
| `strict_reduction` | 0–1 | boolean | Require a proper subset of source sentences and a shorter public text. |
| `mode` | 1 | `max`, `exact` | Requested count semantics. |
| `limit` | 1 | integer ≥1 | Explicit or default sentence count checked by the tool. |
| `required_unit` | 0+ | ref to `session.required_unit` | Exact ranges of the selected artifact that the extraction must preserve. |

## Artifact requests

These wires form the first-stage vocabulary for a constructive directive. A grounded goal identifies the requested artifact even when the installed planner has no method for producing it. The original grammatical object and its owning clause stay accessible by reference. [Grounding rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/artifact.sop)

### `ground.artifact_word`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `role` | 1 | `verb`, `object`, `quantity` | Grammatical role in which the entry applies. |
| `word` | 1 | string | Case-folded lexical form. |
| `number` | 0–1 | `singular`, `plural`, `unspecified` | Agreement constraint for a noun or quantity word. |
| `value` | 1 | atom | Canonical artifact, verb meaning or quantity represented by this word. |

### `ground.artifact_request`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `syntax.clause` | Owning directive. |
| `object` | 1 | ref to `syntax.nominal` | Direct grammatical object naming the artifact. |
| `artifact` | 1 | atom | Canonical kind from the object vocabulary. |
| `participant` | 0+ | refs to `syntax.nominal` | Request participants kept distinct from the artifact and its topic. |

### `ground.artifact_quantity`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `object` | 1 | ref to `syntax.nominal` | Noun whose quantity was inspected. |
| `amount` | 1 | atom | Exact supported integer token, or `unspecified` for a licensed noun phrase without an explicit count. |

### `ground.artifact_attachment`

An internal ownership witness shared by ordinary and named artifact topics. An explicit relation can originate at the directive or its artifact object. Its topic must be distinct from the object and request participants. An ambiguous clause attachment is accepted only with one artifact complement and no listener or recipient. The goal rules check the remaining request structure separately.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `request` | 1 | ref to `ground.artifact_request` | Admitted request that owns the topic. |
| `relation` | 1 | ref to `syntax.relation` | Owned relation whose marker is tested by each consumer. |
| `topic` | 1 | ref to `syntax.nominal` | Bound topic nominal. |
| `marker` | 1 | enum | Licensed relation marker (`about`, `on`, `in`, or `of`). |
| `ownership` | 1 | `explicit`, `sole_object` | Explicit ownership or a single eligible object with an ambiguous clause attachment. |

### `sem.reference_form`

Declares which English surface forms can introduce a referring mention.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `token` | 1+ | `string` | Exact surface spelling of the referring form. |
| `field` | 1 | `head`, `dependent` | Upstream nominal slot containing the token. |
| `role` | 1 | `referent`, `possessor`, `deictic` | Use as a referent, possessor or demonstrative. |
| `resolution` | 1 | `description_focus`, `unresolved` | Installed candidate-generation policy for this form. |

### `sem.mention`

Connects one referring expression to its attested occurrence in the user turn.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | `turn.input` | Source turn containing the aligned pronoun. |
| `nominal` | 1 | `syntax.nominal` | Upstream nominal that contains this occurrence. |
| `span` | 1 | `turn.lexical_span` | Verified source-word occurrence. |
| `form` | 1 | `sem.reference_form` | Reference-form declaration licensing this surface and role. |
| `role` | 1 | `referent`, `possessor`, `deictic` | Use as a referent, possessor or demonstrative. |
| `token` | 1 | `string` | Exact surface spelling of the referring form. |

### `sem.artifact_revision_form`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `verb` | 1 | string | Verb governing the revision target. |
| `modifier` | 0–1 | string | Comparative accompanying the verb, when required. |
| `operation` | 1 | enum | Canonical direction of the requested revision. |

### `sem.artifact_request`

Identifies an operation on a previous textual delivery. Its object still needs a referent.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | `turn.input` | Input containing the directive and its target span. |
| `source` | 1 | `syntax.clause` | Clause licensing the revision request. |
| `object` | 1 | `syntax.nominal` | Grammatical target of the operation. |
| `form` | 1 | `sem.artifact_revision_form` | Lexical policy that matched the clause verb and any required comparative. |
| `operation` | 1 | enum | Requested direction of change, shorten or expand. |

### `sem.artifact_name`

An English head word eligible to refer to a delivered artifact. Default rows cover conventional generic and specific terms. An artifact actually available from the preceding turn supplies its type as a further exact name. The same type can be reused across planning and conversation without adding a rule per document format.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `name` | 1+ | atom | Admitted nominal head or carried artifact kind. |
| `match` | 1 | exact, any | Required kind equality or eligibility across textual deliveries. |

### `sem.artifact_target`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `request` | 1 | `sem.artifact_request` | Request that needs an object. |
| `span` | 1 | `turn.lexical_span` | Source words identifying the target. |
| `selector` | 1 | `sem.mention` or `sem.artifact_name` | Aligned pronominal use or the vocabulary wire licensing this exact surface name and match mode. |
| `match` | 1 | exact, any | An exact target must agree with the carried kind. Pronouns and declared generic nouns allow any eligible textual artifact. |
| `kind` | 0–1 | atom | Surface noun licensed by a named form. |

### `sem.artifact_candidate`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | `turn.input` | Current source input shared by the target request and its aligned span. |
| `context` | 1 | `turn.context` | Numbered context that makes the previous delivery eligible. |
| `target` | 1 | `sem.artifact_target` | Source-bound target. |
| `artifact` | 1 | `session.artifact` | Previously delivered text compatible with the request. |

### `sem.artifact_reference`

The planner verifies that the reference, candidate, target, request and span belong to one current turn. Their exact context must make the selected delivery adjacent.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | `turn.input` | Current source input shared with the selected candidate. |
| `context` | 1 | `turn.context` | Same numbered context used to admit the selected candidate. |
| `target` | 1 | `sem.artifact_target` | Source-bound target. |
| `candidate` | 1 | `sem.artifact_candidate` | Candidate that justified the choice. |
| `artifact` | 1 | `session.artifact` | Selected prior delivery, including its exact text. |

### `sem.reference_site`

Records a grammatical role that can support commitment. The semantic stage exposes these witnesses even when no antecedent is selected.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | `turn.input` | Source turn whose grammar supplies the site. |
| `mention` | 1 | `sem.mention` | Source-bound occurrence under consideration. |
| `governor` | 1 | `syntax.clause`, `syntax.relation` | Syntactic governor providing role evidence. |
| `binding` | 1 | `possessive_role`, `prepositional_object` | Grammatical role demonstrated by the syntax. |

### `dialogue.current`

Current message envelope for the offline dialogue strategy.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `position` | 1 | `integer` | Conversation-local message order. |
| `prior_round` | 1 | `integer` | Round eligible to supply tentative topic evidence, or zero on the opening user turn. |
| `speaker` | 1 | `user, assistant` | Current message attribution. |
| `context` | 1 | `turn.context` | Current turn coordinate. |

### `dialogue.message`

An attributed message in the causal prefix.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `position` | 1 | `integer` | Conversation-local message order. |
| `round` | 1 | `integer` | User round to which the message belongs. |
| `speaker` | 1 | `user, assistant` | Original message speaker. |
| `text` | 1 | `string` | Original message text. |
| `evidence` | 1 | `typed, literal` | Whether saved syntax was interpreted or only the original literal is available. |
| `circuit` | 0+ | `dialogue.circuit` | Archived outgoing circuits for this message, in stage order. |

### `dialogue.circuit`

Address of an earlier message’s outgoing stage circuit.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `message` | 1 | `dialogue.message` | Message that produced the circuit. |
| `stage` | 1 | `source_analysis, syntax_to_semantics` | Stage that emitted the circuit. |

### `dialogue.history_topic`

Tentative topic evidence projected from an actual prior semantic output.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `message` | 1 | `dialogue.message` | Earlier speaker and position. |
| `circuit` | 1 | `dialogue.circuit` | Outgoing semantic circuit that produced the topic. |
| `source_id` | 1 | `string` | Scoped address of the archived semantic output, resolvable through the conversation archive. |
| `entity` | 1 | `string` | Source-aligned topic label. |
| `role` | 1 | `subject, request_object, question_subject` | Grammatical role that licensed the topic. |

### `ground.dialogue_topic_role`

A governed nominal eligible for dialogue topic verification.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `nominal` | 1 | `syntax.nominal` | Proposed topic nominal. |
| `clause` | 1 | `syntax.clause` | Its grammatical governor. |
| `role` | 1 | `subject, request_object, question_subject` | Role evaluated by the dialogue strategy. |

### `ground.dialogue_topic_head`

An aligned, governed head before dependent verification.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | `turn.input` | Current original text. |
| `nominal` | 1 | `syntax.nominal` | Topic nominal. |
| `clause` | 1 | `syntax.clause` | Its grammatical governor. |
| `span` | 1 | `turn.lexical_span` | Exact head occurrence. |
| `first` | 1 | `integer` | Head token index. |
| `start` | 1 | `integer` | Offset into the original text. |
| `head` | 1 | `string` | Verified head text. |
| `role` | 1 | `subject, request_object, question_subject` | Topic’s grammatical role. |

### `ground.dialogue_topic_prefix`

An exact dependent occurrence available for a contiguous topic phrase.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | `turn.input` | Current original text. |
| `nominal` | 1 | `syntax.nominal` | Source nominal. |
| `span` | 1 | `turn.lexical_span` | Exact dependent occurrence. |
| `occurrence` | 1 | `integer` | Dependent’s order in the nominal. |
| `start` | 1 | `integer` | Inclusive offset into the original text. |
| `end` | 1 | `integer` | Exclusive offset into the original text. |
| `next` | 1 | `integer` | Token position immediately after the dependent. |
| `text` | 1 | `string` | Exact dependent text. |

### `ground.dialogue_topic_superseded`

An earlier tentative topic displaced by a newer typed proposal in the eligible round.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `topic` | 1 | `dialogue.history_topic` | Proposal excluded from the current candidate set. |

### `ground.dialogue_reference_site`

A grammatical site eligible for tentative dialogue evidence.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | `turn.input` | Current original text. |
| `mention` | 1 | `sem.mention` | Current source-aligned referring expression. |
| `governor` | 1 | `syntax.clause, syntax.relation` | Syntactic owner of the referring expression. |

### `sem.dialogue_topic`

Source-backed topic proposal emitted by the offline dialogue strategy.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | `turn.input` | Original text containing the topic. |
| `nominal` | 1 | `syntax.nominal` | Reader nominal underlying the topic. |
| `clause` | 1 | `syntax.clause` | Syntactic governor used to determine the role. |
| `span` | 1 | `turn.lexical_span` | Exact topic head occurrence. |
| `dependent_span` | 0+ | `turn.lexical_span` | Exact preceding dependent occurrences in order. |
| `entity` | 1 | `string` | Topic label assembled from the aligned words. |
| `role` | 1 | `subject, request_object, question_subject` | Grammatical source of the tentative proposal. |

### `sem.reference_candidate`

A possible antecedent. A candidate can remain unselected.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | `turn.input` | Turn containing the mention being resolved. |
| `mention` | 1 | `sem.mention` | Source-bound occurrence under consideration. |
| `span` | 1 | `turn.lexical_span` | Verified source-word occurrence. |
| `evidence` | 1 | `session.focus`, `sem.antecedent_anchor`, `dialogue.history_topic` | Verified description focus, a governed nominal in the current turn, or a tentative prior topic. |
| `antecedent_span` | 0–1 | ref to `turn.lexical_span` | Earlier head-word occurrence for a same-turn proposal. |
| `entity` | 1 | `string` | Label of the proposed or selected referent. |
| `origin` | 1 | `previous_description`, `prior_mention`, `dialogue_topic` | Source of this antecedent hypothesis. |

### `sem.candidate_license`

Stage-local link emitted by the rule that checks the candidate's witness. Resolution uses these links to count eligible candidates.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | `turn.input` | Source turn in which the candidate was derived. |
| `mention` | 1 | ref to `sem.mention` | Occurrence whose candidate was licensed. |
| `candidate` | 1 | ref to `sem.reference_candidate` | Proposal derived from matching context evidence. |

### `sem.antecedent_anchor`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `nominal` | 1 | ref to `syntax.nominal` | Participant that may be mentioned again later. |
| `governor` | 1 | syntax clause or relation | Syntactic governor of the participant. |
| `role` | 1 | enum | Subject, direct object or prepositional object. |

### `sem.antecedent_scope_block`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `syntax.relation` | Relation whose scope prevents the current same-turn proposal rule from using the clause. |

### `sem.reference`

A committed reading with a single antecedent candidate and supporting grammatical role. The property planner requires the linked site to agree with the reference on mention, governor, and binding.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | `turn.input` | Current turn containing the selected mention. |
| `context` | 1 | `turn.context` | Current numbered context used to verify adjacent focus. |
| `candidate` | 1 | `sem.reference_candidate` | Proposed antecedent evidence. |
| `site` | 1 | `sem.reference_site` | Grammatical witness for the same mention, governor, and binding. |
| `mention` | 1 | `sem.mention` | Source-bound occurrence under consideration. |
| `governor` | 1 | `syntax.clause`, `syntax.relation` | Syntactic governor providing role evidence. |
| `binding` | 1 | `possessive_role`, `prepositional_object` | Grammatical role demonstrated by the syntax. |
| `focus` | 1 | `session.focus` | Carried, sourced discourse focus. |
| `entity` | 1 | `string` | Label of the proposed or selected referent. |

A saved planner input needs the linked site, current turn and numbered context, plus the bound resolution state and its single-candidate basis. The planner verifies that the same turn, mention, lexical occurrence and candidate occur throughout the chain. Reader-only syntax snapshots regenerate these witnesses during replay.

### `sem.candidate_set`

Collects all candidates for one mention before the interpreter classifies ambiguity.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | `turn.input` | Source turn of the collected mentions and candidates. |
| `span` | 1 | `turn.lexical_span` | Same aligned occurrence carried by the mention. |
| `mention` | 1 | `sem.mention` | Source-bound occurrence under consideration. |
| `candidate` | 0+ | `sem.reference_candidate` | Proposed antecedent evidence. |

### `sem.resolution_state`

Reports whether this interpreter bound a referent, retained candidates, or had no applicable evidence.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | `turn.input` | Source turn shared by the mention and its basis. |
| `mention` | 1 | `sem.mention` | Source-bound occurrence under consideration. |
| `basis` | 1 | `sem.candidate_set` | Collected set of licensed candidates for this mention, including the empty set. |
| `status` | 1 | `bound`, `ambiguous`, `candidate_only`, `no_candidate`, `unassessed` | Interpreter decision for this mention. |
| `candidate` | 0+ | `sem.reference_candidate` | Proposed antecedent evidence. |
| `reference` | 0–1 | `sem.reference` | Selected reference when one was committed. |

### `turn.lexical_span`

The reader validator assigns the words of each quoted syntax field to their occurrences in the directive. A placement supplies source evidence to the semantic interpreter. Punctuation between the first and last word is retained in the source slice.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | reference | Original user turn. |
| `source` | 1 | reference | Upstream clause, nominal, relation or coordination owning the field. |
| `field` | 1 | atom | Lexical slot in that syntax wire. |
| `occurrence` | 1 | integer | One-based occurrence of this field on this wire. |
| `first` | 1 | integer | Zero-based index of the first word in the upstream tokenizer. |
| `last` | 1 | integer | Inclusive index of the last word. |
| `start` | 1 | integer | Starting UTF-16 offset in the turn. |
| `end` | 1 | integer | Exclusive UTF-16 offset. |
| `text` | 1 | string | Original text between the offsets. |
| `last_start` | 0–1 | integer ≥ 0 | UTF-16 start of the final aligned token. Existing span-only fixtures may omit it. |
| `penultimate_end` | 0–1 | integer ≥ 1 | UTF-16 end of the penultimate token in a span containing multiple tokens. |

### `ground.claim_polarity`

Interprets an unnegated clause or one explicit `not` token.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `clause` | 1 | ref to `syntax.clause` | Clause carrying the polarity. |
| `word` | 1 | string | Original negation spelling, or an empty string for positive polarity. |
| `polarity` | 1 | `positive`, `negative` | Parsed sign of the assertion. |

### `ground.claim_subject`

Recognizes a definite subject consisting of `the` and one nominal head.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `nominal` | 1 | ref to `syntax.nominal` | Parsed subject. |
| `surface` | 1 | string | Reconstructed phrase in its source spelling. |
| `key` | 1 | string | Lowercase `the` followed by the case-preserving head. |

### `ground.claim_body`

Reconstructs a candidate assertion with a definite subject, singular present copula, and one class predicate introduced by `a` or `an`.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `clause` | 1 | ref to `syntax.clause` | Candidate assertion clause. |
| `subject` | 1 | ref to `syntax.nominal` | Parsed subject. |
| `predicate` | 1 | ref to `syntax.nominal` | Parsed class predicate. |
| `subject_key` | 1 | string | Definite subject label for comparison. |
| `predicate_key` | 1 | string | Case-preserving predicate head. |
| `body` | 1 | string | Reconstructed assertion body for source matching. |
| `polarity` | 1 | `positive`, `negative` | Parsed sign. |

### `ground.claim_question`

Reconstructs an explicit question about whether these statements or claims contradict.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `clause` | 1 | ref to `syntax.clause` | Question clause. |
| `subject` | 1 | ref to `syntax.nominal` | Nominal referring to the compared assertions. |
| `reciprocal` | 0–1 | ref to `syntax.nominal` | Optional `each other` complement. |
| `body` | 1 | string | Reconstructed question body for source matching. |

### `plan.claim_assertion`

Grounding requires exactly two period-terminated assertions and a question. Each complete body must match its reconstruction from the reader's roles. Quoted, reported, conditional, or independently scoped assertions and unmatched text cause abstention.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Original turn. |
| `source` | 1 | ref to `syntax.clause` | Clause whose reconstruction matched the original body. |
| `subject` | 1 | ref to `syntax.nominal` | Parsed subject. |
| `predicate` | 1 | ref to `syntax.nominal` | Parsed class predicate. |
| `ordinal` | 1 | integer 1–2 | Position in the source before the question. |
| `body` | 1 | string | Verbatim assertion body before the terminating period. |
| `subject_key` | 1 | string | Definite subject label with normalized determiner. |
| `predicate_key` | 1 | string | Case-preserving predicate head. |
| `polarity` | 1 | `positive`, `negative` | Whether the assertion affirms or denies its class predicate. |

### `plan.claim_pair`

Records the conditional interpretation for testing direct textual opposition. Shared scope assumes matching subject labels refer to the same subject at the same time.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Same-turn source of both assertions and question. |
| `request` | 1 | ref to `syntax.clause` | Explicit contradiction question. |
| `first` | 1 | ref to `plan.claim_assertion` | First assertion in source order. |
| `second` | 1 | ref to `plan.claim_assertion` | Second assertion in source order. |
| `reading` | 1 | `shared_scope` | Conditional reading that assumes a shared referent and time for matching subjects. |

### `plan.claim_method`

Names the three scalar fields to compare for the selected reading.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `reading` | 1 | `shared_scope` | Reading for which the method applies. |
| `subject_field` | 1 | atom | Subject field. The installed method uses `subject_key`. |
| `predicate_field` | 1 | atom | Class predicate field. The installed method uses `predicate_key`. |
| `polarity_field` | 1 | atom | Polarity field. The installed method uses `polarity`. |

### `plan.claim_step`

Refinement requires a unique pair and method for its reading and two distinct, same-turn assertions in source order.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `pair` | 1 | ref to `plan.claim_pair` | Grounded comparison request. |
| `method` | 1 | ref to `plan.claim_method` | Selected comparison method. |
| `first` | 1 | ref to `plan.claim_assertion` | Left operand fixed by the pair. |
| `second` | 1 | ref to `plan.claim_assertion` | Right operand fixed by the pair. |

### `tool.field_compare`

Compares one declared scalar field on two wires of the same type. Claim lowering creates separate activations for the subject, predicate, and polarity.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `input` | 1+ | ref | Explicit operand dependencies, each listed once. |
| `left` | 1 | ref | First operand. |
| `right` | 1 | ref | Second operand. |
| `field` | 1 | atom | Name of the slot to compare. |

### `tool.field_comparison`

Comparison uses exact decoded values of the same token kind. Missing, repeated, undeclared, or incompatible values yield `unavailable`.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `activation` | 1 | ref to `tool.field_compare` | Operation that produced this result. |
| `left` | 1 | ref | First operand named by the activation. |
| `right` | 1 | ref | Second operand named by the activation. |
| `field` | 1 | atom | Compared slot. |
| `status` | 1 | `equal`, `different`, `unavailable` | Scalar comparison result. |

### `cnl.claim_decision`

Maps the three comparison statuses to a reply template.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `subject` | 1+ | `equal`, `different`, `unavailable` | Admitted subject results. |
| `predicate` | 1+ | `equal`, `different`, `unavailable` | Admitted predicate results. |
| `polarity` | 1+ | `equal`, `different`, `unavailable` | Admitted polarity results. |
| `template` | 1 | ref to `cnl.template` | Wording for the matching combination. |

### `cnl.claim_assessment`

Retains the comparison evidence and original assertion bodies. Opposition requires equal subject and predicate fields with opposite polarities under the shared reading. An inconclusive result leaves open whether a broader interpretation establishes opposition.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `step` | 1 | ref to `plan.claim_step` | Step whose comparison results support this assessment. |
| `pair` | 1 | ref to `plan.claim_pair` | Grounded request being answered. |
| `first` | 1 | ref to `plan.claim_assertion` | First assertion in source order. |
| `second` | 1 | ref to `plan.claim_assertion` | Second assertion in source order. |
| `subject_test` | 1 | ref to `tool.field_comparison` | Subject comparison evidence. |
| `predicate_test` | 1 | ref to `tool.field_comparison` | Predicate comparison evidence. |
| `polarity_test` | 1 | ref to `tool.field_comparison` | Polarity comparison evidence. |
| `first_body` | 1 | string | Verbatim first assertion body. |
| `second_body` | 1 | string | Verbatim second assertion body. |
| `status` | 1 | `claim_opposition`, `claim_agreement`, `claim_inconclusive` | Textual assessment under the admitted reading. |

### `ground.output_measure`

A syntactically owned quantity before numeral resolution. A compound uses the artifact nominal as the source and a prepositional phrase uses the unit nominal.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `request` | 1 | ref to `ground.artifact_request` | Governed constructive request. |
| `source` | 1 | ref to `syntax.nominal` | Nominal carrying the quantity. |
| `relation` | 0–1 | ref to `syntax.relation` | Owned relation for a separate measure phrase. |
| `token` | 1 | string | Original quantity token. |
| `form` | 1 | enum | Singular or plural unit, or compound modifier. |

### `ground.output_count`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `request` | 1 | ref to `ground.artifact_request` | Original request. |
| `source` | 1 | ref to `syntax.nominal` | Quantity-bearing nominal. |
| `relation` | 0–1 | ref to `syntax.relation` | Relation that licensed the measure. |
| `count` | 1 | integer 1–99 | Supported count with matching unit form. |

### `ground.artifact_scope`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `request` | 1 | ref to `ground.artifact_request` | Request whose remaining syntax must be accounted for. |
| `bound` | 0–1 | ref to `ground.output_count` | One independently recognized output constraint. |
| `nominal` | 0–1 | ref to `syntax.nominal` | Measure nominal consumed by that constraint. |
| `relation` | 0–1 | ref to `syntax.relation` | Consumed measure relation. |

### `ground.paragraph_scope`

The closed request frame for one factual paragraph.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `syntax.clause` | Governing directive. |
| `object` | 1 | ref to `syntax.nominal` | Plain singular paragraph object. |
| `target` | 1 | ref to `syntax.nominal` | Root of the requested topic. |
| `edge` | 1 | ref to `syntax.relation` | Topic attachment within this request frame. |
| `participant` | 0+ | ref to `syntax.nominal` | Already accounted for request participants. |

### `ground.paragraph_subject`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `scope` | 1 | ref to `ground.paragraph_scope` | Frame whose topic is under verification. |
| `phrase` | 1 | ref to `sem.nominal_phrase` or `sem.tentative_nominal_phrase` | Grounded body and ownership evidence. |
| `text` | 1 | string | Original topic text. |
| `nominal` | 1+ | ref to `syntax.nominal` | Nominals accounted for by the topic. |
| `relation` | 0+ | ref to `syntax.relation` | Qualifying relations accounted for by the topic. |

### `ground.closed_paragraph`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `subject` | 1 | ref to `ground.paragraph_subject` | Topic for which the whole request syntax is accounted for. A place qualifier can still await graph evidence. |

### `ground.place_demand`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `phrase` | 1 | ref to `sem.nominal_phrase` or `sem.tentative_nominal_phrase` | Topic from an eligible request that needs a geographic role check. |

### `ground.place_scope`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `phrase` | 1 | ref to `sem.nominal_phrase` or `sem.tentative_nominal_phrase` | Full topic whose qualifier is being checked. |
| `edge` | 1 | ref to `syntax.relation` | Unique, explicitly owned location-candidate edge. |
| `argument` | 1 | ref to `sem.nominal_phrase` | Independently aligned argument whose complete label is resolved in the graph. |

### `ground.place_qualified`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `scope` | 1 | ref to `ground.place_scope` | Syntax and phrase aligned to the geographic evidence. |
| `result` | 1 | ref to `ground.path_result` | Bounded instance-of result for one resolved entity with only compatible class edges. |

### `plan.output_bound`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `goal` | 1 | ref to `plan.artifact_goal` | Goal whose output is constrained. |
| `source` | 1 | ref to `syntax.nominal` | Source evidence for the requirement. |
| `unit` | 1 | enum | Sentence or paragraph. A single-paragraph request uses `min=1 max=1`. |
| `min` | 1 | integer 1–99 | Minimum number of units. |
| `max` | 1 | integer 1–99 | Maximum number of units. Exact requests use the same value in both bounds. |
| `policy` | 0–1 | ref to `ground.description_length` | Policy that derives a sentence interval from a style modifier on the source nominal. |

### `plan.description_subject`

The referent of a requested factual artifact. A verified title lookup can use these bindings.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `goal` | 1 | ref to `plan.artifact_goal` | Artifact goal. |
| `source` | 1 | ref to `syntax.nominal` | Source record or syntax evidence, as specified by the reference target. |
| `phrase` | 0–1 | ref to `sem.nominal_phrase` or `sem.tentative_nominal_phrase` | Full aligned subject of a bounded factual artifact, including verified qualifiers. |
| `place` | 0–1 | ref to `ground.place_qualified` | Independent geographic-role proof if the full topic contains an owned location qualifier. |
| `label` | 1 | string | Full requested label. |

### `ground.description_artifact_subject`

Syntax evidence connecting an artifact request to its separately licensed subject.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `request` | 1 | ref to `ground.artifact_request` | Original grounded request. |
| `source` | 1 | ref to `syntax.nominal` | Source record or syntax evidence, as specified by the reference target. |

### `cnl.bound_source`

The selected bounded lookup. Its result remains visible when the index is missing, ambiguous, or unavailable.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `lookup` | 1 | ref to `tool.result` | Selected lookup result. |
| `bound` | 1 | ref to `plan.output_bound` | Output requirement supplied by the request. |

### `cnl.source_owner`

Evidence connecting a literal or licensed article-alternative lookup step to the subject of the request.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `step` | 1 | ref to `plan.step` | Selected lookup step. |
| `subject` | 1 | ref to `plan.description_subject` | Bound subject. |

### `cnl.excerpt_policy`

Declares the source field, selection order and resource limits for copying sentences.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `method` | 1 | enum (`first_distinct`) | Selection method. |
| `field` | 1 | atom | Scalar text field on the source wire. |
| `scope` | 0–1 | `first_paragraph` | Limit selection and its budgets to the first nonempty paragraph while retaining record-relative offsets. |
| `max_chars` | 1 | integer 1–50000 | Maximum length in UTF-16 code units. |
| `max_sentences` | 1 | integer 1–256 | Maximum source segments to inspect. |
| `max_limit` | 1 | integer 1–99 | Maximum requested output count. |

### `cnl.source_excerpt`

Activation for selecting complete source sentences after a successful lookup.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `input` | 1+ | ref | Runtime input dependencies. |
| `lookup` | 1 | ref to `tool.result` | Selected lookup result. |
| `source` | 1 | ref to `kb.record` | Source record or syntax evidence, as specified by the reference target. |
| `bound` | 1 | ref | Output requirement supplied by the request. |
| `policy` | 1 | ref to `cnl.excerpt_policy` | Installed excerpt policy. |

### `cnl.source_span`

A verbatim source sentence with offsets into the original record field. Offsets use half-open UTF-16 intervals.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `kb.record` | Source record or syntax evidence, as specified by the reference target. |
| `start` | 1 | integer ≥0 | Offset of the first code unit. |
| `end` | 1 | integer ≥1 | Offset immediately after the last code unit. |
| `text` | 1 | string | Verbatim text, or the ordered selected sentences joined by one space. |

### `cnl.excerpt_result`

Auditable outcome of source selection. Successful results carry the text and the selected span references in reading order.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `lookup` | 1 | ref to `tool.result` | Selected lookup result. |
| `source` | 1 | ref to `kb.record` | Source record or syntax evidence, as specified by the reference target. |
| `bound` | 1 | ref | Output requirement supplied by the request. |
| `span` | 0+ | ref to `cnl.source_span` | Selected source spans in order. |
| `text` | 0–1 | string | Verbatim text, or the ordered selected sentences joined by one space. |
| `status` | 1 | enum (`excerpt_found`, `excerpt_short`, `excerpt_invalid`, `excerpt_limit`) | Typed outcome of selection. |

## Reshaping a supplied passage

Reshape preserves each source payload in order. It converts one complete source sentence per bullet or joins consecutively numbered items into a single paragraph. Budgets and exact spans use the original supplied text.

### `ground.reshape_frame`

Temporary witness for a verified directive with an owned source nominal and output format. Planning still has to discharge any wording-preservation clause and account for the rest of the syntax.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `turn.passage` | Admitted source text. |
| `clause` | 1 | ref to `syntax.clause` | Verified outer directive. |
| `object` | 1 | ref to `syntax.nominal` | Directive's sole source object. |
| `format` | 1 | ref to `syntax.nominal` | Requested output layout and any stated count. |
| `link` | 1 | ref to `syntax.relation` | Relation tying the format to the directive. |
| `listener` | 0+ | ref to `syntax.nominal` | Verified subject carried by the modal frame. |
| `selector` | 0–1 | ref to `sem.supplied_selector` | Aligned source selector consumed from the directive modifier when present. |
| `relative` | 0–1 | ref to `sem.supplied_relative` | Proof of the exact source-relative occurrence consumed by this request. |
| `attachment` | 0–1 | ref to `sem.supplied_attachment` | Original attachment given a task-output interpretation under the shared policy. |
| `relative_clause` | 0+ | ref to `syntax.clause` | Source-relative clauses proven by the attached role. These are accounted for when checking the remaining clauses. |
| `relative_edge` | 0+ | ref to `syntax.relation` | Owning source-relative edges. Remaining relations still require separate grounding. |
| `nominal_operation` | 0–1 | ref to `sem.supplied_nominal_operation` | Bound nominal-operation proof when the request names the result. |
| `participant` | 0+ | ref to `syntax.nominal` | Participants and any separate quantity nominal accounted for by the verified request frame. |
| `source_edge` | 0+ | ref to `syntax.relation` | Supplementary consumed relations from the nominal-operation frame, such as the recipient's “with” edge. The source attachment itself occupies the frame's `link` slot. |
| `tail_preservation` | 0–1 | ref to `sem.reshape_preservation_tail` | Wording-preservation evidence for a clause modifier tied to an owned source reshape. |
| `coverage` | 0–1 | ref to `sem.request_coverage` | Closed role coverage. The current compiler links it on every reshape goal. |
| `quantity` | 0–1 | ref to `sem.supplied_quantity` | Resolved output's original nominal quantity evidence, including counts written after the source. |
| `required_effect` | 0+ | ref to `sem.required_effect` | Inherited explicit requirements, filled when the frame closes. |

### `ground.reshape_scope`

Closed syntax scope after accounting for the source, layout, and any supported explicit wording-preservation clause.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `turn.passage` | Admitted source text. |
| `clause` | 1 | ref to `syntax.clause` | Outer directive whose scope was checked. |
| `object` | 1 | ref to `syntax.nominal` | Source object whose shape must match the method. |
| `format` | 1 | ref to `syntax.nominal` | Owned output format. |
| `link` | 1 | ref to `syntax.relation` | Owned format attachment. |
| `selector` | 0–1 | ref to `sem.supplied_selector` | Aligned source selector consumed from the directive modifier when present. |
| `relative` | 0–1 | ref to `sem.supplied_relative` | Proof of the exact source-relative occurrence consumed by this request. |
| `attachment` | 0–1 | ref to `sem.supplied_attachment` | Original attachment given a task-output interpretation under the shared policy. |
| `nominal_operation` | 0–1 | ref to `sem.supplied_nominal_operation` | Bound nominal-operation proof when the request names the result. |
| `tail_preservation` | 0–1 | ref to `sem.reshape_preservation_tail` | Wording-preservation evidence for a clause modifier tied to an owned source reshape. |
| `coverage` | 0–1 | ref to `sem.request_coverage` | Closed role coverage. The current compiler links it on every reshape goal. |
| `quantity` | 0–1 | ref to `sem.supplied_quantity` | Resolved output's original nominal quantity evidence, including counts written after the source. |
| `required_effect` | 0+ | ref to `sem.required_effect` | Canonical list of the explicit effects that this scope, goal, or step must fulfill. |

### `sem.reshape_preservation_tail`

Interprets a closed wording-preservation phrase such as “with the wording unchanged” when the reader places its final word on the outer clause. The policy permits this task reading even if the attachment is marked ambiguous. The whole reshape frame must still account for every clause and relation.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Turn containing the entire preservation phrase. |
| `source` | 1 | ref to `turn.passage` | Admitted source whose wording is preserved. |
| `clause` | 1 | ref to `syntax.clause` | Owning reshape directive with the verified modifier. |
| `edge` | 1 | ref to `syntax.relation` | Original marker relation from the clause to the content nominal. |
| `content` | 1 | ref to `syntax.nominal` | Owned wording nominal. |
| `marker_span` | 1 | ref to `turn.lexical_span` | Unique aligned relation marker. |
| `determiner_span` | 1 | ref to `turn.lexical_span` | Aligned determiner immediately after the relation marker. |
| `head_span` | 1 | ref to `turn.lexical_span` | Aligned wording head immediately after the determiner. |
| `modifier_span` | 1 | ref to `turn.lexical_span` | Aligned preservation modifier immediately after the head. |
| `policy` | 1 | ref to `graph.value_class` | Installed markers that license this interpretation in a closed reshape frame. |

### `ground.reshape_preservation`

Structural candidate for an exact-wording requirement. Its argument must separately resolve to the frame’s supplied source before it can produce a required effect or discharge any role.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `policy` | 1 | ref to `sem.effect_policy` | Exact effect policy carried into the normalized requirement. The reshape scope accepts the installed wording policy. |
| `clause` | 1 | ref to `syntax.clause` | Owning reshape directive. |
| `object` | 1 | ref to `syntax.nominal` | Source object governed by the directive. |
| `format` | 1 | ref to `syntax.nominal` | Owned output format nominal. |
| `constraint` | 0–1 | ref to `syntax.relation` | Relation attaching the preservation wording to the directive or its format. |
| `content` | 1 | ref to `syntax.nominal` | Wording or words to preserve. |
| `action` | 0–1 | ref to `syntax.clause` | Nonfinite clause or fragment expressing preservation. |
| `frame` | 1 | ref to `ground.reshape_frame` | Exact frame whose wording-preservation obligation this proof discharges. |
| `relation` | 0–1 | ref to `ground.directive_relation` | Verified direct or projected relation consumed by the preservation role. |
| `polarity_span` | 0–1 | ref to `turn.lexical_span` | Aligned negative quantity in a zero-change nominal. |
| `property_span` | 0–1 | ref to `turn.lexical_span` | Aligned preserved property in the same nominal. |
| `origin` | 1 | ref to `syntax.clause`, `syntax.nominal` | Original clause or nominal expressing the effect. |
| `polarity_source` | 1 | ref to `syntax.clause`, `syntax.nominal`, `syntax.relation` | Original clause, nominal, or relation that supplies retention or prevention polarity. |
| `polarity` | 1 | `retain`, `prevent_change` | Positive retention or prevention of a change. |
| `action_span` | 0–1 | ref to `turn.lexical_span` | Aligned action word in the header. |
| `group` | 0–1 | ref to `syntax.coordination` | Original ordered coordination group. |

### `ground.reshape_count`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `format` | 1 | ref to `syntax.nominal` | Bullet format that owns the exact count expression. |
| `token` | 1 | string | Count spelling resolved as a cardinal word or digit sequence. |
| `frame` | 1 | ref to `ground.reshape_frame` | Frame that owns the counted format. |
| `quantity` | 0–1 | ref to `sem.supplied_quantity` | Original semantic quantity proof for nominal requests. |
| `count_format` | 0–1 | ref to `ground.reshape_count_format` | Proof of the exact direct or nested count owner. |

### `ground.reshape_output`

A layout and count accepted by the output grammar for a single frame. Multiple eligible outputs leave the output role open.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `frame` | 1 | ref to `ground.reshape_frame` | Exact frame this output belongs to. |
| `format` | 1 | ref to `syntax.nominal` | Original nominal that specifies the layout. |
| `input_unit` | 1 | `sentence`, `numbered_line` | Source unit to preserve in the layout. |
| `output_layout` | 1 | `bullet_lines`, `single_paragraph` | Licensed destination layout. |
| `count` | 0–1 | integer 1–99 | Exact count resolved for bullet output. |
| `quantity` | 0–1 | ref to `sem.supplied_quantity` | Original quantity proof when the requester names the result. |
| `count_format` | 0–1 | ref to `ground.reshape_count_format` | Proof of the exact direct or nested count owner. |

### `ground.reshape_relation_target`

Candidate target of an owned reshape constraint. Direct targets retain the original syntax endpoint. A projected nominal also carries the verified relation port.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `frame` | 1 | ref to `ground.reshape_frame` | Exact reshape frame that may account for these nodes. |
| `edge` | 1 | ref to `syntax.relation` | Original constraint edge. |
| `target` | 1 | ref to `syntax.nominal`, `syntax.clause`, or `syntax.coordination` | Original endpoint or verified projected nominal. |
| `relation` | 0–1 | ref to `ground.directive_relation` | Direct port when available, or required verification for a projected member. |

### `ground.reshape_coordination_member`

Assignment of an independently verified output or preservation role to one original member. A nominal member consumes its exact projected port. A clause member consumes the verified directive branch or scoped effect in the same frame.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `frame` | 1 | ref to `ground.reshape_frame` | Exact reshape frame that may account for these nodes. |
| `group` | 1 | ref to `syntax.coordination` | Original ordered coordination whose members need role assignments. |
| `edge` | 0–1 | ref to `syntax.relation` | Original syntax relation when the group has a relation owner. |
| `nominal` | 0–1 | ref to `syntax.nominal` | Original nominal with the validated role. |
| `relation` | 0–1 | ref to `ground.directive_relation` | Exact reverified projection. |
| `use` | 1 | ref to `sem.request_role_use` | Independent role-use proof for this value. |
| `policy` | 1 | ref to `sem.directive_relation_policy` or `graph.value_class` | Relation projection or clause connective policy used by every assignment. |
| `clause_group` | 0–1 | ref to `ground.reshape_clause_group` | Verified clause coordination when the group is a conjunction of actions. |
| `connective` | 1 | string | Exact declared connective for the group. |
| `member` | 1 | ref to `syntax.nominal`, `syntax.clause` | Original member assigned to this role. |

### `ground.reshape_coordination_set`

Collects independently validated assignments, preserving the assignment inventory separately from the distinct member set.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `frame` | 1 | ref to `ground.reshape_frame` | Exact reshape frame that may account for these nodes. |
| `group` | 1 | ref to `syntax.coordination` | Original ordered coordination whose members need role assignments. |
| `edge` | 0–1 | ref to `syntax.relation` | Original syntax relation when the group has a relation owner. |
| `policy` | 1 | ref to `sem.directive_relation_policy` or `graph.value_class` | Relation projection or clause connective policy used by every assignment. |
| `assignment` | 1+ | ref to `ground.reshape_coordination_member` | All independently verified member assignments for this group. |
| `member` | 1+ | ref to `syntax.nominal`, `syntax.clause` | Original members proved by the assignments. |
| `clause_group` | 0–1 | ref to `ground.reshape_clause_group` | Verified clause coordination when the group is a conjunction of actions. |
| `connective` | 1 | string | Exact declared connective for the group. |

### `sem.reshape_coordination_use`

Accounts for the coordination only after the supported connective, original order, unique member count, and assignment count agree. Every original member must have its own verified role. A clause group assigns the main request branch and separately scoped preservation branches. A shared endpoint alone cannot discharge the group.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `frame` | 1 | ref to `ground.reshape_frame` | Exact reshape frame that may account for these nodes. |
| `group` | 1 | ref to `syntax.coordination` | Original ordered coordination whose members need role assignments. |
| `edge` | 0–1 | ref to `syntax.relation` | Original syntax relation when the group has a relation owner. |
| `policy` | 1 | ref to `sem.directive_relation_policy` or `graph.value_class` | Relation projection or clause connective policy used by every assignment. |
| `member` | 1+ | ref to `syntax.nominal`, `syntax.clause` | Original members proved by the assignments. |
| `assignment` | 1+ | ref to `ground.reshape_coordination_member` | All independently verified member assignments for this group. |
| `clause_group` | 0–1 | ref to `ground.reshape_clause_group` | Verified clause coordination when the group is a conjunction of actions. |
| `connective` | 1 | string | Exact declared connective for the group. |

### `sem.request_role_use`

A validated role accounts for specific original syntax nodes in one frame. Current producers cover the directive and source, the unique output, and each recognized wording-preservation obligation.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `frame` | 1 | ref to `ground.reshape_frame` | Exact request frame whose syntax is being accounted for. |
| `role` | 1 | `frame`, `output`, `preservation`, `coordination` | Role discharged by the producer. |
| `evidence` | 1 | ref to `ground.reshape_frame`, `ground.reshape_output`, `ground.reshape_preservation`, or `sem.reshape_coordination_use` | Typed proof that licenses these nodes. |
| `node` | 1+ | ref to `syntax.clause`, `syntax.nominal`, `syntax.relation`, or `syntax.coordination` | Original syntax nodes consumed by the role. |
| `relation` | 0–1 | ref to `ground.directive_relation` | Exact relation port used by this output or preservation role. |
| `effect` | 0–1 | ref to `sem.required_effect` | Normalized requirement licensed by this preservation role. |

### `sem.request_coverage`

Collects role proofs for a single frame and compares their node union with the original syntax. Its result is an accounting guarantee after each producer validates its own slots and ownership. It does not independently establish that the reader or the chosen interpretation is correct. Both verbal and nominal reshape use this verifier. Pending coordination can reach a local frame. Supported nominal and clause conjunctions require one reverified role assignment for every original member. Additional independent operations, count conflicts, and unsupported connectives remain residual. The comparison rules are generic over the node inventory, and the current frame and proof schemas admit the reshape family.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `frame` | 1 | ref to `ground.reshape_frame` | Single frame under consideration. |
| `use` | 1+ | ref to `sem.request_role_use` | Validated uses collected for that frame. |
| `used` | 1+ | ref to `syntax.clause`, `syntax.nominal`, `syntax.relation`, or `syntax.coordination` | Deduplicated union of accounted syntax nodes. |
| `complete` | 0–1 | boolean | True when every original syntax node is accounted for. A reshape goal also requires the unique output role. |

### `sem.request_residual`

Preserves an original syntax node that no validated role uses in the given frame. The diagnostic remains available even when that frame produces no goal.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `coverage` | 1 | ref to `sem.request_coverage` | Coverage inventory in which this node is absent. |
| `node` | 1 | ref to `syntax.clause`, `syntax.nominal`, `syntax.relation`, or `syntax.coordination` | Exact original uncovered node. |

### `plan.reshape_goal`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `turn.passage` | Supplied text to reshape. |
| `clause` | 1 | ref to `syntax.clause` | Directive that establishes the goal. |
| `input_unit` | 1 | `sentence`, `numbered_line` | Unit of source content to preserve. |
| `output_layout` | 1 | `bullet_lines`, `single_paragraph` | Layout requested for those units. |
| `count` | 0–1 | integer 1–99 | Exact bullet count when grounding bullet output. Paragraph goals use the fixed layout cardinality and omit this field, so every numbered item is retained. |
| `selector` | 0–1 | ref to `sem.supplied_selector` | Aligned source selector consumed from the directive modifier when present. |
| `relative` | 0–1 | ref to `sem.supplied_relative` | Proof of the exact source-relative occurrence consumed by this request. |
| `attachment` | 0–1 | ref to `sem.supplied_attachment` | Original attachment given a task-output interpretation under the shared policy. |
| `nominal_operation` | 0–1 | ref to `sem.supplied_nominal_operation` | Bound nominal-operation proof when the request names the result. |
| `tail_preservation` | 0–1 | ref to `sem.reshape_preservation_tail` | Wording-preservation evidence for a clause modifier tied to an owned source reshape. |
| `coverage` | 0–1 | ref to `sem.request_coverage` | Closed role coverage. The current compiler links it on every reshape goal. |
| `quantity` | 0–1 | ref to `sem.supplied_quantity` | Resolved output's original nominal quantity evidence, including counts written after the source. |
| `required_effect` | 0+ | ref to `sem.required_effect` | Canonical list of the explicit effects that this scope, goal, or step must fulfill. |

### `plan.reshape_method`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `input_unit` | 1 | `sentence`, `numbered_line` | Source unit this method can preserve. |
| `output_layout` | 1 | `bullet_lines`, `single_paragraph` | Layout this method can produce from those units. |
| `effect_property` | 0–1 | atom | Property this method can preserve. |
| `effect_equivalence` | 0–1 | atom | Degree of payload equality this method guarantees for the declared property. |

### `plan.reshape_step`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `goal` | 1 | ref to `plan.reshape_goal` | Exact request implemented. |
| `method` | 1 | ref to `plan.reshape_method` | Uniquely compatible reshape method. |
| `source` | 1 | ref to `turn.passage` | Passage carried through from the goal. |
| `input_unit` | 1 | `sentence`, `numbered_line` | Source unit agreed by the goal and method. |
| `output_layout` | 1 | `bullet_lines`, `single_paragraph` | Layout agreed by the goal and method. |
| `count` | 0–1 | integer 1–99 | Exact count carried through from the goal when present. |
| `required_effect` | 0+ | ref to `sem.required_effect` | Canonical list of the explicit effects that this scope, goal, or step must fulfill. |
| `effect_proof` | 0+ | ref to `plan.reshape_effect_proof` | Capability proofs for the exact step requirements. |

### `tool.reshape`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `input` | 1+ | ref to `plan.reshape_step`, `plan.reshape_goal`, `plan.reshape_method`, `turn.passage`, or `turn.input` | Invocation requires exactly one of each, with matching roles and source offsets. |

### `tool.reshape_result`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `invocation` | 1 | ref to `tool.reshape` | Invocation that produced the result. |
| `step` | 1 | ref to `plan.reshape_step` | Reshape execution contract. |
| `source` | 1 | ref to `turn.passage` | Passage used by that contract. |
| `status` | 1 | `reshape_found`, `reshape_invalid`, `reshape_unsupported`, `reshape_count_mismatch`, `reshape_limit` | Successful transformation, inconsistent evidence, unsupported source or layout, exact count mismatch, or exceeded limit. |
| `value` | 0–1 | string | Complete transformed text on success. |
| `unit` | 0+ | ref to `tool.reshape_unit` | Ordered span proofs, one for each retained payload on success. |

### `tool.reshape_unit`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `turn.passage` | Passage containing the preserved payload. |
| `source_start` | 1 | integer ≥ 1 | Inclusive UTF-16 offset in the original turn. |
| `source_end` | 1 | integer ≥ 1 | Exclusive UTF-16 offset in the original turn. |
| `output_start` | 1 | integer ≥ 0 | Inclusive UTF-16 offset in the reshaped value. |
| `output_end` | 1 | integer ≥ 1 | Exclusive UTF-16 offset in the reshaped value. |
| `text` | 1 | string | Exact identical payload at both ranges. |

## Editing a supplied passage

The reader parses the header of an admitted editing envelope and retains the source passage with its original offsets. The grounding rules recognize contraction expansion, formal or professional register, and concision. Register and concision methods report partial edits. They replace supported expressions and preserve text outside the verified spans. Extra obligations, such as an email format or a word count, must also be grounded for the request to proceed. [Grounding rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/edit-source.sop) · [Method declarations](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/preferences/defaults/edit.sop)

### `ground.edit_request`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `syntax.clause` | Outer imperative or addressed modal clause. |
| `passage` | 1 | ref to `turn.passage` | Admitted source envelope. |
| `listener` | 0–1 | ref to `syntax.nominal` | Bare second-person subject proven by a supported modal frame. |
| `verb` | 1 | string | Normalized opening verb. |

### `ground.supplied_nominal`

Classification of a complete shallow nominal under the installed source vocabulary and determiner shapes. Both editing and extraction use this evidence. The consuming rule binds it to the actual directive and verifies all remaining arguments and relations. [Shared rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/supplied-nominal.sop)

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `nominal` | 1 | ref to `syntax.nominal` | Source nominal licensed by the shared SOP policy. |
| `numbered` | 0–1 | boolean | True when the complete nominal explicitly selects a numbered list. Ordinary prose consumers require this field to be absent. |
| `selector_span` | 0–1 | ref to `turn.lexical_span` | Verified postposed selector attached in the nominal dependent slot. |

### `ground.edit_passage_nominal`

Editing adapter for the shared nominal evidence.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `nominal` | 1 | ref to `syntax.nominal` | Scoped reference to the supplied text, such as “this note”. |

### `ground.edit_contractions_nominal`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `nominal` | 1 | ref to `syntax.nominal` | Attested contractions object with supported determiners. |

### `ground.edit_register`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `word` | 1 | string | Vocabulary item that identifies a desired register. |
| `form` | 1 | `adjective`, `adverb` | Position in which the register word is licensed. |
| `requirement` | 1 | `formal_register`, `professional_register` | Requested register represented by the word. |

### `ground.edit_register_nominal`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `nominal` | 1 | ref to `syntax.nominal` | Attested style, tone, or register noun phrase. |
| `requirement` | 1 | `formal_register`, `professional_register` | Register proven by the modifier. |

### `ground.edit_target`

Binds the source object of a revision verb. An omitted object can refer to the supplied passage when the rule has checked the directive's remaining arguments.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `syntax.clause` | Clause containing the revision request. |
| `nominal` | 0–1 | ref to `syntax.nominal` | Explicit passage noun phrase, when present. |

### `ground.edit_register_modifier`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `clause` | 1 | ref to `syntax.clause` | Clause carrying the register modifier. |
| `form` | 1 | `adjective`, `adverb` | Form licensed by the English register declaration. |
| `requirement` | 1 | `formal_register`, `professional_register` | Requested register that later rules bind to the passage. |

### `ground.concision_request`

An eligible source-bound editing request with an aligned verb. The concision rules still require an explicit supported target and concision form.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `syntax.clause` | Owning directive clause. |
| `passage` | 1 | ref to `turn.passage` | Admitted source for the edit. |
| `listener` | 0+ | ref to `syntax.nominal` | Listener references carried from the verified directive. The installed rules admit one bare listener for a modal request. |

### `ground.concision_modifier`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `clause` | 1 | ref to `syntax.clause` | Clause bearing a licensed concision adjective or adverb, optionally with positive comparative degree. |

### `plan.edit_goal`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `syntax.clause` | Clause expressing the editing requirement. |
| `passage` | 1 | ref to `turn.passage` | Source to which the requirement applies. |
| `requirement` | 1 | `expand_contractions`, `formal_register`, `professional_register`, `concision` | Requested operation or register. |
| `selector` | 0–1 | ref to `sem.supplied_selector` | Aligned source selector consumed from the directive modifier when present. |
| `relative` | 0–1 | ref to `sem.supplied_relative` | Proof of the exact source-relative occurrence consumed by this request. |
| `attachment` | 0–1 | ref to `sem.supplied_attachment` | Original attachment given a task-output interpretation under the shared policy. |

### `plan.edit_method`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `requirement` | 1 | atom | Goal requirement that makes this method eligible. |
| `family` | 1+ | atom | Families whose rules the plan may use. |
| `policy` | 1 | ref to `tool.edit_policy` | Matching and budget policy. |
| `claim` | 1 | `literal_edit`, `partial_edit` | Scope of the change the method can report. |

### `plan.edit_step`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `goal` | 1 | ref to `plan.edit_goal` | Grounded request implemented by the step. |
| `passage` | 1 | ref to `turn.passage` | Exact input passage supplied by the goal. |
| `method` | 1 | ref to `plan.edit_method` | Unique eligible method. |
| `policy` | 1 | ref to `tool.edit_policy` | Matching and budget policy bound to this step. |
| `rule` | 1+ | ref to `tool.edit_rule` | Specific replacement rules collected from the selected families. |
| `claim` | 1 | `literal_edit`, `partial_edit` | Method claim carried to reply selection. |

### `cnl.edit_outcome`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `status` | 1 | atom | Tool result status that selects the template. |
| `claim` | 0–1 | `literal_edit`, `partial_edit` | Method claim required for a claim-specific template. An omitted claim allows shared wording. |
| `template` | 1 | ref to `cnl.template` | Template used to render this outcome. |

### `tool.edit_policy`

Controls proof of local replacements on the captured passage. Phrase matches compare exact text by default. Optional equivalence pairs compare alternative characters without changing either the source or its offsets. The scan records the exact original slice even when a variant licensed the match. Address protection covers ordinary ASCII email addresses and URLs with a scheme or a `www.` prefix. Address and quotation protection both exclude intersecting edits, and apply recomputes both. An initial-case variant capitalizes just the initial character of the phrase and replacement when the rule begins lowercase, contains another lowercase character, and both case conversions preserve UTF-16 width. [Execution schema](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/schema/execution/span-edit.sop) · [Span-edit primitive](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/runtime/span-edit.mjs)

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `boundary` | 1 | `word`, `literal` | Require both ends at word boundaries, or allow any literal substring. |
| `quotes` | 1 | `opaque`, `literal` | Protect declared quoted spans including delimiters, or treat quote punctuation as ordinary text. |
| `max_chars` | 1 | integer 1–50000 | Maximum passage length in UTF-16 code units. |
| `max_candidates` | 1 | integer 1–512 | Maximum raw eligible matches before deduplication. |
| `case` | 0–1 | `exact`, `initial` | Opt in to the initial-capital variant of a lowercase phrase. Defaults to `exact`. |
| `equivalent` | 0+ | string | Disjoint pairs of distinct non-whitespace BMP code units. Comparison maps the first to the second. |
| `word_joiner` | 0+ | string | Single-character punctuation that continues a word, such as an internal or possessive apostrophe. |
| `quote_open` | 0+ | string | Single-character opening delimiter in opaque mode. |
| `quote_close` | 0+ | string | Matching single-character closing delimiter, paired by position with `quote_open`. |
| `protect` | 0+ | `url`, `email` | Address span classes to preserve verbatim. |
| `escape` | 0–1 | string | Single character that escapes the next character for quote parsing in opaque mode. |

Opaque mode requires a delimiter pair. It recognizes properly nested pairs and refuses unbalanced delimiters. A configured joiner embedded in a word is excluded from quote recognition, and trailing joiners do not open quotes. Policies can declare up to 16 of each of equivalence pairs, quote pairs, and word joiners.

### `tool.edit_rule`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `family` | 1 | atom | Rule group selected during planning. |
| `from` | 1 | string | Nonempty literal source phrase. |
| `to` | 1 | string | Replacement phrase. An empty string deletes the matched span. |
| `position` | 0–1 | `sentence_start` | Requires the match to begin at the first non-whitespace code unit of an English sentence segment. The scanner and applicator both enforce this position. |

The scanner accepts at most 128 rule references. Source and replacement phrases can each contain at most 512 UTF-16 code units and must preserve line boundaries. Both fields are single-line strings and must differ. Identical edits at one source span collapse to one proof. Different replacements at the same span or any intersecting edits produce `ambiguous` with no edits.

### `tool.edit_scan`

Scan the supplied passage using the plan's policy and exact set of rule references.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `input` | 1+ | ref | Plan, passage, policy, and rule records required by the scan. |
| `plan` | 1 | ref to `plan.edit_step` | Step that authorizes the source and exact rule set. |
| `passage` | 1 | ref to `turn.passage` | Immutable source text for all offsets. |
| `policy` | 1 | ref to `tool.edit_policy` | Match policy fixed by the plan. |
| `rule` | 1+ | ref to `tool.edit_rule` | Rules authorized by that step. |

### `tool.edit_span`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `passage` | 1 | ref to `turn.passage` | Original passage. |
| `rule` | 1 | ref to `tool.edit_rule` | Rule that authorized this replacement. Identical alternatives use the lowest rule ID. |
| `start` | 1 | integer ≥0 | Inclusive UTF-16 offset relative to the passage text. |
| `end` | 1 | integer ≥1 | Exclusive UTF-16 offset relative to the passage text. |
| `original` | 1 | string | Exact source substring, preserving original case and character form. |
| `replacement` | 1 | string | Exact replacement justified by the rule and policy. |

### `tool.edit_apply`

Rechecks the declared rules and all proposed spans against the original passage. A missing, altered, or reordered proof fails. For a valid proof, uncovered slices are copied verbatim and replacements are applied in source order without rescanning the generated text.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `input` | 1+ | ref | Plan, passage, policy, authorized rules, and proposed spans. |
| `plan` | 1 | ref to `plan.edit_step` | Step that authorized the scan. |
| `passage` | 1 | ref to `turn.passage` | Original text used for verification. |
| `policy` | 1 | ref to `tool.edit_policy` | Match policy to recheck. |
| `rule` | 1+ | ref to `tool.edit_rule` | Exact rule set authorized by the plan. |
| `span` | 0+ | ref to `tool.edit_span` | Proposed nonintersecting edits in source order. |
| `status` | 1 | `ready`, `unchanged`, `ambiguous`, `limit`, `invalid` | Proposed scan outcome, independently verified before application. |

### `tool.edit_result`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `plan` | 1 | ref to `plan.edit_step` | Attempted edit step. |
| `passage` | 1 | ref to `turn.passage` | Original passage. |
| `span` | 0+ | ref to `tool.edit_span` | Applied edits in source order, present only for `changed`. |
| `status` | 1 | `changed`, `unchanged`, `ambiguous`, `limit`, `invalid` | Verified application outcome. |
| `text` | 0–1 | string | Edited passage for `changed`, or the original for `unchanged`. Output is bounded to 100000 UTF-16 code units. |

### `cnl.sentence_policy`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `separator` | 1 | string | Punctuation between source sentences grouped into one output sentence. |
| `terminator` | 1 | string | End mark that may be replaced to join two source sentences. |
| `joiner` | 1 | string | Separator between delivered sentences. |
| `max_clauses_per_sentence` | 1 | integer 1–99 | Maximum complete source sentences in each group. The policy counts segments, including any subordinate clauses already inside them. |
| `lower_prefix` | 0+ | string | Case-fold these declared prefixes when a source sentence moves inside a sentence. |

### `cnl.bounded_compose`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `input` | 1+ | refs | All dependencies needed to render and check the message. |
| `group` | 1 | ref | Common result referenced by the fragments. |
| `part` | 1+ | refs | Required source parts in order. |
| `bound` | 1 | ref to `plan.output_bound` | Requested output interval. |
| `policy` | 1 | ref to `cnl.sentence_policy` | Grouping and punctuation policy. |
| `template` | 1 | ref to `cnl.template` | Success template. |
| `failure` | 1 | ref to `cnl.template` | Reply when the interval is infeasible for the available fragments. |
| `invalid` | 1 | ref to `cnl.template` | Reply for an invalid composition. |
| `intro` | 0–1 | ref to `cnl.template` | Optional introductory text, included in the count. |
| `field.` | 0–1 | string per matching key | Field supplied by the reply-selection circuit. |

### `cnl.unplanned_bound`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `bound` | 1 | ref to `plan.output_bound` | Constraint acknowledged in the reply. |
| `goal` | 1 | ref to `plan.artifact_goal` | Artifact for which no executable method supplied an answer. |
| `artifact` | 1 | atom | Artifact kind copied from that goal. |
| `count` | 1 | integer 1–99 | Requested exact sentence count. |

### `plan.artifact_goal`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `syntax.clause` | Directive from which the goal was derived. |
| `object` | 1 | ref to `syntax.nominal` | Requested artifact noun. |
| `artifact` | 1 | atom | Canonical artifact kind. |
| `participant` | 0+ | refs to `syntax.nominal` | Participants inherited from the admitted request. |
| `count` | 0–1 | integer 1–99 | Exact number requested when present. |
| `topic` | 0–1 | string | Topic phrase from a supported governed relation. |
| `topic_source` | 0–1 | ref to `syntax.nominal` | Nominal supplying the topic label. |
| `size` | 0–1 | `brief` | Explicit supported short form. |
| `name_source` | 0–1 | ref to `syntax.nominal` | Name supplied by an admitted naming construction. |

## Native creative planning candidates

The A4 library entry point `prepareNativeCreativePlans` composes advisory candidates from eligible `plan.native_artifact_preparation` wires. The catalog wires `plan.creative_form` and `plan.creative_theme_marker` map exact artifact heads and supported attachment markers to a `plan.creative_grammar`. Each grammar sets opening and closing states and a composition mode. Its `plan.creative_transition` wires set ordered state changes, abstract composition operations and open roles.

A `plan.native_creative_plan` cites the preparation, A3 obligation, A2 event, form, grammar and an ordered transition path. An available theme cites the original syntax relation and nominal. Constraint evaluation stays open, and `authority=none` limits the output to an A4 candidate. A5 consumes the ordinary refinement circuit. [Closed wire schema](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/schema/planning/native-creative-planning.sop) · [Stage contract and replay](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/planning/eval/native-creative-planning/README.md)

## Causal state planning for fictional stories

The grounded actor selects a configured domain. Each fictional world supplies starting facts, a target, and actions with preconditions and effects. The bounded planner searches for a shortest route, using action priority and ID to order eligible alternatives. Execution independently replays the selected steps. The world supports traveller, burrower, and named-character domains with more than one possible route when their respective prerequisites are available. [World facts and actions](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/preferences/defaults/story-world.sop) · [Worked story](architecture.md#from-a-fiction-request-to-an-event-sequence)

### `ground.story_role`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `noun` | 1 | string | Admitted role noun in folded form. |
| `domain` | 1 | atom | Fictional domain for that role. |
| `actor` | 1 | string | Display phrase to use for an unnamed actor. |
| `role` | 0–1 | string | Display phrase that identifies a named actor's explicit role. |

### `ground.story_default`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `actor` | 1 | string | Display phrase when the request does not specify an actor. |
| `domain` | 1 | atom | Domain for the unqualified request. |

### `ground.story_trait`

Limits explicit named character traits to a domain whose actions can express them.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `word` | 1 | string | Admitted descriptive word. |
| `domain` | 1 | atom | Fictional domain allowed to express the trait. |
| `article` | 1 | string | Article for the realized role phrase. |

### `plan.actor_binding`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `goal` | 1 | ref to `plan.artifact_goal` | Requested fictional artifact. |
| `domain` | 1 | atom | Domain grounded by the request. |
| `actor` | 1 | string | Actor identity used by the resulting plan. |
| `role` | 0–1 | string | Explicit role or trait-bearing role phrase available for a named introduction. |
| `evidence_source` | 0–1 | ref to `ground.path_result` | Source of a role derived from a graph class. |

### `graph.path_policy`

Declares an ordered relation path over the knowledge store. A request must resolve to one start identifier in the given namespace.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `root_scope` | 0–1 | `namespace`, `prefix` | Match the exact namespace (default) or any complete identifier under the declared prefix before limiting root candidates. |
| `subject_namespace` | 1 | string | Namespace of the starting identifier. |
| `step` | 1+ | ref to `graph.path_step` | Ordered hops. The interpreter supports at most eight. |
| `hop_limit` | 1 | integer 1–99 | Maximum edges returned per subject before filtering. |
| `query_limit` | 1 | integer 1–128 | Total neighbor queries per probe. |
| `evidence_limit` | 1 | integer 1–256 | Maximum distinct supporting edges. |

### `graph.path_step`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `predicate` | 1 | string | Outgoing graph predicate IRI. |
| `endpoint_prefix` | 0–1 | string | Restricts eligible endpoints to this IRI prefix. |

### `ground.path_probe`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `request` | 1 | ref | Request that needs evidence. |
| `label` | 1 | string | Lookup label taken from the governed nominal. |
| `policy` | 1 | ref to `graph.path_policy` | Selected path contract. |
| `input` | 1+ | refs | Policy followed by its ordered step wires. |

### `ground.path_result`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `probe` | 1 | ref to `ground.path_probe` | Original activation. |
| `status` | 1 | enum | `path_found`, `path_missing`, `path_ambiguous`, `path_unavailable`, `path_limit`, or `path_invalid`. |
| `terminal` | 0–1 | string | Common terminal IRI for a successful traversal. Every eligible branch must reach it. |
| `evidence` | 0+ | refs to `kb.edge` | Materialized source edges, including any explored before an inconclusive outcome. |

### `ground.path_role`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `policy` | 1 | atom | Identifier of the relevant path policy. |
| `terminal` | 1 | string | Required terminal IRI. |
| `domain` | 1 | atom | Planning domain licensed by that class. |

### `state.problem`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `domain` | 1 | atom | Domain joining the scene to eligible actions. |
| `initial` | 0+ | atom | Starting state facts. |
| `target` | 1+ | atom | Facts that must all hold at completion. |
| `entity` | 1 | string | Display phrase for a scene entity used in realization. |

### `state.action`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `domain` | 1 | atom | Domain in which the action is eligible. |
| `event` | 1 | atom | Event represented by the transition and used to select a fragment template. |
| `priority` | 1 | integer 0–999 | Lower values are explored first between equal-length routes. |
| `requires` | 0+ | atom | Facts that must hold for this action to apply. |
| `adds` | 0+ | atom | Facts asserted by the action. |
| `removes` | 0+ | atom | Facts retracted by the action. |

### `state.search_policy`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `max_actions` | 1 | integer 1–128 | Maximum eligible action inventory. |
| `max_states` | 1 | integer 1–512 | Maximum distinct states explored. |
| `max_steps` | 1 | integer 1–16 | Maximum plan length. |

### `plan.state_search`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `input` | 1+ | refs to `plan.artifact_goal`, `plan.actor_binding`, `state.problem`, `state.search_policy`, or `state.action` | Goal, binding, problem, policy, and eligible actions. |

### `plan.state_plan`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `goal` | 1 | ref to `plan.artifact_goal` | Requested artifact. |
| `binding` | 1 | ref to `plan.actor_binding` | Grounded actor and domain. |
| `problem` | 1 | ref to `state.problem` | Starting situation and target. |
| `status` | 1 | `ready`, `state_unreachable`, `state_limit`, `state_invalid` | Search outcome. |
| `step` | 0+ | refs to `plan.state_step` | Ordered steps selected by the search. |

### `plan.state_step`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `plan` | 1 | ref to `plan.state_plan` | Owning plan. |
| `action` | 1 | ref to `state.action` | Transition to replay. |
| `ordinal` | 1 | integer 1–16 | One-based position in the plan. |
| `previous` | 0–1 | ref to `plan.state_step` | Prior step when present. |
| `before` | 0+ | atom | Facts immediately before the action. |
| `after` | 0+ | atom | Facts immediately after the action. |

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

Native primitives execute flat record lookup, graph lookup, exact arithmetic, sequence calculations, literal text transformations, and template rendering. A factual reply links to its result, which links to the plan step and the matching source records. [Production runtime](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/runtime/program.mjs) · [Template world](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/cnl/answers.sop)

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

### `tool.arithmetic`

Activation for one exact rational arithmetic operation. Lowering allocates each result first. The scheduler follows operand references when ordering operations. [Arithmetic tool schema](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/schema/execution/arithmetic.sop) · [Arithmetic primitive](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/runtime/arithmetic.mjs)

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `op` | 1 | `literal`, `add`, `subtract`, `multiply`, `divide` | Requested operation. |
| `literal` | 0–1 | string | Required for `literal`. That operation takes no input references. |
| `input` | 0+ | ref to `tool.arithmetic_value` | Binary operations require exactly two inputs in left-to-right order. |
| `output` | 1 | ref to `tool.arithmetic_value` | Address rewritten by the primitive. |
| `root` | 0–1 | boolean | Marks the outermost operation. |

### `tool.arithmetic_value`

Pending result address or completed exact result. Arithmetic reduces rationals with positive denominators and renders an integer, terminating decimal, or fraction. The tool limits a literal to 256 digits and each reduced component to 512 digits. Binary operations propagate operand failures.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `status` | 1 | `pending`, `found`, `division_by_zero`, `invalid`, `limit` | Evaluation progress or outcome. |
| `root` | 0–1 | boolean | Only the completed outermost value selects a reply. |
| `source` | 0–1 | ref to `tool.arithmetic` | Invocation that wrote the result. |
| `value` | 0–1 | string | Exact display value for `found`. |
| `numerator` | 0–1 | integer | Reduced signed numerator for `found`. |
| `denominator` | 0–1 | integer | Reduced positive denominator for `found`. |

### `tool.sequence`

The lowering rule supplies one plan and one original turn to `sequence_math`.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `input` | 1+ | ref to `plan.sequence` or `turn.input` | Bound sequence operation followed by the original source text. |

### `tool.sequence_result`

Adjacent percentage change divides the difference by the previous sample and multiplies by 100. The result rounds to four decimal places at most. A zero previous sample yields `undefined` for that pair. A requested position within the list uses the observed value. Extrapolation requires at least three samples with constant first differences or at least four with constant second differences. The tool evaluates the fitted formula against every observed sample and the reply states the continuation assumption.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `invocation` | 1 | ref to `tool.sequence` | Sequence activation that produced the result. |
| `status` | 1 | `sequence_difference`, `sequence_percentage`, `sequence_linear`, `sequence_quadratic`, `sequence_observed`, `sequence_no_model`, `sequence_missing_data` | Determines the reply template. |
| `span_start` | 0–1 | integer ≥0 | Inclusive UTF-16 offset of the opening bracket in the original turn. |
| `span_end` | 0–1 | integer ≥1 | Exclusive UTF-16 offset after the closing bracket. |
| `values` | 0–1 | string | Comma-separated arithmetic differences or percentages. |
| `differences` | 0–1 | string | First difference row for a projection request. |
| `second_differences` | 0–1 | string | Second difference row when a continuation model is fitted. |
| `start` | 0–1 | string | Display index of the first sample. |
| `position` | 0–1 | string | Requested ordinal position. |
| `index` | 0–1 | string | Sample index corresponding to the requested position. |
| `formula` | 0–1 | string | Fitted continuation formula. |
| `value` | 0–1 | string | Observed value or conditional projection. |

### `tool.text_transform`

Activation for literal transformation. Repeat preserves the captured payload. Reverse uses Unicode grapheme clusters. Count matches a literal substring case-sensitively without overlaps. Insertion adds a space and the supplied text after each word-like segment and preserves the source separators and punctuation. The native tool limits payloads to 4,096 UTF-16 code units, arguments to 256, and insertion output to 16,384. [Text transformation primitive](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/runtime/text-transform.mjs)

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `input` | 1 | ref to `plan.text_step` | Step containing the operation and literal operands. |

### `tool.text_result`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `step` | 1 | ref to `plan.text_step` | Executed transformation step. |
| `status` | 1 | `found`, `invalid`, `limit` | Operation outcome. |
| `value` | 0–1 | string | Successful transformed text or count. |

### `tool.segment_extract`

Checks configured bounds and records verbatim sentence spans before scheduling selection. [Extraction primitives](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/runtime/extract.mjs)

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `input` | 1+ | ref to `plan.extract_step`, `turn.passage`, `session.artifact`, `plan.extract_method`, or `session.required_unit` | Step, passage, and method, followed by required units. |

### `tool.source_sentence`

One verbatim source unit. Its UTF-16 offsets refer to the exact text of the selected passage or session artifact.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `passage` | 1 | ref to `turn.passage` or `session.artifact` | Source holding the unit. |
| `start` | 1 | integer ≥0 | Inclusive start of the span. |
| `end` | 1 | integer ≥1 | Exclusive end of the span. |
| `text` | 1 | string | Exact source text within the span. |
| `budget` | 0–1 | `structural` | A verified structural unit preserved without counting toward the sentence budget. Sentence units omit this field. |

### `tool.select_extract`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `input` | 1+ | ref to `plan.extract_step`, `plan.extract_method`, `turn.passage`, `session.artifact`, `tool.source_sentence`, or `session.required_unit` | Step, method, and passage, followed by segmented source sentences in order and any required units. |
| `invocation` | 1 | ref to `tool.segment_extract` | Segmenter that supplied the input spans and status. |
| `status` | 1 | `ready`, `extract_empty`, `extract_limit`, `extract_invalid`, `extract_required` | Segmentation outcome. Selection ranks spans only when ready. |

### `tool.extract_score`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `sentence` | 1 | ref to `tool.source_sentence` | Source candidate under consideration. |
| `score` | 0–1 | integer ≥0 | Ranking score for a unique candidate. |
| `duplicate_of` | 0–1 | ref to `tool.source_sentence` | Earlier source sentence with the same normalized text. Duplicate candidates have no score. |

### `tool.extract_selection`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `invocation` | 1 | ref to `tool.select_extract` | Selection activation. |
| `passage` | 1 | ref to `turn.passage` or `session.artifact` | Source owning the selected spans. |
| `status` | 1 | `extract_found`, `extract_short`, `extract_not_shorter`, `extract_empty`, `extract_limit`, `extract_invalid`, `extract_required` | Selection outcome. `extract_required` indicates required ranges could not be verified or selected within the budget. |
| `strict_reduction` | 0–1 | boolean | Require a proper subset of source sentences and a shorter public text. |
| `mode` | 1 | `max`, `exact` | Count semantics used for selection. |
| `limit` | 1 | integer ≥1 | Sentence count or upper bound applied. |
| `score` | 0+ | ref to `tool.extract_score` | Ranking and duplicate evidence for source candidates. |
| `span` | 0+ | ref to `tool.source_sentence` | Selected sentences in source order. |

### `tool.join_extract`

Verifies the selected spans against the passage and joins their verbatim text.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `input` | 1+ | ref to `tool.extract_selection`, `plan.extract_method`, `turn.passage`, `session.artifact`, `tool.source_sentence`, `plan.extract_step`, or `session.required_unit` | Selection, method, and passage, followed by selected spans in source order. A constrained extraction also passes its plan and required units for verification. |

### `tool.extract_result`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `selection` | 1 | ref to `tool.extract_selection` | Selection behind the result. |
| `status` | 1 | `extract_found`, `extract_short`, `extract_not_shorter`, `extract_empty`, `extract_limit`, `extract_invalid`, `extract_required` | Final outcome after checking and joining the selected spans. |
| `value` | 0–1 | string | Joined verbatim sentences on success. |
| `required_count` | 0–1 | integer ≥1 | Number of verified required-unit ranges in the successful excerpt. |

### `tool.extract_required_unit`

The exact range of a required unit preserved in the excerpt.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `result` | 1 | ref to `tool.extract_result` | Successful extraction containing this range. |
| `requirement` | 1 | ref to `session.required_unit` | Source requirement with its original coordinates. |
| `text` | 1 | string | Required source text preserved verbatim. |
| `start` | 1 | integer ≥0 | Inclusive UTF-16 offset in the excerpt. |
| `end` | 1 | integer ≥1 | Exclusive UTF-16 offset in the excerpt. |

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

Controlled natural language template matched by status. The installed set covers lookup, comparison, arithmetic, sequence, and text transformation outcomes. The `unsupported` template handles turns that produce no supported answer.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `status` | 1 | atom | Outcome handled by the template. |
| `scope` | 0–1 | atom | Active scopes include `comparison`, `criterion_comparison`, `property_statement`, `property_statement_terminal`, `arithmetic`, `sequence`, `text_transform`, `extract`, `story`, and `story_role`. Single lookup and unsupported templates omit scope. |
| `pattern` | 1 | string | Rendered text with optional `{field}` placeholders. Each placeholder reads one value from the source wire. |
| `outcome` | 0–1 | atom | Selects wording for the requested graph comparison outcome. |
| `unit.` | 0–1 | string | Per-slot pattern for a required component. The outer pattern contains that slot exactly once. |
| `field.` | 0–1 | atom | Per-slot source field that the unit pattern must bind exactly once. |
| `budget.` | 0–1 | `sentence`, `structural` | Per-slot sentence budget treatment for the rendered unit. |

### `cnl.property_statement`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `result` | 1 | ref to `tool.result` | Sourced graph result selected for presentation. |
| `attribute` | 1 | string | Property noun recovered from the question. |
| `entity` | 1 | string | Queried entity label. |
| `value` | 1 | string | Display value of the graph object. |

### `cnl.property_terminal`

Internal reply-selection witness that a property value already includes terminal punctuation. It selects the template that preserves the original terminator and closing quotation marks.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `statement` | 1 | ref to `cnl.property_statement` | Selected statement whose value supplies the terminator. |

### `tool.state_execute`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `input` | 1+ | refs to `plan.state_plan`, `state.problem`, `plan.actor_binding`, `plan.state_step`, or `state.action` | Plan, scene, actor, steps in plan order, and their definitions. |

### `tool.state_result`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `plan` | 1 | ref to `plan.state_plan` | Attempted plan. |
| `problem` | 1 | ref to `state.problem` | Replayed fictional scene and target. |
| `binding` | 1 | ref to `plan.actor_binding` | Actor data used in realization. |
| `status` | 1 | `state_found`, `state_unreachable`, `state_limit`, `state_invalid` | Outcome of search and independent replay. |
| `step` | 0+ | refs to `plan.state_step` | Steps verified by replay, in execution order. |
| `final` | 0+ | atom | Verified final facts. |

### `cnl.fragment_template`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `event` | 1 | atom | Event that selects the fragment wording. |
| `pattern` | 1 | string | Fragment text with optional scalar field placeholders. |

### `cnl.fragment`

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `group` | 1 | ref | Result that owns the ordered composition. |
| `source` | 1 | ref | Individual result part supplying the fragment's evidence. |
| `template` | 1 | ref to `cnl.fragment_template` | Selected fragment wording. |
| `position` | 1 | integer ≥1 | Required position in the composition. |
| `field.` | 0–1 | string prefix slot | Explicit scalar binding such as `field.actor`. |

### `cnl.compose`

The native primitive verifies every part and its fragment in order, joins rendered fragments, and uses the joined text as the outer template's `content` field. Missing or conflicting fragments fail the composition.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `input` | 1+ | ref | Group, outer template, parts, fragments, and fragment templates needed by realization. |
| `group` | 1 | ref | Source of the resulting reply. |
| `template` | 1 | ref to `cnl.template` | Outer template for the combined text. |
| `part` | 1+ | ref | Expected sources in output order. |
| `separator` | 1 | string | Formatting separator inserted between complete fragments. |
| `field.` | 0–1 | string prefix slot | Explicit scalar binding on the outer template. |

### `cnl.render`

Activation for controlled natural language realization. The active rules pass two inputs, a source and a template.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `input` | 1+ | ref | In the active program, one source wire (listed under `chat.reply`) plus one `cnl.template`. |

### `chat.reply`

Delivered text and its immediate provenance. A successful turn produces one reply with nonempty text.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `text` | 1 | string | Rendered reply. |
| `result` | 1 | atom | Outcome copied from the template's `status`. |
| `source` | 1 | ref | Active reply sources include indexed results, comparison and property statements, arithmetic and sequence values, text and extraction results, state results, and the original turn for unsupported replies. |
| `template` | 1 | ref to `cnl.template` | Template used for rendering. |

## Stage program and execution evidence

The stage program names the six boundaries from syntax grounding to realization. Each stage has ordered rule worlds, an interface, an input/output signature, and a budget file. The loader checks dependencies and dispatches graph rewrites and registered native operations. In the mixed `syntax_to_plan` stage, the graph entry grounds expressions and emits internal `ground.expression` activations. The native expression parser runs in a later scheduler wave of that same stage and publishes the typed tree and goal. Refinement uses graph rewrites and can activate bounded state search. Lowering and reply selection use graph rewrites. Tool execution and realization use native activations. The runtime can capture stage input, output, waves, and rule-firing witnesses. The trace fingerprint covers the stage declaration, rule and binding content, preferences, and context. [Stage program](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/program.sop) · [Stage loader and executor](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/core/wire-stages.mjs) · [Wave executor](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/core/wave-executor.mjs)

### `wire.stage`

Declares a named stage. The graph requires one root with no predecessors. Other stages declare one or more acyclic predecessor edges. Each edge must join matching schema names and at least one shared wire type.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `name` | 1 | atom | Unique stage name. |
| `entry` | 0–1 | atom | Activation wire type synthesized when the stage has an entry. Graph rewrites use `exec.graph`. |
| `carry_type` | 0+ | atom | Declared output type exported for the next successfully delivered turn in the same session. |
| `input_schema` | 1 | atom | Incoming boundary schema identifier. |
| `output_schema` | 1 | atom | Outgoing boundary schema identifier. |
| `rule_world` | 1+ | atom | Ordered SOP modules under `knowledge/stages/`, containing rules or bindings for the declared interface. |
| `binding_world` | 0+ | atom | Additional native binding modules under `knowledge/stages/`. In a rewrite stage the graph rules can emit a declared internal activation for the next wave. |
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
| `diagnostic_type` | 0+ | atom | Declared internal type included in diagnostic capture. Diagnostic wires remain separate from public stage outputs. |

Required-output selectors name a declared output type and can test attribute values or use `nonempty.field=true`. They are checked after the stage reaches quiescence.
| `optional_output` | 0–1 | boolean | An empty stage output can count as completion unless a conditional output obligation applies. |

### `wire.stage_preference`

Static execution budget. The loader requires exactly one matching budget per stage. Settings files can also carry schema-checked inputs such as `plan.method` and `ground.lexeme`. A method's `relation` scopes its applicability to a goal. [Installed stage settings](https://github.com/ml-circuits-research/sop-to-action/tree/main/knowledge/preferences/defaults)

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
| `rule_world` | 1+ | atom | Ordered module paths supplying this activation’s rewrite rules. |
| `interface` | 0–1 | atom | Interpreter identifier. The loader sets `graph_rewrite` for graph entries. |
| `input` | 0+ | ref | Input wires made available to the interpreter. |
| `output` | 0+ | ref | Optional scheduler output addresses used for dependency tracking. Production graph entries emit outputs through patches. |

### `exec.binding`

Connects an activation type to a native primitive. The type must be a declared input or internal type and can be bound once per stage.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `type` | 1 | atom | Invocation wire type. |
| `primitive` | 1 | atom | Registered primitive name. See the active bindings below. |

### Native binding registry

| Stage | Activation type | Native primitive |
| --- | --- | --- |
| `source_analysis` | `tool.scan_source` | `scan_source` |
| `expression_analysis` | `tool.scan_source` | `scan_source` |
| `expression_analysis` | `tool.parse_expression_ir` | `parse_expression_ir` |
| `syntax_to_plan` | `ground.path_probe` | `read_graph_path` |
| `plan_refinement` | `plan.state_search` | `search_state_space` |
| `tool_execution` | `tool.lookup` | `indexed_lookup` |
| `tool_execution` | `tool.graph_lookup` | `graph_lookup` |
| `tool_execution` | `tool.arithmetic` | `arithmetic` |
| `tool_execution` | `tool.sequence` | `sequence_math` |
| `tool_execution` | `tool.text_transform` | `text_transform` |
| `tool_execution` | `tool.field_compare` | `field_compare` |
| `tool_execution` | `tool.edit_scan` | `edit_scan` |
| `tool_execution` | `tool.edit_apply` | `edit_apply` |
| `tool_execution` | `tool.segment_extract` | `segment_extract` |
| `tool_execution` | `tool.select_extract` | `select_extract` |
| `tool_execution` | `tool.join_extract` | `join_extract` |
| `tool_execution` | `tool.state_execute` | `execute_state_plan` |
| `realization` | `cnl.render` | `render_template` |
| `realization` | `cnl.compose` | `compose_text` |
| `result_to_reply` | `cnl.source_excerpt` | `select_source_excerpt` |
| `realization` | `cnl.bounded_compose` | `compose_bounded` |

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

### `graph.value_class`

A reusable list of literal strings. A selector binds its members with `all.member` before testing membership on another wire.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `member` | 1+ | string | One admitted value in the class. Repeat the attribute for additional values. |

### `graph.rule`

An ordered set of typed selectors with a consequent. Rule declarations live in the stage's rule world. [Rule schema](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/schema/execution/rule.sop) · [Interpreter](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/core/graph-rules.mjs) · [Preflight](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/core/graph-rule-preflight.mjs)

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `stage` | 0–1 | integer ≥0 | Rule stratum within one interpreter invocation. Defaults to zero. |
| `when` | 1+ | string | Positive selectors joined by shared variables. |
| `collect` | 0+ | string | Collect matching wire IDs from the start of this rule stratum into an `as=?variable` list. Filters use values already bound in the match. For `project=slot`, the slot must be declared with kind `ref`. The list then contains distinct decoded references from that slot on matching wires. Collections are sorted and can be empty. Matching source wires are firing witnesses. Projection alone confers no authority to update or consume the referenced targets. |
| `unless` | 0+ | string | Independent negative guards. Any matching guard blocks the current binding. |
| `emit` | 0+ | string | New wire declarations, or full replacements when addressed with `at`. |
| `update` | 0+ | string | Attribute merge into a matched wire. Requires `at` and preserves its type. |
| `consume` | 0+ | variable | ID of a matched wire to retract. |

A rule needs at least one `emit`, `update`, or `consume`. Selectors omit the leading declaration ID. For example, the lowering rule joins a lookup step ID to the invocation that refers to it.

```sop
@lower.lookup graph.rule when="plan.step id=?step operation=lookup" emit="tool.lookup ref.input=?step"
```

- **Positive joins.** The selector type chooses a wire type. A bare field tests decoded values. Constants compare case-insensitively. A variable binds the decoded value on its first occurrence and compares subsequent bindings exactly. `id` addresses the wire ID. Each repeated selector is joined to the current binding.
- **Virtual fields.** `first.` and `last.` select an end of an ordered attribute. `all.` returns its full ordered list and `rest.` drops the first item. `count.` gives its length, including zero. `fold.` gives lowercase values. `next.` gives the safe-integer successor of a single integer value. `field.var.NAME` reads the attribute named by a bound scalar variable. `all.field.var.NAME` preserves its full ordered value list and `count.field.var.NAME` counts its values.
- **Comparisons in the core interpreter.** `matches.` applies a constant JavaScript regular expression with `iu` flags. `capture.` uses such a regex to bind named groups. `different.` tests inequality with a literal or an already bound variable. `adjacent.` takes a quoted pair of variables and binds neighboring values. `before.` compares a scalar with a bound scalar in lexical order. `less.` tests strict numeric order against an already bound scalar. Both projections must supply exactly one decimal integer with an optional minus sign and at most 128 digits. Comparisons use exact integer arithmetic beyond the JavaScript safe-integer range. A missing, multi-valued, or noninteger projection does not match. Use `less.last=?first` to compare ordinal fields. `inside.` tests exact membership in a bound list or a quoted nonempty set of SOP literal tokens. `outside.` tests absence from a bound list. `range.` tests a decimal integer against two inclusive integer bounds in a quoted string, in lower-to-upper order. Bounds may be negative and comparisons use exact integer arithmetic. These operators can address virtual fields, as in `inside.fold.auxiliary=?modals` and `range.count.dependent="0 2"`.
- **Negative guards.** Each `unless` checks the circuit snapshot at the start of its numeric stratum with the positive binding. Wires emitted in the same stratum can feed later positive matches. They do not enter the negative snapshot.
- **Outputs.** `ref.field` writes one reference, `refs.field` expands an ordered list into references, `string.field` forces a string, `strings.field` expands an ordered list into string values, `atoms.field` expands one into atom values, and repeated `words.field` joins scalar or list parts with spaces. A plain field writes a scalar, with explicit literal token kinds preserved and variable scalars encoded by the emitter. `as=?name` binds a generated ID for references elsewhere in the same firing. `at` addresses an already matched ID. Each output accepts at most one of these address fields. Replacements and consumption require a matched witness.
- **Preflight and execution.** Read patterns must use declared input, internal, or output types. Writes must use declared internal or output types. Statically named fields must be allowed by the closed schema. Dynamically selected fields resolve at runtime. The wave executor enforces the stage write and retraction signature, and the stage validates its typed inputs, outputs, and references. Rules run under the firing budget. Firings record rule IDs, matched wire IDs, and produced and consumed wires for replay.

These selector fragments use the installed `graph.value_class`, `syntax.clause`, and `syntax.nominal` fields.

```sop
@request.modals graph.value_class member="can" member="could" member="would"

when="graph.value_class id=request.modals all.member=?modals"
when="syntax.clause count.auxiliary=1 inside.fold.auxiliary=?modals"
when="syntax.nominal range.count.dependent=\"0 2\""
```

`inside.fold.auxiliary` folds the clause value before checking the class, so a class used this way stores lowercase members. The integer range includes zero, one, and two dependents. A count supplies zero for an absent attribute, whereas a range over a missing scalar has no value to compare.

## Effect and interpretation contracts


### `sem.effect_policy`

Declares the lexical evidence and payload equivalence that license a wording-preservation interpretation.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `property` | 1 | atom | Property to preserve. |
| `equivalence` | 1 | atom | Exact equivalence required or guaranteed for that property. |
| `property_class` | 1 | ref to `graph.value_class` | Licensed wording property spellings. |
| `retention_class` | 1 | ref to `graph.value_class` | Actions that retain the property. |
| `change_class` | 1 | ref to `graph.value_class` | Actions that alter the property. |
| `negator_class` | 1 | ref to `graph.value_class` | Negation words that reverse a change action. |
| `dependent_marker_class` | 1 | ref to `graph.value_class` | Markers that license an attached preservation clause. |

### `ground.reshape_effect_argument`

An eligible wording nominal with a fully checked determiner and modifier shape.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `policy` | 1 | ref to `sem.effect_policy` | Declared interpretation or verification policy. |
| `nominal` | 1 | ref to `syntax.nominal` | Original nominal with the validated role. |

### `ground.reshape_effect_action`

Locally verified retention or negated change action with aligned header evidence. This candidate needs original scope ownership before it can become a requirement.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `policy` | 1 | ref to `sem.effect_policy` | Exact lexical policy that licensed the action and its argument. |
| `source` | 1 | ref to `turn.passage` | Exact supplied passage. |
| `action` | 1 | ref to `syntax.clause` | Original clause expressing the preservation action. |
| `content` | 1 | ref to `syntax.nominal` | Owned wording nominal. |
| `polarity` | 1 | `retain`, `prevent_change` | Positive retention or prevention of a change. |
| `action_span` | 1 | ref to `turn.lexical_span` | Aligned action word in the header. |
| `polarity_span` | 0–1 | ref to `turn.lexical_span` | Aligned negator in the header, when represented separately. |

### `sem.required_effect`

An explicit effect normalized from a verified preservation role. For wording, exact_ordered_payload requires every source payload unit to reappear verbatim in order with the selected output layout. Layout markers and separators may change.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `target` | 1 | ref to `sem.reshape_effect_target` | Resolved ownership of the effect argument for this same frame and passage. |
| `directive` | 1 | ref to `sem.supplied_directive` | Published supplied directive for this same turn and source. |
| `turn` | 1 | ref to `turn.input` | Original turn containing the supplied passage and directive. |
| `source` | 1 | ref to `turn.passage` | Exact supplied passage. |
| `frame` | 1 | ref to `ground.reshape_frame` | Exact owning reshape frame. |
| `origin` | 1 | ref to `syntax.clause`, `syntax.nominal` | Original clause or nominal expressing the effect. |
| `content` | 1 | ref to `syntax.nominal` | Owned wording nominal. |
| `polarity_source` | 1 | ref to `syntax.clause`, `syntax.nominal`, `syntax.relation` | Original clause, nominal, or relation that supplies retention or prevention polarity. |
| `policy` | 1 | ref to `sem.effect_policy` | Declared interpretation or verification policy. |
| `proof` | 1 | ref to `ground.reshape_preservation` | Verified proof carrying the original effect evidence. |
| `property` | 1 | atom | Property to preserve. |
| `equivalence` | 1 | atom | Exact equivalence required or guaranteed for that property. |
| `polarity` | 1 | `retain`, `prevent_change` | Positive retention or prevention of a change. |
| `action_span` | 0–1 | ref to `turn.lexical_span` | Aligned action word in the header. |
| `polarity_span` | 0–1 | ref to `turn.lexical_span` | Aligned negator in the header, when represented separately. |

### `ground.reshape_clause_group`

An explicitly conjoined clause group in the current reshape frame. Each original clause still needs its own role assignment.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `frame` | 1 | ref to `ground.reshape_frame` | Exact owning reshape frame. |
| `group` | 1 | ref to `syntax.coordination` | Original ordered coordination group. |
| `policy` | 1 | ref to `graph.value_class` | Declared interpretation or verification policy. |
| `connective` | 1 | string | Exact declared connective for the group. |
| `conjunction_span` | 1 | ref to `turn.lexical_span` | Original aligned connective occurrence. |
| `member` | 1+ | ref to `syntax.clause` | Original members proved by the assignments. |

### `ground.reshape_clause_order_conflict`

Records a clause group whose aligned actions violate written member order.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `group` | 1 | ref to `syntax.coordination` | Original ordered coordination group. |

### `ground.reshape_count_format`

Binds the output format to the exact nominal with the count. A nested count consumes the original layout-owned edge.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `frame` | 1 | ref to `ground.reshape_frame` | Exact owning reshape frame. |
| `format` | 1 | ref to `syntax.nominal` | Actual nominal that specifies the layout. |
| `nominal` | 1 | ref to `syntax.nominal` | Original nominal with the validated role. |
| `edge` | 0–1 | ref to `syntax.relation` | Original syntax relation when the group or count has a relation owner. |

### `plan.reshape_effect_proof`

Binds a required effect to a method that declares the same property and equivalence for the selected goal.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `goal` | 1 | ref to `plan.reshape_goal` | Exact authorized reshape goal. |
| `method` | 1 | ref to `plan.reshape_method` | Selected declared reshape method. |
| `source` | 1 | ref to `turn.passage` | Exact supplied passage. |
| `requirement` | 1 | ref to `sem.required_effect` | Original normalized effect requirement. |

### `sem.realized_effect`

Evidence that the exact tool result satisfied a required effect. This joins a declared capability to an independently verified complete ordered span map.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `result` | 1 | ref to `tool.reshape_result` | Exact result being checked. |
| `invocation` | 1 | ref to `tool.reshape` | Exact activation that produced this wire or supplied its native result. |
| `requirement` | 1 | ref to `sem.required_effect` | Original normalized effect requirement. |
| `proof` | 1 | ref to `plan.reshape_effect_proof` | Verified proof carrying the original effect evidence. |
| `source` | 1 | ref to `turn.passage` | Exact supplied passage. |
| `unit` | 1+ | ref to `tool.reshape_unit` | Complete ordered source-to-output payload witnesses. |
| `verification` | 1 | ref to `tool.span_map_result` | Independent successful span-map result for this invocation. |

### `plan.reshape_effect_profile`

Selects the span-map verification profile for an authorized reshape layout. Reply selection and effect realization require a single profile for the selected step layout and the exact policy from that profile on the verifier invocation.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `layout` | 1 | `bullet_lines`, `single_paragraph` | Reshape destination layout for this profile. |
| `policy` | 1 | ref to `tool.span_map_policy` | Declared interpretation or verification policy. |

### `ground.reshape_capability_match`

Lowering evidence that the requirement still agrees with its declared property and equivalence.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `requirement` | 1 | ref to `sem.required_effect` | Original normalized effect requirement. |

### `tool.span_map_policy`

Maps input, result, and unit fields to the generic span-map verifier. It also declares the layout characters that may be removed or inserted.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn_text` | 1 | string | Name of the complete original turn text field. |
| `source_turn` | 1 | string | Name of the passage field identifying its original turn. |
| `source_text` | 1 | string | Name of the admitted passage text field. |
| `source_start` | 1 | string | Name of the passage start offset field. |
| `source_end` | 1 | string | Name of the passage end offset field. |
| `result_source` | 1 | string | Name of the result source reference field. |
| `result_invocation` | 1 | string | Name of the result producer reference field. |
| `result_status` | 1 | string | Name of the producer result status field. |
| `found_status` | 1 | atom | Producer status to verify. |
| `result_value` | 1 | string | Name of the rendered output text field. |
| `result_unit` | 1 | string | Name of the result field holding the complete ordered unit list. |
| `unit_source` | 1 | string | Name of the unit source reference field. |
| `unit_text` | 1 | string | Name of the literal copied payload field. |
| `unit_source_start` | 1 | string | Name of the unit start offset in the original turn. |
| `unit_source_end` | 1 | string | Name of the unit end offset in the original turn. |
| `unit_output_start` | 1 | string | Name of the unit start offset in the output. |
| `unit_output_end` | 1 | string | Name of the unit end offset in the output. |
| `producer_input` | 1 | string | Name of the producer invocation input reference field. |
| `producer_stage` | 1 | atom | Required scope of the native producer receipt. |
| `source_gap` | 1 | `whitespace`, `numbered_lines` | Permitted source material outside the payload spans. |
| `number_mark` | 0+ | string | Allowed source list numbering punctuation under the numbered-line policy. |
| `output_prefix` | 1 | string | Literal prefix before the first output unit. |
| `unit_prefix` | 1 | string | Literal prefix immediately before each unit payload. |
| `output_separator` | 1 | string | Literal separator between output units. |
| `output_suffix` | 1 | string | Literal suffix after the last output unit. |

### `tool.verify_span_map`

Checks the complete producer write set, source occurrence slices, and reconstruction of the output from ordered unchanged payload units.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `context` | 1 | ref to `tool.span_map_policy` | Profile used to interpret and check the span map. |
| `source` | 1 | ref to `turn.passage` | Exact supplied passage. |
| `turn` | 1 | ref to `turn.input` | Original turn containing the supplied passage and directive. |
| `result` | 1 | ref to `tool.reshape_result` | Exact result being checked. |
| `invocation` | 1 | ref to `tool.reshape` | Exact activation that produced this wire or supplied its native result. |
| `receipt` | 1 | ref to `exec.receipt` | Receipt for the producer with the original result and unit inventory. |
| `unit` | 1+ | ref to `tool.reshape_unit` | Complete ordered source-to-output payload witnesses. |
| `input` | 1+ | ref to `tool.span_map_policy`, `turn.passage`, `turn.input`, `tool.reshape_result`, `tool.reshape`, `exec.receipt`, `tool.reshape_unit` | Exact verification context and reference inventory used by the native invocation. |

### `tool.span_map_result`

Independent span-map verification result. A verified result carries the complete ordered unit list. Invalid and resource-limited checks carry no units.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `invocation` | 1 | ref to `tool.verify_span_map` | Exact activation that produced this wire or supplied its native result. |
| `source` | 1 | ref to `turn.passage` | Exact supplied passage. |
| `result` | 1 | ref to `tool.reshape_result` | Exact result being checked. |
| `status` | 1 | `verified`, `invalid`, `limit` | Whether verification succeeded, failed, or hit a resource bound. |
| `unit` | 0+ | ref to `tool.reshape_unit` | Complete ordered source-to-output payload witnesses. |

### `sem.effect_target_policy`

Declares how this effect’s property argument can refer to the current supplied source. The default applies to a closed unqualified argument. Explicit qualifier evidence inhibits the default.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `effect` | 1 | ref to `sem.effect_policy` | Effect interpretation to which this source-target policy applies. |
| `allow_default` | 1 | boolean | Allows the current supplied source for an unqualified property argument. |
| `qualifier_class` | 1 | ref to `graph.value_class` | Markers that can introduce a source owner. |
| `possessive_class` | 1 | ref to `graph.value_class` | Possessive spellings that require current-scope antecedent evidence. |
| `general_source_class` | 1 | ref to `graph.value_class` | Passage nouns that can denote the current input without repeating the source nominal’s subtype. |
| `deictic_class` | 1 | ref to `graph.value_class` | Determiners that can identify the current passage in a qualified source nominal. |

### `ground.reshape_effect_target_site`

Candidate-local inventory of the ownership evidence before target resolution. One site concerns one preservation candidate in one supplied reshape frame.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Current turn containing the directive, source and qualifiers. |
| `directive` | 1 | ref to `sem.supplied_directive` | Verified supplied directive on that turn. |
| `frame` | 1 | ref to `ground.reshape_frame` | Exact reshape frame whose preservation candidate is being interpreted. |
| `content` | 1 | ref to `syntax.nominal` | Original property or change nominal whose ownership is in question. |
| `source` | 1 | ref to `turn.passage` | Frame’s current supplied passage. In a resolved target this is the chosen target. |
| `source_nominal` | 1 | ref to `syntax.nominal` | Original source nominal selected by this frame. |
| `policy` | 1 | ref to `sem.effect_target_policy` | Exact effect-target interpretation policy. |
| `candidate` | 1 | ref to `ground.reshape_preservation` | Original structural preservation candidate being resolved. |
| `qualifier` | 0+ | ref to `syntax.relation` | Original closure-sensitive qualifier relations or the explicitly resolved owner edge. |
| `possessor` | 0+ | ref to `turn.lexical_span` | Aligned possessive spans present on the property nominal. |

### `sem.reshape_effect_target`

Resolved target of the preservation effect. A local possessive requires an aligned source antecedent and an eligible scope. An explicit qualifier requires the actual owned relation and aligned same-passage deictic. Later stages compare turn, directive, frame, property argument, passage, selected source nominal, preservation candidate, and policy before using the requirement.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `site` | 1 | ref to `ground.reshape_effect_target_site` | Exact candidate-local inventory used in the decision. |
| `turn` | 1 | ref to `turn.input` | Current turn containing the directive, source and qualifiers. |
| `directive` | 1 | ref to `sem.supplied_directive` | Verified supplied directive on that turn. |
| `frame` | 1 | ref to `ground.reshape_frame` | Exact reshape frame whose preservation candidate is being interpreted. |
| `content` | 1 | ref to `syntax.nominal` | Original property or change nominal whose ownership is in question. |
| `source` | 1 | ref to `turn.passage` | Frame’s current supplied passage. In a resolved target this is the chosen target. |
| `source_nominal` | 1 | ref to `syntax.nominal` | Original source nominal selected by this frame. |
| `policy` | 1 | ref to `sem.effect_target_policy` | Exact effect-target interpretation policy. |
| `candidate` | 1 | ref to `ground.reshape_preservation` | Original structural preservation candidate being resolved. |
| `qualifier` | 0+ | ref to `syntax.relation` | Original closure-sensitive qualifier relations or the explicitly resolved owner edge. |
| `mode` | 1 | `default`, `local_possessive`, `qualified` | Whether resolution used an unqualified default, a local possessive, or an explicit source qualification. |
| `qualifier_nominal` | 0–1 | ref to `syntax.nominal` | Original owner nominal in an explicitly qualified argument. |
| `span` | 0+ | ref to `turn.lexical_span` | Ordered witnesses for the possessive and its antecedent, or for the property head, owner marker and qualified source. |

### `sem.unresolved_effect_target`

A preservation candidate had insufficient, conflicting, or unsupported target evidence. This diagnostic carries the original syntax and any aligned possessive. It has no authority to emit a required effect or discharge a role.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `site` | 1 | ref to `ground.reshape_effect_target_site` | Exact candidate-local inventory used in the decision. |
| `turn` | 1 | ref to `turn.input` | Current turn containing the directive, source and qualifiers. |
| `directive` | 1 | ref to `sem.supplied_directive` | Verified supplied directive on that turn. |
| `frame` | 1 | ref to `ground.reshape_frame` | Exact reshape frame whose preservation candidate is being interpreted. |
| `content` | 1 | ref to `syntax.nominal` | Original property or change nominal whose ownership is in question. |
| `source` | 1 | ref to `turn.passage` | Frame’s current supplied passage. In a resolved target this is the chosen target. |
| `source_nominal` | 1 | ref to `syntax.nominal` | Original source nominal selected by this frame. |
| `policy` | 1 | ref to `sem.effect_target_policy` | Exact effect-target interpretation policy. |
| `candidate` | 1 | ref to `ground.reshape_preservation` | Original structural preservation candidate being resolved. |
| `qualifier` | 0+ | ref to `syntax.relation` | Original closure-sensitive qualifier relations or the explicitly resolved owner edge. |
| `possessor` | 0+ | ref to `turn.lexical_span` | Aligned possessive spans present on the property nominal. |

### `ground.reshape_effect_surface_qualifier`

Original relation owned by a property nominal, or an aligned qualifier marker directly after it. A marker whose syntax owner differs can suppress the default while leaving the qualifier’s target unresolved.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Current turn containing the directive, source and qualifiers. |
| `content` | 1 | ref to `syntax.nominal` | Original property or change nominal whose ownership is in question. |
| `edge` | 1 | ref to `syntax.relation` | Original relation with the owned or adjacent qualifier. |

### `sem.answer_policy`

Declares the lexical classes for a closed presentation directive.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `verbs` | 1 | ref to `graph.value_class` | Presentation verb class. |
| `markers` | 1 | ref to `graph.value_class` | Allowed presentation markers. |
| `quantity` | 1 | ref to `graph.value_class` | Recognized one-unit count spellings. |
| `only` | 1 | ref to `graph.value_class` | Literal exclusivity tokens. |
| `definite` | 1 | ref to `graph.value_class` | Licensed determiner class. |

### `sem.answer_kind`

Declares a presentation shape and the projection it requests. The current exact forms request one unit.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `head` | 1+ | string | Declared presentation nominal heads. |
| `mode` | 1 | `only`, `exact` | Whether the presentation is payload-only or requests an exact unit count. |
| `unit` | 0–1 | `number`, `word`, `sentence` | Unit that the exact presentation must measure. |
| `marker` | 0+ | string | Markers eligible for this answer kind. |
| `descriptor` | 0–1 | string | Optional required nominal descriptor. |

### `ground.answer_port`

Original syntax and lexical boundary for a candidate presentation suffix. If the reader attaches the suffix to a content nominal, that nominal remains part of the original content graph.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Exact original turn containing both the content and the presentation. |
| `owner` | 1 | ref to `syntax.clause`, `syntax.nominal` | Original syntax owner of the lexical boundary or presentation phrase. |
| `nominal` | 1 | ref to `syntax.nominal` | Original presentation nominal. |
| `boundary` | 1 | ref to `turn.lexical_span` | Aligned lexical span at the content/presentation boundary. |
| `marker_span` | 0–1 | ref to `turn.lexical_span` | Aligned marker span of the presentation relation. |
| `relation` | 0–1 | ref to `syntax.relation` | Original relation introducing the presentation nominal. |
| `trailing` | 0–1 | ref to `turn.lexical_span` | Aligned final exclusivity modifier, when carried by the presentation clause. |
| `form` | 1 | `command`, `fragment`, `fused` | Reader shape of this presentation candidate. |
| `split` | 1 | integer ≥ 1 | UTF-16 start of the first presentation token in this turn. |
| `token` | 1 | string | Exact original bytes of that token. |
| `surface_relation` | 0–1 | ref to `sem.surface_relation` | Original relation and verified surface ownership when the format uses a marker edge. |

### `ground.answer_payload`

Closed nominal payload of a presentation candidate, with its ordered lexical evidence.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `port` | 1 | ref to `ground.answer_port` | Original presentation port whose payload is being verified. |
| `kind` | 1 | ref to `sem.answer_kind` | Declared presentation shape and compatible projection. |
| `span` | 1+ | ref to `turn.lexical_span` | Original aligned lexical span or ordered spans that witness the form. |

### `sem.answer_obligation`

Presentation obligation on the original turn. The source text remains intact. Content admission additionally requires its verified prefix region and independent operation scope.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Exact original turn containing both the content and the presentation. |
| `owner` | 1 | ref to `syntax.clause`, `syntax.nominal` | Original syntax owner of the lexical boundary or presentation phrase. |
| `nominal` | 1 | ref to `syntax.nominal` | Original presentation nominal. |
| `boundary` | 1 | ref to `turn.lexical_span` | Aligned lexical span at the content/presentation boundary. |
| `relation` | 0–1 | ref to `syntax.relation` | Original relation introducing the presentation nominal. |
| `kind` | 1 | ref to `sem.answer_kind` | Declared presentation shape and compatible projection. |
| `policy` | 1 | ref to `sem.answer_policy` | Declared lexical or geometry policy for this proof or invocation. |
| `span` | 1+ | ref to `turn.lexical_span` | Original aligned lexical span or ordered spans that witness the form. |
| `split` | 1 | integer ≥ 1 | Exact original boundary, including a final token inside an aligned mixed span. |
| `token` | 1 | string | Exact original string of the boundary token. |
| `surface_relation` | 0–1 | ref to `sem.surface_relation` | Original relation and verified surface ownership when the format uses a marker edge. |

### `ground.answer_shape`

Reconstructed presentation shape shared by the semantic publisher and planner. Every inherited slot must match the published obligation before the content scope may be opened.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Exact original turn containing both the content and the presentation. |
| `owner` | 1 | ref to `syntax.clause`, `syntax.nominal` | Original syntax owner of the lexical boundary or presentation phrase. |
| `nominal` | 1 | ref to `syntax.nominal` | Original presentation nominal. |
| `boundary` | 1 | ref to `turn.lexical_span` | Aligned lexical span at the content/presentation boundary. |
| `relation` | 0–1 | ref to `syntax.relation` | Original relation introducing the presentation nominal. |
| `kind` | 1 | ref to `sem.answer_kind` | Declared presentation shape and compatible projection. |
| `policy` | 1 | ref to `sem.answer_policy` | Declared lexical or geometry policy for this proof or invocation. |
| `span` | 1+ | ref to `turn.lexical_span` | Original aligned lexical span or ordered spans that witness the form. |
| `split` | 1 | integer ≥ 1 | Exact original boundary, including a final token inside an aligned mixed span. |
| `token` | 1 | string | Exact original string of the boundary token. |
| `surface_relation` | 0–1 | ref to `sem.surface_relation` | Original relation and verified surface ownership when the format uses a marker edge. |

### `ground.answer_scope`

Closed presentation suffix and same-turn content-clause anchor. The original suffix clause, relation and nominal remain visible to other consumers. Only the listed presentation nodes can be exempted from a compatible content scope check.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Exact original turn containing both the content and the presentation. |
| `obligation` | 1 | ref to `sem.answer_obligation` | Exact presentation obligation on the original turn. |
| `region` | 1 | ref to `tool.request_region_result` | Independently checked immutable content region. |
| `clause` | 1 | ref to `syntax.clause` | Original clause anchoring the content request or literal query role. |
| `nominal` | 1 | ref to `syntax.nominal` | Original presentation nominal. |
| `presentation_clause` | 0–1 | ref to `syntax.clause` | Original independent clause consumed by the presentation. |
| `presentation_relation` | 0–1 | ref to `syntax.relation` | Original relationship consumed by the presentation. |
| `mixed` | 0–1 | ref to `syntax.nominal` | Original content nominal shared with presentation syntax, including an initial question marker the reader attached to the format command. Only a complete literal operation may consume this mixed shape. |
| `kind` | 1 | ref to `sem.answer_kind` | Exact presentation kind reverified against the original structural and lexical shape. |
| `content_span` | 1 | ref to `turn.lexical_span` | Unique aligned lexical anchor of the content clause, inside the verified prefix. |
| `surface_relation` | 0–1 | ref to `sem.surface_relation` | Original relation and verified surface ownership when the format uses a marker edge. |

### `plan.answer_projection`

Links one authorized content step and its exact raw result to a compatible presentation profile. Reply selection reconstructs this match before comparing the independently verified value.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `value` | 1 | string | Exact raw answer value. |
| `scope` | 1 | ref to `ground.answer_scope` or `ground.source_answer_scope` | Verified wrapper around the original content request. |
| `obligation` | 1 | ref to `sem.answer_obligation` or `sem.source_answer_obligation` | Exact presentation obligation on the original turn. |
| `profile` | 1 | ref to `tool.answer_projection_profile` | Typed result profile specifying how the projection is verified. |
| `step` | 1 | ref to `plan.step`, `plan.arithmetic_step`, `plan.text_step` | Exact content step selected for this operation. |
| `source` | 1 | ref to `tool.result`, `tool.arithmetic_value`, `tool.text_result` | Exact original typed result and value being presented. |

### `ground.answer_input`

Literal surface consumed by arithmetic and text operation grammars. A scoped input is the verified prefix of the original turn. An ordinary input carries the original full turn.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Exact original turn containing both the content and the presentation. |
| `clause` | 1 | ref to `syntax.clause` | Original clause anchoring the content request or literal query role. |
| `text` | 1 | string | Unmodified text slice or full turn, as appropriate. |
| `scope` | 0–1 | ref to `ground.answer_scope` | Verified wrapper around the original content request. |
| `exempt_clause` | 0+ | ref to `syntax.clause` | Original presentation or verified interrogative fragment excluded from the content clause inventory. |

### `ground.answer_query_fragment`

An otherwise closed arithmetic interrogative whose reader repeats the query word in a bare fragment.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `scope` | 1 | ref to `ground.answer_scope` | Verified wrapper around the original content request. |
| `clause` | 1 | ref to `syntax.clause` | Original clause anchoring the content request or literal query role. |

### `ground.answer_clause_anchor`

Same-turn lexical word owned by the proposed content clause, or by its original fragment nominal.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Exact original turn containing both the content and the presentation. |
| `clause` | 1 | ref to `syntax.clause` | Original clause anchoring the content request or literal query role. |
| `span` | 1 | ref to `turn.lexical_span` | Original aligned lexical span or ordered spans that witness the form. |

### `plan.answer_capability`

Binds declared answer forms to a typed result projection profile. Tool planning and retrieval remain independent of presentation.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `kind` | 1+ | ref to `sem.answer_kind` | Declared presentation shape and compatible projection. |
| `profile` | 1 | ref to `tool.answer_projection_profile` | Typed result profile specifying how the projection is verified. |

### `ground.answer_rendered`

Local witness that selection produced a verified presentation of this exact result.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `tool.result`, `tool.arithmetic_value`, `tool.text_result` | Exact original typed result and value being presented. |

### `tool.request_region_policy`

Character-level delimiter policy for a text region. The primitive checks boundaries and quotes without interpreting English.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `separator` | 1+ | string | Allowed punctuation before the selected split. |
| `terminal` | 1+ | string | Allowed punctuation after the fully witnessed directive tail. |

### `tool.request_region`

Requests one exact side of a same-turn source boundary. Optional tail spans allow the caller to prove complete coverage of the trailing directive.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Exact original turn containing both the content and the presentation. |
| `boundary` | 1 | ref to `turn.lexical_span` | Aligned lexical span at the content/presentation boundary. |
| `owner` | 1 | ref to `syntax.clause`, `syntax.nominal`, `syntax.relation`, `syntax.coordination` | Original syntax owner of the lexical boundary or presentation phrase. |
| `split` | 1 | integer | UTF-16 index of the boundary in the original turn. |
| `side` | 1 | `before`, `after` | Which exact side of the boundary to project. |
| `policy` | 1 | ref to `tool.request_region_policy` | Declared lexical or geometry policy for this proof or invocation. |
| `tail` | 0+ | ref to `turn.lexical_span` | Optional ordered lexical spans covering the full trailing region. |
| `input` | 1+ | ref to `turn.input`, `turn.lexical_span`, `syntax.clause`, `syntax.nominal`, `syntax.relation`, `syntax.coordination`, `tool.request_region_policy` | Exact typed operands passed to the native operation. |
| `boundary_token` | 0–1 | string | Exact final token of the lexical span when the split uses that token’s start. |

### `tool.request_region_result`

Outcome of the exact immutable turn region check. A verified result retains its original UTF-16 bounds and raw text.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `query` | 1 | ref to `tool.request_region` | Actual region verification invocation. |
| `turn` | 1 | ref to `turn.input` | Exact original turn containing both the content and the presentation. |
| `boundary` | 1 | ref to `turn.lexical_span` | Aligned lexical span at the content/presentation boundary. |
| `owner` | 1 | ref to `syntax.clause`, `syntax.nominal`, `syntax.relation`, `syntax.coordination` | Original syntax owner of the lexical boundary or presentation phrase. |
| `status` | 1 | `verified`, `invalid`, `limit` | Verification outcome. Only verified outcomes carry a public value or region. |
| `start` | 0–1 | integer | Inclusive UTF-16 start of the unchanged region. |
| `end` | 0–1 | integer | Exclusive UTF-16 end of the unchanged region. |
| `text` | 0–1 | string | Unmodified text slice or full turn, as appropriate. |

### `tool.answer_projection_profile`

Describes the result type and fields suitable for exact presentation verification.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source_type` | 1 | atom | Declared type of the original tool result. |
| `status_field` | 1 | string | Field identifying native result status. |
| `success_status` | 1 | atom | Status required before presentation is attempted. |
| `value_field` | 1 | string | Field containing the untouched answer payload. |
| `serialization` | 1 | `verbatim`, `number` | Whether the native result is treated as verbatim text or an exact numeric representation. |

### `tool.verify_answer_projection`

Checks the requested presentation against an existing typed result without truncating or rewriting its value.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `tool.result`, `tool.arithmetic_value`, `tool.text_result` | Exact original typed result and value being presented. |
| `profile` | 1 | ref to `tool.answer_projection_profile` | Typed result profile specifying how the projection is verified. |
| `mode` | 1 | `only`, `exact` | Whether the presentation is payload-only or requests an exact unit count. |
| `unit` | 0–1 | `number`, `word`, `sentence` | Unit that the exact presentation must measure. |
| `count` | 0–1 | integer | Required number of units in exact mode. |
| `input` | 1+ | ref to `tool.result`, `tool.arithmetic_value`, `tool.text_result`, `tool.answer_projection_profile` | Exact typed operands passed to the native operation. |

### `tool.answer_projection_result`

Independent outcome of the presentation check. A verified result retains the exact value of the underlying tool result.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `invocation` | 1 | ref to `tool.verify_answer_projection` | Exact verification call that produced this result. |
| `source` | 1 | ref to `tool.result`, `tool.arithmetic_value`, `tool.text_result` | Exact original typed result and value being presented. |
| `status` | 1 | `verified`, `invalid`, `mismatch`, `limit` | Verification outcome. Only verified outcomes carry a public value or region. |
| `value` | 0–1 | string | Exact raw answer value. |

### `ground.answer_lookup_residual`

An original nominal in the wrapped request that is neither a bare lookup argument nor the witnessed presentation nominal. It blocks the scoped lookup.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `clause` | 1 | ref to `syntax.clause` | Original content clause whose lookup would leave the nominal unused. |
| `nominal` | 1 | ref to `syntax.nominal` | The unaccounted original nominal. |

### `sem.surface_relation_policy`

Declares which action and marker classes can supply an adjacent surface attachment and whether a rooted disagreement can be projected.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `action_class` | 1 | ref to `graph.value_class` | Lexical class that licenses the proposed action. |
| `marker_class` | 1 | ref to `graph.value_class` | Lexical class of allowed relation markers. |
| `allow_projection` | 1 | boolean | Allows projection of a rooted parser-owner disagreement. |

### `ground.surface_site`

A policy-eligible aligned action occurrence followed by a candidate marker. Projection uses this point as the content boundary.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Original turn containing the action, arguments and lexical evidence. |
| `owner` | 1 | ref to `syntax.clause`, `syntax.nominal` | Exact original owner of the lexical field or proposed action site. |
| `owner_span` | 1 | ref to `turn.lexical_span` | Original verb or nominal head span that contains the aligned action token. |
| `policy` | 1 | ref to `sem.surface_relation_policy` | Exact declared policy underwriting the candidate. |
| `split` | 1 | integer | UTF-16 start of the potential presentation tail. |
| `token` | 1 | string | Exact aligned token at the split. |
| `form` | 1 | `command`, `fused` | Direct command or fused nominal reader shape. |

### `ground.surface_member`

Membership reached from an original action through its original syntax ports, relation or coordination. The bounded graph carries the original parent and edge where present.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `site` | 1 | ref to `ground.surface_site` | Exact aligned site associated with the relation candidate. |
| `root` | 1 | ref to `syntax.clause` | Original content clause anchoring the component. |
| `node` | 1 | ref to `syntax.clause`, `syntax.nominal`, `syntax.coordination` | One original syntax member reached from the root. |
| `parent` | 0–1 | ref to `syntax.clause`, `syntax.nominal`, `syntax.coordination` | Original parent through which this member was reached. |
| `edge` | 0–1 | ref to `syntax.relation` | Exact original relation, whose parser owner is preserved. |

### `sem.surface_relation`

A candidate relation with both the parser’s owner and the owner supported by the written order. Written and projected forms use the same downstream port. A projected form carries its original content root and the bounded node and relation inventory. The planner reconstructs that inventory before consuming the relation.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Original turn containing the action, arguments and lexical evidence. |
| `edge` | 1 | ref to `syntax.relation` | Exact original relation, whose parser owner is preserved. |
| `parser_owner` | 1 | ref to `syntax.clause`, `syntax.nominal`, `syntax.coordination` | Original `from` endpoint on the syntax edge. |
| `surface_owner` | 1 | ref to `syntax.clause`, `syntax.nominal` | Candidate owner whose aligned occurrence directly precedes the marker. |
| `target` | 1 | ref to `syntax.nominal` | Original nominal reached by the relation; the projection does not change it. |
| `owner_span` | 1 | ref to `turn.lexical_span` | Original verb or nominal head span that contains the aligned action token. |
| `marker_span` | 1 | ref to `turn.lexical_span` | Original aligned relation marker occurrence. |
| `target_span` | 1 | ref to `turn.lexical_span` | First aligned lexical occurrence in the original target. |
| `policy` | 1 | ref to `sem.surface_relation_policy` | Exact declared policy underwriting the candidate. |
| `mode` | 1 | `written`, `projected` | Whether parser and surface owner agree or the policy admits a rooted projection. |
| `root` | 0–1 | ref to `syntax.clause` | Original content clause anchoring the component. |
| `path` | 0+ | ref to `syntax.clause`, `syntax.nominal`, `syntax.coordination` | Set of original node references supporting the content component, stored in ID order. It does not encode a traversal route. |
| `edge_path` | 0+ | ref to `syntax.relation` | Set of original relation references in the content component, stored in ID order. It does not encode traversal order. |

### `ground.surface_relation`

Private evidence that the published surface relation agrees with the same exact site and reconstructed original graph.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `evidence` | 1 | ref to `sem.surface_relation` | Published relation witness whose full tuple matched the local reconstruction. |
| `site` | 1 | ref to `ground.surface_site` | Exact aligned site associated with the relation candidate. |

### `ground.nominal_label`

Scoped lookup label for the original nominal. If the original head crosses the presentation boundary, only the native exact content-side occurrence may supply its text.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `syntax.clause` | Original clause that requested this lookup label. |
| `nominal` | 1 | ref to `syntax.nominal` | Original syntax nominal being projected or labeled. |
| `text` | 1 | string | Unchanged raw occurrence text or source-aligned lookup label, as appropriate. |
| `projection` | 0–1 | ref to `tool.surface_occurrence_result` | Exact native head occurrence used for the label where needed. |

### `ground.surface_relation_shape`

Local relation interpretation reconstructed independently by the semantics and planning stages.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Original turn containing the action, arguments and lexical evidence. |
| `edge` | 1 | ref to `syntax.relation` | Exact original relation, whose parser owner is preserved. |
| `parser_owner` | 1 | ref to `syntax.clause`, `syntax.nominal`, `syntax.coordination` | Original `from` endpoint on the syntax edge. |
| `surface_owner` | 1 | ref to `syntax.clause`, `syntax.nominal` | Candidate owner whose aligned occurrence directly precedes the marker. |
| `target` | 1 | ref to `syntax.nominal` | Original nominal reached by the relation; the projection does not change it. |
| `owner_span` | 1 | ref to `turn.lexical_span` | Original verb or nominal head span that contains the aligned action token. |
| `marker_span` | 1 | ref to `turn.lexical_span` | Original aligned relation marker occurrence. |
| `target_span` | 1 | ref to `turn.lexical_span` | First aligned lexical occurrence in the original target. |
| `policy` | 1 | ref to `sem.surface_relation_policy` | Exact declared policy underwriting the candidate. |
| `mode` | 1 | `written`, `projected` | Whether parser and surface owner agree or the policy admits a rooted projection. |
| `root` | 0–1 | ref to `syntax.clause` | Original content clause anchoring the component. |
| `path` | 0+ | ref to `syntax.clause`, `syntax.nominal`, `syntax.coordination` | Set of original node references supporting the content component, stored in ID order. It does not encode a traversal route. |
| `edge_path` | 0+ | ref to `syntax.relation` | Set of original relation references in the content component, stored in ID order. It does not encode traversal order. |

### `ground.surface_edge`

Original edge and adjacent aligned surface site before a policy chooses written or projected ownership.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `site` | 1 | ref to `ground.surface_site` | Exact aligned site associated with the relation candidate. |
| `turn` | 1 | ref to `turn.input` | Original turn containing the action, arguments and lexical evidence. |
| `edge` | 1 | ref to `syntax.relation` | Exact original relation, whose parser owner is preserved. |
| `parser_owner` | 1 | ref to `syntax.clause`, `syntax.nominal`, `syntax.coordination` | Original `from` endpoint on the syntax edge. |
| `surface_owner` | 1 | ref to `syntax.clause`, `syntax.nominal` | Candidate owner whose aligned occurrence directly precedes the marker. |
| `target` | 1 | ref to `syntax.nominal` | Original nominal reached by the relation; the projection does not change it. |
| `owner_span` | 1 | ref to `turn.lexical_span` | Original verb or nominal head span that contains the aligned action token. |
| `marker_span` | 1 | ref to `turn.lexical_span` | Original aligned relation marker occurrence. |
| `target_span` | 1 | ref to `turn.lexical_span` | First aligned lexical occurrence in the original target. |
| `policy` | 1 | ref to `sem.surface_relation_policy` | Exact declared policy underwriting the candidate. |

### `ground.surface_path_conflict`

More than one raw parent path reaches a member under the same candidate root. The conflict prevents projected ownership.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `site` | 1 | ref to `ground.surface_site` | Exact aligned site associated with the relation candidate. |
| `root` | 1 | ref to `syntax.clause` | Original content clause anchoring the component. |

### `ground.nominal_projection`

Exact native occurrence whose text and separator gap both match the original turn. Its original lexical dependents must remain on the content side.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `source` | 1 | ref to `syntax.clause` | Original clause that requested this lookup label. |
| `nominal` | 1 | ref to `syntax.nominal` | Original syntax nominal being projected or labeled. |
| `occurrence` | 1 | ref to `tool.surface_occurrence_result` | Verified native result carrying the original head interval. |
| `head` | 1 | string | Exact raw content-side head from the verified lexical interval. |
| `dependent` | 0+ | ref to `turn.lexical_span` | Original aligned dependents retained from the content side of the same nominal. |

### `ground.surface_span_conflict`

Duplicate lexical evidence for a dependent slot of an original nominal.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Original turn containing the action, arguments and lexical evidence. |
| `nominal` | 1 | ref to `syntax.nominal` | Original syntax nominal being projected or labeled. |

### `tool.project_surface_occurrence`

Projects the exact canonical part of an aligned occurrence inside the authorized content region. The native primitive rechecks the original region query and optional region result.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Original turn containing the action, arguments and lexical evidence. |
| `owner` | 1 | ref to `syntax.clause`, `syntax.nominal`, `syntax.relation`, `syntax.coordination` | Exact original owner of the lexical field or proposed action site. |
| `span` | 1 | ref to `turn.lexical_span` | Original aligned lexical field occurrence. |
| `region_query` | 1 | ref to `tool.request_region` | Exact original request-region invocation, rechecked by the native tool. |
| `region` | 0–1 | ref to `tool.request_region_result` | Optional original verified region result for independent rechecking. |
| `input` | 1+ | ref to `turn.input`, `syntax.clause`, `syntax.nominal`, `syntax.relation`, `syntax.coordination`, `turn.lexical_span`, `tool.request_region`, `tool.request_region_result`, `tool.request_region_policy` | Complete union of the region query’s operands and the occurrence operands. |

### `tool.surface_occurrence_result`

Native result of a lexical interval projection. A verified clipped occurrence retains the full content head and the exact separator gap up to its region boundary.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `query` | 1 | ref to `tool.project_surface_occurrence` | Exact native invocation that projected the occurrence. |
| `turn` | 1 | ref to `turn.input` | Original turn containing the action, arguments and lexical evidence. |
| `owner` | 1 | ref to `syntax.clause`, `syntax.nominal`, `syntax.relation`, `syntax.coordination` | Exact original owner of the lexical field or proposed action site. |
| `span` | 1 | ref to `turn.lexical_span` | Original aligned lexical field occurrence. |
| `region_query` | 1 | ref to `tool.request_region` | Exact original request-region invocation, rechecked by the native tool. |
| `region` | 0–1 | ref to `tool.request_region_result` | Optional original verified region result for independent rechecking. |
| `status` | 1 | `verified`, `invalid`, `limit` | Whether interval verification succeeded, failed, or hit a resource limit. |
| `start` | 0–1 | integer | Inclusive UTF-16 start in the unmodified turn. |
| `end` | 0–1 | integer | Exclusive UTF-16 end in the unmodified turn. |
| `text` | 0–1 | string | Unchanged raw occurrence text or source-aligned lookup label, as appropriate. |
| `gap` | 0–1 | string | Exact bytes between a clipped occurrence’s end and the content boundary, including the declared separator. |

### `ground.nominal_label_request`

Requests a label only for an original nominal licensed by a bare or property lookup. Unrelated nouns do not trigger label construction.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `nominal` | 1 | ref to `syntax.nominal` | Original lookup argument whose label is needed. |
| `source` | 1 | ref to `syntax.clause` | Original clause that owns the lookup request. |
| `relation` | 0–1 | atom | Grounded lookup predicate for the bare copular query. Property requests obtain the predicate from their separate role proof. |

### `expr.grammar`

Typed lexical and binding policy for a neutral expression. Paired delimiters correspond by list position. The parser never chooses an executable arithmetic meaning.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `operator` | 0+ | ref to `expr.operator` | Opaque operator declaration, or list of eligible operator declarations. |
| `lexeme` | 0+ | ref to `expr.lexeme` | Typed lexical declaration used for this spelling. |
| `open` | 0+ | string | Opening grouping delimiters in paired order. |
| `close` | 0+ | string | Matching closing delimiter or its original token. |
| `separator` | 0+ | string | Declared infix separator or its original token. |

### `expr.operator`

Opaque operator syntax declaration. The two binding powers govern Pratt parsing and are checked again before planning.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `fixity` | 1 | `prefix`, `infix` | Prefix or infix grammatical use. |
| `left_bp` | 0–1 | integer | Binding power required to begin an infix continuation. |
| `right_bp` | 1 | integer | Minimum binding power for the operator’s following argument. |
| `allow_separator` | 0–1 | boolean | Allows a declared separator immediately before this infix operator. |

### `expr.lexeme`

Declares a literal spelling or operator aliases by fixity. The native tokenizer keeps the original spelling and bounds. The validator accepts exact spelling with case folding, whitespace variation between two atoms, and an optional gap between one symbol and an identifier. Longer aliases require their declared spacing for validation.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `surface` | 1 | string | Literal written lexeme spelling. |
| `operator` | 0+ | ref to `expr.operator` | Opaque operator declaration, or list of eligible operator declarations. |
| `literal` | 0–1 | string | Declared or checked decimal value. |
| `decimal_right_boundary` | 0–1 | boolean | Permits a declared symbol–identifier operator spelling immediately before an unsigned decimal operand. |

### `tool.parse_expression_ir`

Verifies the exact source interval and parses it against the supplied typed operator and lexical inventory.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Exact original turn whose coordinates and source are used. |
| `start` | 1 | integer | Inclusive absolute UTF-16 start in that turn. |
| `end` | 1 | integer | Exclusive absolute UTF-16 end in that turn. |
| `text` | 1 | string | Original source text at the declared interval. |
| `grammar` | 1 | ref to `expr.grammar` | Exact typed grammar used to parse this expression. |
| `input` | 1+ | ref to `turn.input`, `expr.grammar`, `expr.operator`, `expr.lexeme` | Exact source and grammar declaration inventory read by the native parser. |

### `expr.parse_result`

Neutral parse outcome. A successful result carries the complete token inventory and a rooted syntax tree.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `query` | 1 | ref to `tool.parse_expression_ir` | Original neutral parser invocation. |
| `turn` | 1 | ref to `turn.input` | Exact original turn whose coordinates and source are used. |
| `grammar` | 1 | ref to `expr.grammar` | Exact typed grammar used to parse this expression. |
| `status` | 1 | `parsed`, `invalid`, `limit` | Native parse outcome. |
| `reason` | 0–1 | `source`, `policy`, `token`, `syntax`, `budget` | Specific native rejection or resource-limit reason. |
| `root` | 0–1 | ref to `expr.node` | Exact root of the original neutral expression tree. |
| `token` | 0+ | ref to `expr.token` | Original token or complete token inventory as declared by the type. |
| `node` | 0+ | ref to `expr.node` | Original neutral node or complete node inventory as declared by the type. |

### `expr.token`

One ordered lexical occurrence, including its exact preceding gap and original UTF-16 source offsets.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `query` | 1 | ref to `tool.parse_expression_ir` | Original neutral parser invocation. |
| `turn` | 1 | ref to `turn.input` | Exact original turn whose coordinates and source are used. |
| `index` | 1 | integer | Zero-based index in the original token stream. |
| `start` | 1 | integer | Inclusive absolute UTF-16 start in that turn. |
| `end` | 1 | integer | Exclusive absolute UTF-16 end in that turn. |
| `text` | 1 | string | Original source text at the declared interval. |
| `gap` | 1 | string | Exact source bytes from the previous token’s end, or from expression start for the first token. |
| `kind` | 1 | `literal`, `operator`, `open`, `close`, `separator` | Neutral syntactic form. |
| `literal` | 0–1 | string | Declared or checked decimal value. |
| `lexeme` | 0–1 | ref to `expr.lexeme` | Typed lexical declaration used for this spelling. |
| `operator` | 0+ | ref to `expr.operator` | Opaque operator declaration, or list of eligible operator declarations. |

### `expr.node`

Neutral expression tree node. Explicit groups, prefix applications, and infix operands retain their original token references.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `query` | 1 | ref to `tool.parse_expression_ir` | Original neutral parser invocation. |
| `turn` | 1 | ref to `turn.input` | Exact original turn whose coordinates and source are used. |
| `start` | 1 | integer | Inclusive absolute UTF-16 start in that turn. |
| `end` | 1 | integer | Exclusive absolute UTF-16 end in that turn. |
| `kind` | 1 | `literal`, `prefix`, `infix`, `group` | Neutral syntactic form. |
| `token` | 1 | ref to `expr.token` | Original token or complete token inventory as declared by the type. |
| `operator` | 0–1 | ref to `expr.operator` | Opaque operator declaration, or list of eligible operator declarations. |
| `literal` | 0–1 | string | Declared or checked decimal value. |
| `left` | 0–1 | ref to `expr.node` | Exact left operand. |
| `right` | 0–1 | ref to `expr.node` | Exact right operand. |
| `child` | 0–1 | ref to `expr.node` | Exact sole operand or grouped expression. |
| `close` | 0–1 | ref to `expr.token` | Matching closing delimiter or its original token. |
| `separator` | 0–1 | ref to `expr.token` | Declared infix separator or its original token. |

### `ground.expression_operation`

SOP mapping from an opaque parsed operator to a supported arithmetic primitive or a bounded compound expansion.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `operator` | 1 | ref to `expr.operator` | Opaque operator declaration, or list of eligible operator declarations. |
| `form` | 1 | `binary`, `identity`, `prefix_left`, `preprocess_left` | SOP expansion form for the declared opaque operator. |
| `primitive` | 0–1 | `add`, `subtract`, `multiply`, `divide` | Authorized executable arithmetic primitive for the final operation. |
| `preparatory` | 0–1 | `add`, `subtract`, `multiply`, `divide` | Executable primitive applied in the left-preprocessing expansion. |
| `constant` | 0–1 | string | Declared literal used by an expansion. |

### `ground.expression_clause_policy`

Licenses an original verb plus marker as syntax for an already parsed operator. Correct governed operands still require independent proof.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `operator` | 1 | ref to `expr.operator` | Opaque operator declaration, or list of eligible operator declarations. |
| `verb` | 1 | string | Aligned verb spelling required by this source operator policy. |
| `marker` | 1 | string | Aligned original relation marker required by this policy. |

### `ground.answer_content_scope`

A verified content region and its original presentation obligation. Independent or unresolved content clauses can still prevent authorization.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Exact original turn containing both the content and the presentation. |
| `obligation` | 1 | ref to `sem.answer_obligation` | Exact presentation obligation on the original turn. |
| `region` | 1 | ref to `tool.request_region_result` | Independently checked immutable content region. |
| `clause` | 1 | ref to `syntax.clause` | Original clause anchoring the content request or literal query role. |
| `nominal` | 1 | ref to `syntax.nominal` | Original presentation nominal. |
| `presentation_clause` | 0–1 | ref to `syntax.clause` | Original independent clause consumed by the presentation. |
| `presentation_relation` | 0–1 | ref to `syntax.relation` | Original relationship consumed by the presentation. |
| `mixed` | 0–1 | ref to `syntax.nominal` | Original content nominal shared with presentation syntax, including an initial question marker the reader attached to the format command. Only a complete literal operation may consume this mixed shape. |
| `kind` | 1 | ref to `sem.answer_kind` | Exact presentation kind reverified against the original structural and lexical shape. |
| `content_span` | 1 | ref to `turn.lexical_span` | Unique aligned lexical anchor of the content clause, inside the verified prefix. |
| `surface_relation` | 0–1 | ref to `sem.surface_relation` | Original relation and verified surface ownership when the format uses a marker edge. |

### `ground.expression_surface`

Original raw text or independently verified content prefix offered to SOP expression recognition.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Exact original turn whose coordinates and source are used. |
| `source` | 1 | ref to `syntax.clause` | Original syntax clause that owns the request. |
| `text` | 1 | string | Original source text at the declared interval. |
| `scope` | 0–1 | ref to `ground.answer_content_scope` | Provisional original content-region proof. |

### `ground.expression_parse`

Read-only rejoin of request, exact original source, and the corresponding native parser result.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `request` | 1 | ref to `ground.expression` | Original grounded expression candidate. |
| `result` | 1 | ref to `expr.parse_result` | Exact native parse result being authorized or verified. |
| `root` | 1 | ref to `expr.node` | Exact root of the original neutral expression tree. |
| `query` | 1 | ref to `tool.parse_expression_ir` | Original neutral parser invocation. |
| `arity` | 1 | integer | Number of original neutral nodes declared by the parser. |

### `ground.expression_supported_node`

Evidence that an original neutral node has a supported typed interpretation and valid argument shape.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `result` | 1 | ref to `expr.parse_result` | Exact native parse result being authorized or verified. |
| `node` | 1 | ref to `expr.node` | Original neutral node or complete node inventory as declared by the type. |

### `ground.expression_operator_clause`

An original nonfinite clause, marker, and exact left and right operand occurrences matched to a single ordered neutral operator node.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `result` | 1 | ref to `expr.parse_result` | Exact native parse result being authorized or verified. |
| `source` | 1 | ref to `syntax.clause` | Original syntax clause that owns the request. |
| `clause` | 1 | ref to `syntax.clause` | Original syntax clause verified for this role. |
| `left` | 1 | ref to `syntax.nominal` | Exact left operand. |
| `right` | 1 | ref to `syntax.nominal` | Exact right operand. |
| `attachment` | 1 | ref to `syntax.relation` | Exact original edge attaching the operator clause. |
| `argument` | 1 | ref to `syntax.relation` | Exact original operator-to-right-operand relation. |
| `operator` | 1 | ref to `expr.node` | Opaque operator declaration, or list of eligible operator declarations. |
| `policy` | 1 | ref to `ground.expression_clause_policy` | Declared source operator policy that licenses these roles. |

### `ground.expression_node_map`

Maps one authorized neutral node to its compiled arithmetic value node. A group or identity can share the child value node.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `result` | 1 | ref to `expr.parse_result` | Exact native parse result being authorized or verified. |
| `node` | 1 | ref to `expr.node` | Original neutral node or complete node inventory as declared by the type. |
| `value` | 1 | ref to `plan.arithmetic_node` | Compiled arithmetic node preserving the neutral operand order. |

### `ground.expression_authority`

Complete authorization to lower the verified expression after accounting for the current request and its supported syntax.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `request` | 1 | ref to `ground.expression` | Original grounded expression candidate. |
| `result` | 1 | ref to `expr.parse_result` | Exact native parse result being authorized or verified. |
| `root` | 1 | ref to `expr.node` | Exact root of the original neutral expression tree. |

### `ground.answer_query_fragment_clause`

A shallow query-word fragment already accounted for under the current content question.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Exact original turn whose coordinates and source are used. |
| `clause` | 1 | ref to `syntax.clause` | Original syntax clause verified for this role. |
| `fragment` | 1 | ref to `syntax.clause` | Original additional query-word fragment accounted for. |

### `ground.expression_token_source`

Same-turn evidence for exact token bytes and gap at their declared position in the ordered inventory.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `result` | 1 | ref to `expr.parse_result` | Exact native parse result being authorized or verified. |
| `token` | 1 | ref to `expr.token` | Original token or complete token inventory as declared by the type. |

### `ground.expression_reachable`

One original neutral node reached from the original expression root through declared child ports.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `result` | 1 | ref to `expr.parse_result` | Exact native parse result being authorized or verified. |
| `node` | 1 | ref to `expr.node` | Original neutral node or complete node inventory as declared by the type. |

### `ground.expression_token_use`

A single neutral node’s use of an original token.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `result` | 1 | ref to `expr.parse_result` | Exact native parse result being authorized or verified. |
| `node` | 1 | ref to `expr.node` | Original neutral node or complete node inventory as declared by the type. |
| `token` | 1 | ref to `expr.token` | Original token or complete token inventory as declared by the type. |

### `ground.expression_ir_conflict`

Neutral expression evidence that violates exact token ownership or the declared Pratt binding powers.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `result` | 1 | ref to `expr.parse_result` | Exact native parse result being authorized or verified. |

### `ground.expression_inventory`

Original neutral nodes reached from the root and the complete set of source-aligned and used tokens.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `result` | 1 | ref to `expr.parse_result` | Exact native parse result being authorized or verified. |
| `node` | 1+ | ref to `expr.node` | Original neutral node or complete node inventory as declared by the type. |
| `used` | 1+ | ref to `expr.token` | Complete inventory of token occurrences used by neutral nodes. |
| `aligned` | 1+ | ref to `expr.token` | Complete inventory of source-aligned tokens. |

### `ground.expression_operator_token`

Rejoins an exact source operator token to the declared lexical alias and eligible opaque operator.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `result` | 1 | ref to `expr.parse_result` | Exact native parse result being authorized or verified. |
| `token` | 1 | ref to `expr.token` | Original token or complete token inventory as declared by the type. |
| `operator` | 1 | ref to `expr.operator` | Opaque operator declaration, or list of eligible operator declarations. |

### `ground.expression_context`

Inherited Pratt minimum for one reachable neutral node. Parentheses restart this context at zero.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `result` | 1 | ref to `expr.parse_result` | Exact native parse result being authorized or verified. |
| `node` | 1 | ref to `expr.node` | Original neutral node or complete node inventory as declared by the type. |
| `min_bp` | 1 | integer | Minimum inherited binding power for this neutral node. |

### `ground.expression_node_proof`

Published exact neutral node whose full typed tuple the planner checks again before arithmetic lowering.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `query` | 1 | ref to `tool.parse_expression_ir` | Original neutral parser invocation. |
| `turn` | 1 | ref to `turn.input` | Exact original turn whose coordinates and source are used. |
| `start` | 1 | integer | Inclusive absolute UTF-16 start in that turn. |
| `end` | 1 | integer | Exclusive absolute UTF-16 end in that turn. |
| `kind` | 1 | `literal`, `prefix`, `infix`, `group` | Neutral syntactic form. |
| `token` | 1 | ref to `expr.token` | Original token or complete token inventory as declared by the type. |
| `operator` | 0–1 | ref to `expr.operator` | Opaque operator declaration, or list of eligible operator declarations. |
| `literal` | 0–1 | string | Declared or checked decimal value. |
| `left` | 0–1 | ref to `expr.node` | Exact left operand. |
| `right` | 0–1 | ref to `expr.node` | Exact right operand. |
| `child` | 0–1 | ref to `expr.node` | Exact sole operand or grouped expression. |
| `close` | 0–1 | ref to `expr.token` | Matching closing delimiter or its original token. |
| `separator` | 0–1 | ref to `expr.token` | Declared infix separator or its original token. |
| `result` | 1 | ref to `expr.parse_result` | Exact native parse result being authorized or verified. |
| `origin` | 1 | ref to `expr.node` | Exact original native record checked by this proof. |

### `ground.expression_token_proof`

Published exact neutral lexical occurrence whose full typed tuple the planner checks again before arithmetic lowering.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `query` | 1 | ref to `tool.parse_expression_ir` | Original neutral parser invocation. |
| `turn` | 1 | ref to `turn.input` | Exact original turn whose coordinates and source are used. |
| `index` | 1 | integer | Zero-based index in the original token stream. |
| `start` | 1 | integer | Inclusive absolute UTF-16 start in that turn. |
| `end` | 1 | integer | Exclusive absolute UTF-16 end in that turn. |
| `text` | 1 | string | Original source text at the declared interval. |
| `gap` | 1 | string | Exact source bytes from the previous token’s end, or from expression start for the first token. |
| `kind` | 1 | `literal`, `operator`, `open`, `close`, `separator` | Neutral syntactic form. |
| `literal` | 0–1 | string | Declared or checked decimal value. |
| `lexeme` | 0–1 | ref to `expr.lexeme` | Typed lexical declaration used for this spelling. |
| `operator` | 0+ | ref to `expr.operator` | Opaque operator declaration, or list of eligible operator declarations. |
| `result` | 1 | ref to `expr.parse_result` | Exact native parse result being authorized or verified. |
| `origin` | 1 | ref to `expr.token` | Exact original native record checked by this proof. |

### `ground.expression_replay_conflict`

Indicates that a current neutral record disagrees with a validated record at the same address.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `result` | 1 | ref to `expr.parse_result` | Exact native parse result being authorized or verified. |

### `ground.expression_verified`

Seals the exact source expression, query, original root, and ordered token and node inventories for the planner.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `request` | 1 | ref to `ground.expression` | Original grounded expression candidate. |
| `result` | 1 | ref to `expr.parse_result` | Exact native parse result being authorized or verified. |
| `query` | 1 | ref to `tool.parse_expression_ir` | Original neutral parser invocation. |
| `root` | 1 | ref to `expr.node` | Exact root of the original neutral expression tree. |
| `turn` | 1 | ref to `turn.input` | Exact original turn whose coordinates and source are used. |
| `source` | 1 | ref to `syntax.clause` | Original syntax clause that owns the request. |
| `grammar` | 1 | ref to `expr.grammar` | Exact typed grammar used to parse this expression. |
| `start` | 1 | integer | Inclusive absolute UTF-16 start in that turn. |
| `end` | 1 | integer | Exclusive absolute UTF-16 end in that turn. |
| `text` | 1 | string | Original source text at the declared interval. |
| `node` | 1+ | ref to `expr.node` | Original neutral node or complete node inventory as declared by the type. |
| `token` | 1+ | ref to `expr.token` | Original token or complete token inventory as declared by the type. |


### `ground.expression_prelude_clause`

Internal planner evidence that an original clause belongs to the bounded context before an admitted arithmetic question. The question boundary and context anchors must align to the current turn. A declarative, a closed topic fragment, or a closed nonfinite predicate attached to an already verified declarative can contribute context. An operator clause inside the expression still requires its own arithmetic proof.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `request` | 1 | ref to `ground.expression` | Grounded arithmetic request with the original question boundary. |
| `clause` | 1 | ref to `syntax.clause` | Original context clause. |
| `anchor` | 1 | ref to `turn.lexical_span` | Original predicate or discourse occurrence before the question. |
| `parent` | 0–1 | ref to `syntax.clause` | Verified declarative governor of a nonfinite context predicate. |
| `edge` | 0–1 | ref to `syntax.relation` | Original unmarked attachment for that predicate. |


## Source-backed action applications

### `sem.action_role_spec`

Declares a meaning-bearing role and the syntax and source codec that can bind it.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `role` | 1 | atom | Declared role identity or the role specification for the original argument. |
| `port` | 1 | `object`, `marked` | Source grammar port of the role. |
| `codec` | 1 | `field`, `quoted` | Source layout interpretation for the argument interval. |
| `marker` | 0+ | string | Licensed relation marker or its original lexical occurrence. |
| `governor` | 0+ | `action`, `object`, `wrapper` | Declared alternative owner of the marked relation. |
| `wrapper` | 0+ | string | Licensed nominal wrapper or its actual syntax occurrence. |
| `wrapper_marker` | 0–1 | string | Marker connecting the nominal wrapper to its payload. |
| `ambiguous` | 0–1 | boolean | Whether an original ambiguous marked attachment can qualify under this complete frame, subject to native source verification. |

### `sem.action_port_map`

Maps semantic roles into operation inputs. For arithmetic, first and second are left and right. For counting, first is the text source and second is the needle.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `first` | 1 | ref to `sem.action_role_spec` | Role mapped to the first tool input, or its verified source value. |
| `second` | 0–1 | ref to `sem.action_role_spec` | Role mapped to the second tool input, or its verified source value. |
| `family` | 1 | `arithmetic`, `text` | Installed operation family selected by the mapping. |
| `operation` | 1 | `add`, `subtract`, `multiply`, `divide`, `count`, `repeat`, `reverse` | Installed operation selected by the mapping. |

### `sem.action_frame`

Declares a binary action frame. Adding an affirmative verb and independently supported role and capability policies uses the same compiler.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `object` | 1 | ref to `sem.action_role_spec` | Direct-port specification, original role, or its verified source value. |
| `marked` | 0–1 | ref to `sem.action_role_spec` | Marked-port specification, original role, or its verified source value. |
| `mapping` | 1 | ref to `sem.action_port_map` | Declared tool port mapping for the action. |
| `layout_policy` | 1 | ref to `tool.action_layout_policy` | Source geometry policy selected by the frame. |
| `verb` | 1+ | string | Folded command form licensed by the frame. |

### `ground.application_role`

One original syntax port and its exact lexical occurrence. A wrapper contributes its original edge and header anchors.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `clause` | 1 | ref to `syntax.clause` | Original governing action clause. |
| `turn` | 1 | ref to `turn.input` | Current unmodified input turn. |
| `frame` | 1 | ref to `sem.action_frame` | Declared action frame matched by the governing clause. |
| `spec` | 1 | ref to `sem.action_role_spec` | Policy used to resolve this operand role. |
| `owner` | 1 | ref to `syntax.nominal` | Original syntax owner of this argument interval. |
| `anchor` | 1 | ref to `turn.lexical_span` | Original lexical occurrence within the source operand. |
| `wrapper` | 0–1 | ref to `syntax.nominal` | Licensed nominal wrapper or its actual syntax occurrence. |
| `wrapper_head` | 0–1 | ref to `turn.lexical_span` | Original lexical occurrence of the nominal wrapper head. |
| `edge` | 0–1 | ref to `syntax.relation` | Original clause or wrapper relation used to bind this role. |
| `marker` | 0–1 | ref to `turn.lexical_span` | Licensed relation marker or its original lexical occurrence. |

### `ground.application_shape`

Closed affirmative syntax shape keyed to both roles. Native byte coverage is checked separately.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `clause` | 1 | ref to `syntax.clause` | Original governing action clause. |
| `turn` | 1 | ref to `turn.input` | Current unmodified input turn. |
| `frame` | 1 | ref to `sem.action_frame` | Declared action frame matched by the governing clause. |
| `verb` | 1 | ref to `turn.lexical_span` | Folded command form licensed by the frame. |
| `object` | 1 | ref to `ground.application_role` | Direct-port specification, original role, or its verified source value. |
| `marked` | 0–1 | ref to `ground.application_role` | Marked-port specification, original role, or its verified source value. |
| `region_query` | 0–1 | ref to `tool.request_region` | Optional verified read of the content prefix before a separate presenter. |

### `ground.application_layout`

Internal exact join from the reconstructed syntax to the prior native layout and argument outputs.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `shape` | 1 | ref to `ground.application_shape` | Reconstructed current action syntax shape. |
| `query` | 1 | ref to `tool.verify_action_layout` | Original source-layout activation. |
| `layout` | 1 | ref to `tool.action_layout_result` | Original native source-layout result. |
| `object` | 1 | ref to `tool.action_source_value` | Direct-port specification, original role, or its verified source value. |
| `marked` | 0–1 | ref to `tool.action_source_value` | Marked-port specification, original role, or its verified source value. |

### `ground.application_operand`

A validated numeric argument tied to one original source role and one neutral parse root. The initial policy admits one decimal or declared number-word literal, with one supported unary sign.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `layout` | 1 | ref to `ground.application_layout` | Original native source-layout result. |
| `value` | 1 | ref to `tool.action_source_value` | Source argument result or proved value inventory. |
| `request` | 1 | ref to `ground.expression` | Grounded neutral parser request for this operand. |
| `root` | 1 | ref to `expr.node` | Root of the independently parsed operand tree. |
| `result` | 1 | ref to `expr.parse_result` | Neutral parse result authorized for compilation. |
| `literal` | 1 | string | Normalized literal carried by the validated operand tree. |

### `ground.application_authority`

Complete action frame and ordered argument proof after planner replay. By itself, it grants no authority to compile an unverified numeric operand.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Current unmodified input turn. |
| `clause` | 1 | ref to `syntax.clause` | Original governing action clause. |
| `frame` | 1 | ref to `sem.action_frame` | Declared action frame matched by the governing clause. |
| `mapping` | 1 | ref to `sem.action_port_map` | Declared tool port mapping for the action. |
| `query` | 1 | ref to `tool.verify_action_layout` | Original source-layout activation. |
| `layout` | 1 | ref to `tool.action_layout_result` | Original native source-layout result. |
| `first` | 1 | ref to `tool.action_source_value` | Role mapped to the first tool input, or its verified source value. |
| `second` | 0–1 | ref to `tool.action_source_value` | Role mapped to the second tool input, or its verified source value. |
| `region_query` | 0–1 | ref to `tool.request_region` | Optional verified read of the content prefix before a separate presenter. |
| `literal_proof` | 0–1 | ref to `ground.literal_closed` | Complete literal-ownership evidence for a quoted action. |

### `ground.application_governor`

Internal licensed governor alternative for a marked role. Its original ownership is still checked against the relation.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `frame` | 1 | ref to `sem.action_frame` | Declared action frame matched by the governing clause. |
| `spec` | 1 | ref to `sem.action_role_spec` | Policy used to resolve this operand role. |
| `clause` | 1 | ref to `syntax.clause` | Original governing action clause. |
| `nominal` | 1 | ref to `syntax.clause` or `syntax.nominal` | Original clause or nominal governor licensed for the marked role. |

### `ground.expression_compile_permission`

Internal permission to allocate arithmetic nodes after the original expression or both operands of a complete application are authorized.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `result` | 1 | ref to `expr.parse_result` | Neutral parse result authorized for compilation. |

### `ground.application_verified`

Validation-stage seal produced when two separately scoped native activations agree. Inherits the application authority fields and additionally records the original input inventories.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Current unmodified input turn. |
| `clause` | 1 | ref to `syntax.clause` | Original governing action clause. |
| `frame` | 1 | ref to `sem.action_frame` | Declared action frame matched by the governing clause. |
| `mapping` | 1 | ref to `sem.action_port_map` | Declared tool port mapping for the action. |
| `query` | 1 | ref to `tool.verify_action_layout` | Original source-layout activation. |
| `layout` | 1 | ref to `tool.action_layout_result` | Original native source-layout result. |
| `first` | 1 | ref to `tool.action_source_value` | Role mapped to the first tool input, or its verified source value. |
| `second` | 0–1 | ref to `tool.action_source_value` | Role mapped to the second tool input, or its verified source value. |
| `region_query` | 0–1 | ref to `tool.request_region` | Optional verified read of the content prefix before a separate presenter. |
| `input_text` | 1 | string | Complete unchanged turn text. Planning rechecks exact equality so additional instructions outside the operand slices invalidate the seal. |
| `family` | 1 | `arithmetic`, `text` | Installed operation family in the sealed port mapping. |
| `operation` | 1 | `add`, `subtract`, `multiply`, `divide`, `count`, `repeat`, `reverse` | Exact installed operation in the sealed mapping. |
| `object` | 1 | ref to `tool.action_source_value` | Direct-port specification, original role, or its verified source value. |
| `marked` | 0–1 | ref to `tool.action_source_value` | Marked-port specification, original role, or its verified source value. |
| `argument` | 1+ | ref to `tool.action_argument_source` | Supplied argument descriptor or ordered descriptor inventory. |
| `header` | 1+ | ref to `turn.lexical_span` | Original verb and relation-marker occurrences, including any nominal wrapper head. |
| `input` | 1+ | ref | Exact referenced operand inventory used by the source-layout verification. |
| `inspect` | 0+ | ref to `turn.lexical_span` | Original additional lexical occurrences offered to the geometry checker. The inventory excludes argument anchors and headers. |
| `recheck` | 1 | ref to `tool.action_layout_result` | Independent analysis-stage verification of the same source and argument inventory. |
| `literal_proof` | 0–1 | ref to `ground.literal_closed` | Planner literal closure inherited from the authority schema. The native verification seal leaves this unset. |


### `ground.application_value_proof`

Validation-stage seal for an individual argument. Inherits the complete native source value tuple.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `query` | 1 | ref to `tool.verify_action_layout` | Original source-layout activation. |
| `layout` | 1 | ref to `tool.action_layout_result` | Original native source-layout result. |
| `turn` | 1 | ref to `turn.input` | Current unmodified input turn. |
| `policy` | 1 | ref to `tool.action_layout_policy` | Declared source geometry policy used by the native tool. |
| `action` | 1 | ref to `syntax.clause` | Original governing action clause. |
| `region_query` | 0–1 | ref to `tool.request_region` | Optional verified read of the content prefix before a separate presenter. |
| `argument` | 1 | ref to `tool.action_argument_source` | Supplied argument descriptor or ordered descriptor inventory. |
| `role` | 1 | ref to `sem.action_role_spec` | Declared role identity or the role specification for the original argument. |
| `owner` | 1 | ref to `syntax.nominal` or `syntax.coordination` | Original syntax owner of this argument interval. |
| `anchor` | 1+ | ref to `turn.lexical_span` | Original lexical occurrence within the source operand. |
| `codec` | 1 | `quoted`, `field` | Source layout interpretation for the argument interval. |
| `start` | 1 | integer | Inclusive UTF-16 start of the unchanged payload. |
| `end` | 1 | integer | Exclusive UTF-16 end of the unchanged payload. |
| `text` | 1 | string | Unchanged original source payload. |
| `container_start` | 1 | integer | Inclusive UTF-16 start of the complete operand container. |
| `container_end` | 1 | integer | Exclusive UTF-16 end of the complete operand container. |
| `origin` | 1 | ref to `tool.action_source_value` | Original input wire whose exact tuple is preserved or replayed. |
| `support` | 0+ | ref to `turn.lexical_span` | Original inspected lexical field occurrences contained inside this verified quoted payload. |

### `ground.application_value_replayed`

Internal planner proof that a current raw argument exactly matches its validation-stage seal.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `origin` | 1 | ref to `tool.action_source_value` | Original input wire whose exact tuple is preserved or replayed. |
| `layout` | 1 | ref to `tool.action_layout_result` | Original native source-layout result. |

### `ground.application_scope`

Internal original-turn scope. A separate recognized presentation clause contributes its own exact syntax and region query.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Current unmodified input turn. |
| `clause` | 1 | ref to `syntax.clause` | Original governing action clause. |
| `region_query` | 0–1 | ref to `tool.request_region` | Optional verified read of the content prefix before a separate presenter. |
| `presenter` | 0–1 | ref to `syntax.clause` | Separate clause carrying the answer-format request. |
| `format` | 0–1 | ref to `syntax.nominal` | Original nominal expressing the requested format. |
| `relation` | 0+ | ref to `syntax.relation` | Original edges accounted for by the presentation request. |

### `ground.answer_arithmetic_goal`

Internal link from the selected arithmetic goal to the content clause supplying a verified presentation obligation.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `goal` | 1 | ref to `plan.arithmetic_goal` | Selected arithmetic goal that can supply a result. |
| `clause` | 1 | ref to `syntax.clause` | Original governing action clause. |

### `tool.action_layout_policy`

Paired punctuation and allowed inter-part and terminal marks for generic source geometry.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `open` | 0+ | string | Allowed opening delimiter in paired declaration order. |
| `close` | 0+ | string | Closing delimiter paired with the corresponding opening delimiter. |
| `gap` | 0+ | string | Literal punctuation allowed in a gap between anchored source parts. |
| `terminal` | 0+ | string | Literal punctuation allowed after the final anchored source part. |

### `tool.action_argument_source`

Original argument descriptor for a declared role. It identifies syntax and lexical anchors without interpreting the value.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `role` | 1 | ref to `sem.action_role_spec` | Declared role identity or the role specification for the original argument. |
| `owner` | 1 | ref to `syntax.nominal` or `syntax.coordination` | Original syntax owner of this argument interval. |
| `anchor` | 1+ | ref to `turn.lexical_span` | Original lexical occurrence within the source operand. |
| `codec` | 1 | `quoted`, `field` | Source layout interpretation for the argument interval. |

### `tool.verify_action_layout`

Activation that checks full raw source coverage and binds each supplied argument interval. It supports a bounded prefix for a separately witnessed presentation clause.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Current unmodified input turn. |
| `policy` | 1 | ref to `tool.action_layout_policy` | Declared source geometry policy used by the native tool. |
| `action` | 1 | ref to `syntax.clause` | Original governing action clause. |
| `header` | 1+ | ref to `turn.lexical_span` | Original verb and relation-marker occurrences, including any nominal wrapper head. |
| `argument` | 1+ | ref to `tool.action_argument_source` | Supplied argument descriptor or ordered descriptor inventory. |
| `region_query` | 0–1 | ref to `tool.request_region` | Optional verified read of the content prefix before a separate presenter. |
| `input` | 1+ | ref to `turn.input` or `tool.action_layout_policy` or `tool.action_argument_source` or `sem.action_role_spec` or `turn.lexical_span` or `syntax.clause` or `syntax.nominal` or `syntax.relation` or `syntax.coordination` or `tool.request_region` or `tool.request_region_policy` | Exact referenced operand inventory used by the source-layout verification. |
| `inspect` | 0+ | ref to `turn.lexical_span` | Original additional lexical occurrences offered to the geometry checker. The inventory excludes argument anchors and headers. |

### `tool.action_layout_result`

Native geometry result. Successful values follow descriptor order.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `query` | 1 | ref to `tool.verify_action_layout` | Original source-layout activation. |
| `turn` | 1 | ref to `turn.input` | Current unmodified input turn. |
| `policy` | 1 | ref to `tool.action_layout_policy` | Declared source geometry policy used by the native tool. |
| `action` | 1 | ref to `syntax.clause` | Original governing action clause. |
| `region_query` | 0–1 | ref to `tool.request_region` | Optional verified read of the content prefix before a separate presenter. |
| `status` | 1 | `verified`, `invalid`, `limit` | Native layout outcome. |
| `value` | 0+ | ref to `tool.action_source_value` | Source argument result or proved value inventory. |
| `input_text` | 1 | string | Complete original turn seen during this native verification. |
| `anchor` | 0+ | ref to `tool.action_source_anchor` | Exact original occurrence snapshots for a verified source layout. |


### `tool.action_source_value`

Exact source bytes of one operand. The container includes any surrounding quote marks, while the payload retains its original interior bytes.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `query` | 1 | ref to `tool.verify_action_layout` | Original source-layout activation. |
| `layout` | 1 | ref to `tool.action_layout_result` | Original native source-layout result. |
| `turn` | 1 | ref to `turn.input` | Current unmodified input turn. |
| `policy` | 1 | ref to `tool.action_layout_policy` | Declared source geometry policy used by the native tool. |
| `action` | 1 | ref to `syntax.clause` | Original governing action clause. |
| `region_query` | 0–1 | ref to `tool.request_region` | Optional verified read of the content prefix before a separate presenter. |
| `argument` | 1 | ref to `tool.action_argument_source` | Supplied argument descriptor or ordered descriptor inventory. |
| `role` | 1 | ref to `sem.action_role_spec` | Declared role identity or the role specification for the original argument. |
| `owner` | 1 | ref to `syntax.nominal` or `syntax.coordination` | Original syntax owner of this argument interval. |
| `anchor` | 1+ | ref to `turn.lexical_span` | Original lexical occurrence within the source operand. |
| `codec` | 1 | `quoted`, `field` | Source layout interpretation for the argument interval. |
| `start` | 1 | integer | Inclusive UTF-16 start of the unchanged payload. |
| `end` | 1 | integer | Exclusive UTF-16 end of the unchanged payload. |
| `text` | 1 | string | Unchanged original source payload. |
| `container_start` | 1 | integer | Inclusive UTF-16 start of the complete operand container. |
| `container_end` | 1 | integer | Exclusive UTF-16 end of the complete operand container. |
| `support` | 0+ | ref to `turn.lexical_span` | Original inspected lexical field occurrences contained inside this verified quoted payload. |

### `ground.application_anchor_use`

Internal occurrence membership in an action layout query.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `query` | 1 | ref to `tool.verify_action_layout` | Original source-layout activation. |
| `layout` | 1 | ref to `tool.action_layout_result` | Original native source-layout result. |
| `origin` | 1 | ref to `turn.lexical_span` | Original input wire whose exact tuple is preserved or replayed. |

### `ground.application_anchor_binding`

Internal geometry and exact syntax-field evidence for one layout header or role occurrence. Inherits all original lexical span coordinates.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | reference | Original user turn. |
| `source` | 1 | reference | Upstream clause, nominal, relation or coordination owning the field. |
| `field` | 1 | atom | Lexical slot in that syntax wire. |
| `occurrence` | 1 | integer | One-based occurrence of this field on this wire. |
| `first` | 1 | integer | Zero-based index of the first word in the upstream tokenizer. |
| `last` | 1 | integer | Inclusive index of the last word. |
| `start` | 1 | integer | Starting UTF-16 offset in the turn. |
| `end` | 1 | integer | Exclusive UTF-16 offset. |
| `text` | 1 | string | Original text between the offsets. |
| `last_start` | 0–1 | integer ≥ 0 | UTF-16 start of the final aligned token. Existing span-only fixtures may omit it. |
| `penultimate_end` | 0–1 | integer ≥ 1 | UTF-16 end of the penultimate token in a span containing multiple tokens. |
| `query` | 1 | ref to `tool.verify_action_layout` | Original source-layout activation. |
| `layout` | 1 | ref to `tool.action_layout_result` | Original native source-layout result. |
| `origin` | 1 | ref to `turn.lexical_span` | Original input wire whose exact tuple is preserved or replayed. |
| `owner_value` | 1+ | string | Exact ordered values of the original syntax field supplying the occurrence. |

### `ground.application_anchor_proof`

Validation-stage seal for one original layout occurrence. Inherits the full anchor binding.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | reference | Original user turn. |
| `source` | 1 | reference | Upstream clause, nominal, relation or coordination owning the field. |
| `field` | 1 | atom | Lexical slot in that syntax wire. |
| `occurrence` | 1 | integer | One-based occurrence of this field on this wire. |
| `first` | 1 | integer | Zero-based index of the first word in the upstream tokenizer. |
| `last` | 1 | integer | Inclusive index of the last word. |
| `start` | 1 | integer | Starting UTF-16 offset in the turn. |
| `end` | 1 | integer | Exclusive UTF-16 offset. |
| `text` | 1 | string | Original text between the offsets. |
| `last_start` | 0–1 | integer ≥ 0 | UTF-16 start of the final aligned token. Existing span-only fixtures may omit it. |
| `penultimate_end` | 0–1 | integer ≥ 1 | UTF-16 end of the penultimate token in a span containing multiple tokens. |
| `query` | 1 | ref to `tool.verify_action_layout` | Original source-layout activation. |
| `layout` | 1 | ref to `tool.action_layout_result` | Original native source-layout result. |
| `origin` | 1 | ref to `turn.lexical_span` | Original input wire whose exact tuple is preserved or replayed. |
| `owner_value` | 1+ | string | Exact ordered values of the original syntax field supplying the occurrence. |


### `ground.application_anchor_replayed`

Internal equality proof for an occurrence and its sealed lexical field. Inherits the occurrence membership tuple.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `query` | 1 | ref to `tool.verify_action_layout` | Original source-layout activation. |
| `layout` | 1 | ref to `tool.action_layout_result` | Original native source-layout result. |
| `origin` | 1 | ref to `turn.lexical_span` | Original input wire whose exact tuple is preserved or replayed. |


### `ground.application_anchors_replayed`

Internal exact inventory closure over all original header and argument occurrences.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `query` | 1 | ref to `tool.verify_action_layout` | Original source-layout activation. |
| `layout` | 1 | ref to `tool.action_layout_result` | Original native source-layout result. |

## Quoted literal ownership

### `ground.application_nominal`

Internal candidate lexical owner licensed for a field or quoted operand.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `owner` | 1 | ref to `syntax.nominal` | Original owner whose syntax is being bound or inspected. |
| `codec` | 1 | `quoted`, `field` | Native source codec for this original operand. |

### `ground.application_quoted_candidate`

Provisional one- or two-port action with strictly affirmative outer action syntax. Other lexical fields and structure await geometry and the literal ledger.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Original unmodified turn owning the layout. |
| `clause` | 1 | ref to `syntax.clause` | Original main action clause. |
| `frame` | 1 | ref to `sem.action_frame` | Declared action frame used by this candidate. |
| `object` | 1 | ref to `ground.application_role` | Original object-port role witness. |
| `marked` | 0–1 | ref to `ground.application_role` | Original marked-port role witness when the frame has two arguments. |

### `ground.application_layout_ports`

Internal exact activation operands and marked role witnesses for a candidate layout.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `shape` | 1 | ref to `ground.application_shape` | Exact provisional action shape for the layout. |
| `first` | 1 | ref to `tool.action_argument_source` | Original object argument descriptor. |
| `second` | 0–1 | ref to `tool.action_argument_source` | Original marked argument descriptor when present. |
| `anchor` | 0–1 | ref to `turn.lexical_span` | Original aligned marked operand span. |
| `owner` | 0–1 | ref to `syntax.nominal` | Original owner whose syntax is being bound or inspected. |
| `marker` | 0–1 | ref to `turn.lexical_span` | Original aligned marked relation occurrence. |
| `edge` | 0–1 | ref to `syntax.relation` | Original syntax relation being bound or accounted for. |
| `spec` | 0–1 | ref to `sem.action_role_spec` | Declared marked argument role policy. |

### `ground.application_inspect`

Internal extra same-turn lexical occurrence and owner inventory for a provisional quoted layout.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `shape` | 1 | ref to `ground.application_shape` | Exact provisional action shape for the layout. |
| `span` | 0+ | ref to `turn.lexical_span` | Exact original occurrence references, in the verified inventory where repeated. |
| `owner` | 0+ | ref to `syntax.clause` or `syntax.nominal` or `syntax.relation` or `syntax.coordination` | Original owner whose syntax is being bound or inspected. |

### `sem.literal_field_policy`

Declares which original syntax slots carry lexical values requiring coverage.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `syntax` | 1 | `clause`, `nominal`, `relation`, `coordination` | Original syntax wire type to which the field policy applies. |
| `key` | 1 | atom | Name of the original lexical attribute. |

### `ground.literal_site`

Internal ledger scope for one physically verified quoted layout. Scope authority still requires replay and complete accounting.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Original unmodified turn owning the layout. |
| `query` | 1 | ref to `tool.verify_action_layout` | Original native layout activation. |
| `layout` | 1 | ref to `tool.action_layout_result` | Original native layout result for this ledger. |

### `ground.literal_field`

One nonempty original lexical field and its exact required occurrence count.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Original unmodified turn owning the layout. |
| `query` | 1 | ref to `tool.verify_action_layout` | Original native layout activation. |
| `layout` | 1 | ref to `tool.action_layout_result` | Original native layout result for this ledger. |
| `owner` | 1 | ref to `syntax.clause` or `syntax.nominal` or `syntax.relation` or `syntax.coordination` | Original owner whose syntax is being bound or inspected. |
| `field` | 1 | atom | Original lexical field name or its typed obligation. |
| `size` | 1 | integer | Required number of source occurrences of the original field. |

### `ground.literal_field_cover`

Internal original occurrence inventory within one value for a lexical field.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `field` | 1 | ref to `ground.literal_field` | Original lexical field name or its typed obligation. |
| `layout` | 1 | ref to `tool.action_layout_result` | Original native layout result for this ledger. |
| `value` | 1 | ref to `tool.action_source_value` | Exactly one verified quoted value, containing all assigned evidence. |
| `span` | 1+ | ref to `turn.lexical_span` | Exact original occurrence references, in the verified inventory where repeated. |

### `ground.literal_node`

Internal syntax node fully assigned to one quoted value. Any original child must close in that same value.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `layout` | 1 | ref to `tool.action_layout_result` | Original native layout result for this ledger. |
| `value` | 1 | ref to `tool.action_source_value` | Exactly one verified quoted value, containing all assigned evidence. |
| `node` | 1 | ref to `syntax.nominal` or `syntax.clause` or `syntax.coordination` or `syntax.relation` | Original syntax node being assigned to that value. |

### `ground.literal_edge`

Internal original relation fully assigned to one quoted value, with both endpoints and all required lexical fields aligned.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `layout` | 1 | ref to `tool.action_layout_result` | Original native layout result for this ledger. |
| `value` | 1 | ref to `tool.action_source_value` | Exactly one verified quoted value, containing all assigned evidence. |
| `edge` | 1 | ref to `syntax.relation` | Original syntax relation being bound or accounted for. |

### `sem.literal_residual`

Planner diagnostic for original syntax or a field that has neither an action role nor a complete assignment to a quoted input. An unresolved record prevents authority for this layout.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Original unmodified turn owning the layout. |
| `query` | 1 | ref to `tool.verify_action_layout` | Original native layout activation. |
| `layout` | 1 | ref to `tool.action_layout_result` | Original native layout result for this ledger. |
| `owner` | 1 | ref to `syntax.clause` or `syntax.nominal` or `syntax.relation` or `syntax.coordination` | Original owner whose syntax is being bound or inspected. |
| `field` | 0–1 | ref to `ground.literal_field` | Original lexical field name or its typed obligation. |
| `reason` | 1 | `unowned_field`, `unowned_node`, `unowned_edge`, `scope_limit` | Class of original material left unresolved. |

### `ground.literal_closed`

Internal closed ledger for one layout whose original action, presentation and quoted syntax are all accounted for.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Original unmodified turn owning the layout. |
| `query` | 1 | ref to `tool.verify_action_layout` | Original native layout activation. |
| `layout` | 1 | ref to `tool.action_layout_result` | Original native layout result for this ledger. |
| `field` | 0+ | ref to `ground.literal_complete_field` | Checked original fields fully owned by a quoted value. |
| `node` | 0+ | ref to `ground.literal_node` | Checked original syntax nodes fully owned by a quoted value. |
| `edge` | 0+ | ref to `ground.literal_edge` | Checked original edges fully owned by a quoted value. |

### `ground.literal_complete_field`

Internal proof that one quoted value accounts for every required original occurrence of a field.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `field` | 1 | ref to `ground.literal_field` | Original lexical field name or its typed obligation. |
| `layout` | 1 | ref to `tool.action_layout_result` | Original native layout result for this ledger. |
| `value` | 1 | ref to `tool.action_source_value` | Exactly one verified quoted value, containing all assigned evidence. |
| `cover` | 1 | ref to `ground.literal_field_cover` | Exact original occurrence inventory used to close this field. |

### `ground.literal_owned_span`

Internal join between a physical quoted-value occurrence witness and its original field and owner.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `layout` | 1 | ref to `tool.action_layout_result` | Original native layout result for this ledger. |
| `value` | 1 | ref to `tool.action_source_value` | Exactly one verified quoted value, containing all assigned evidence. |
| `owner` | 1 | ref to `syntax.clause` or `syntax.nominal` or `syntax.relation` or `syntax.coordination` | Original owner whose syntax is being bound or inspected. |
| `field` | 1 | atom | Original lexical field name or its typed obligation. |
| `span` | 1 | ref to `turn.lexical_span` | Exact original occurrence references, in the verified inventory where repeated. |

### `ground.application_scope_ready`

Internal source-scope clearance from strict field syntax or a closed quoted-literal ledger.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Original unmodified turn owning the layout. |
| `query` | 1 | ref to `tool.verify_action_layout` | Original native layout activation. |
| `layout` | 1 | ref to `tool.action_layout_result` | Original native layout result for this ledger. |
| `literal_proof` | 0–1 | ref to `ground.literal_closed` | Original closure when the resolved scope contains quoted operands. |

### `ground.application_authority_candidate`

Complete replayed application candidate, subject to unique final authority for the current turn. Inherits the full application authority tuple.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Current unmodified input turn. |
| `clause` | 1 | ref to `syntax.clause` | Original governing action clause. |
| `frame` | 1 | ref to `sem.action_frame` | Declared action frame matched by the governing clause. |
| `mapping` | 1 | ref to `sem.action_port_map` | Declared tool port mapping for the action. |
| `query` | 1 | ref to `tool.verify_action_layout` | Original source-layout activation. |
| `layout` | 1 | ref to `tool.action_layout_result` | Original native source-layout result. |
| `first` | 1 | ref to `tool.action_source_value` | Role mapped to the first tool input, or its verified source value. |
| `second` | 0–1 | ref to `tool.action_source_value` | Role mapped to the second tool input, or its verified source value. |
| `region_query` | 0–1 | ref to `tool.request_region` | Optional verified read of the content prefix before a separate presenter. |
| `literal_proof` | 0–1 | ref to `ground.literal_closed` | Complete literal-ownership evidence for a quoted action. |

### `ground.literal_pending`

Internal structural fold state. The remaining original children must each be owned by the same quoted value before the node closes.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `layout` | 1 | ref to `tool.action_layout_result` | Original native layout result for this ledger. |
| `value` | 1 | ref to `tool.action_source_value` | Exactly one verified quoted value, containing all assigned evidence. |
| `node` | 1 | ref to `syntax.nominal` or `syntax.clause` or `syntax.coordination` or `syntax.relation` | Original syntax node being assigned to that value. |
| `child` | 0+ | ref to `syntax.nominal` or `syntax.clause` or `syntax.coordination` or `syntax.relation` | Remaining original children to prove in the same quoted value. |


### `tool.action_source_anchor`

Native snapshot of the original source occurrence and its complete field inventory. It inherits the lexical span fields.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | reference | Original user turn. |
| `source` | 1 | reference | Upstream clause, nominal, relation or coordination owning the field. |
| `field` | 1 | atom | Lexical slot in that syntax wire. |
| `occurrence` | 1 | integer | One-based occurrence of this field on this wire. |
| `first` | 1 | integer | Zero-based index of the first word in the upstream tokenizer. |
| `last` | 1 | integer | Inclusive index of the last word. |
| `start` | 1 | integer | Starting UTF-16 offset in the turn. |
| `end` | 1 | integer | Exclusive UTF-16 offset. |
| `text` | 1 | string | Original text between the offsets. |
| `last_start` | 0–1 | integer ≥ 0 | UTF-16 start of the final aligned token. Existing span-only fixtures may omit it. |
| `penultimate_end` | 0–1 | integer ≥ 1 | UTF-16 end of the penultimate token in a span containing multiple tokens. |
| `query` | 1 | ref to `tool.verify_action_layout` | Layout activation that checked the occurrence. |
| `layout` | 1 | ref to `tool.action_layout_result` | Native result carrying this snapshot. |
| `origin` | 1 | ref to `turn.lexical_span` | Exact original span independently inspected by the native verifier. |
| `owner_value` | 1+ | string | Entire ordered value list of the original syntax field. |


### `sem.literal_budget`

Limits the amount of quoted-scope evidence that enters the planner ledger. The defaults admit up to 64 anchors, 256 original syntax wires and 512 original structural references. The verifier can also report its own physical limits.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `anchor_bound` | 1 | integer | Exclusive bound on the number of checked layout anchors. |
| `node_bound` | 1 | integer | Exclusive bound on the complete original syntax inventory. |
| `child_bound` | 1 | integer | Exclusive bound on original structural reference occurrences. |

### `ground.literal_inventory`

Internal inventory of original syntax wires for a verified layout. Owners with no lexical occurrence still count.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Full original turn supplying the syntax. |
| `query` | 1 | ref to `tool.verify_action_layout` | Original native layout activation. |
| `layout` | 1 | ref to `tool.action_layout_result` | Original native layout result for this ledger. |
| `node` | 1+ | ref to original syntax wires | Entire original syntax inventory. |
| `structure` | 0+ | ref to `syntax.clause` or `syntax.relation` or `syntax.coordination` | Original syntax wires carrying grammar references. |

### `ground.literal_fuel`

Internal preflight fold over the original structural reference inventory. Repeated references count once per original occurrence.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `layout` | 1 | ref to `tool.action_layout_result` | Layout whose original structure is being counted. |
| `pending` | 0+ | ref to `syntax.clause` or `syntax.relation` or `syntax.coordination` | Original syntax owners whose references have yet to be counted. |
| `child` | 0+ | ref to original syntax wires | Structural reference occurrences counted so far. |

## Source regions and literal forms

Source analysis precedes semantic interpretation. The scanner establishes physical quote identity independently of reader syntax. A source form consumes the entire ordered tape under declarative slot and port rules. Its text goal carries both a semantic application and the independent source seal. The syntax-backed path retains the original governing clause. When both paths agree on the selected physical role intervals, the plan records both proofs.

The installed source forms admit affirmative repetition, reversal, and counting with quoted arguments. An outside command or undeclared option keeps the source form open. Separate formatter instructions still require their existing independently grounded scope.

### `source.delimiter_policy`

Declares paired delimiters, ignored delimiters inside words and scanner resource settings. It contains no action vocabulary.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `open` | 1+ | string | Literal opening delimiters in declaration order. |
| `close` | 1+ | string | Literal closing delimiters paired by declaration position. |
| `reject` | 0+ | string | Recognized but unsupported delimiter characters. |
| `in_word` | 0+ | string | Characters whose in-word occurrence belongs to the word. |
| `escape` | 0–1 | string | Optional character that shields a declared delimiter or itself inside a literal. |
| `max_depth` | 1 | integer | Maximum nesting depth under the policy. |
| `whitespace` | 1 | `ecmascript` | Declared whitespace classification used for physical gaps. |

### `tool.scan_source`

Native physical source inspection activation. Its inventory names the exact raw turn, policy, optional supplied-passage record, original syntax and lexical occurrences.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Original unmodified turn. |
| `policy` | 1 | ref to `source.delimiter_policy` | Declared physical delimiter policy. |
| `passage` | 0–1 | ref to `turn.passage` | Existing supplied-passage envelope, whose content is excluded from this method. |
| `input` | 1+ | ref to `turn.input` or `source.delimiter_policy` or `turn.passage` or `turn.lexical_span` or `syntax.clause` or `syntax.nominal` or `syntax.relation` or `syntax.coordination` | Exact original input-wire inventory. |

### `source.scan_result`

Native physical inspection result for an unchanged raw turn. A successful quoted scan has an ordered outer tape and exact literal regions.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `query` | 1 | ref to `tool.scan_source` | Original source-scan activation. |
| `turn` | 1 | ref to `turn.input` | Original unmodified turn. |
| `policy` | 1 | ref to `source.delimiter_policy` | Declared physical delimiter policy. |
| `input_text` | 1 | string | Complete original raw input text. |
| `status` | 1 | `plain`, `verified`, `invalid`, `limit`, `excluded` | Physical scan status. |
| `reason` | 0–1 | `inventory`, `policy`, `mismatched_delimiter`, `unsupported_delimiter`, `unclosed_delimiter`, `text`, `regions`, `outside_atoms`, `input_inventory`, `nesting`, `supplied_passage` | Specific reason for a limited, malformed or unresolved interpretation. |
| `region` | 0+ | ref to `source.literal_region` | Original literal-container region or ordered region inventory. |
| `item` | 0+ | ref to `source.item` | Original matched item or ordered original tape inventory. |
| `occurrence` | 0+ | ref to `source.occurrence` | Exact original lexical occurrence index or source-snapshot inventory. |
| `trailing_gap` | 0–1 | string | Exact whitespace after the final tape item. |

### `source.literal_region`

Verified opaque quoted body and its enclosing delimiter interval. Its physical identity comes from the original turn and complete container bounds.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `query` | 1 | ref to `tool.scan_source` | Original source-scan activation. |
| `result` | 1 | ref to `source.scan_result` | Original native source-scan result. |
| `turn` | 1 | ref to `turn.input` | Original unmodified turn. |
| `policy` | 1 | ref to `source.delimiter_policy` | Declared physical delimiter policy. |
| `index` | 1 | integer | Zero-based source order. |
| `container_start` | 1 | integer | Inclusive UTF-16 start of the complete quote, including the opening delimiter. |
| `container_end` | 1 | integer | Exclusive UTF-16 end of the complete quote, including the closing delimiter. |
| `start` | 1 | integer | Inclusive UTF-16 start. |
| `end` | 1 | integer | Exclusive UTF-16 end. |
| `text` | 1 | string | Exact original lexical or literal payload text. |

### `source.item`

One ordered outside word or punctuation item, or one opaque top-level literal reference. Its gap is the exact whitespace before the item.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `query` | 1 | ref to `tool.scan_source` | Original source-scan activation. |
| `result` | 1 | ref to `source.scan_result` | Original native source-scan result. |
| `turn` | 1 | ref to `turn.input` | Original unmodified turn. |
| `index` | 1 | integer | Zero-based source order. |
| `kind` | 1 | `word`, `punct`, `literal` | Physical tape item category or declared grammar-slot kind. |
| `start` | 1 | integer | Inclusive UTF-16 start. |
| `end` | 1 | integer | Exclusive UTF-16 end. |
| `gap` | 1 | string | Exact raw whitespace preceding this tape item. |
| `text` | 0–1 | string | Exact original lexical or literal payload text. |
| `region` | 0–1 | ref to `source.literal_region` | Original literal-container region or ordered region inventory. |

### `source.occurrence`

Native snapshot of an original lexical occurrence. The scanner preserves original field ownership and classifies its physical relation to a quote.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Original unmodified turn. |
| `source` | 1 | ref to `syntax.nominal` or `syntax.clause` or `syntax.relation` or `syntax.coordination` | Original syntax owner of this field occurrence. |
| `field` | 1 | atom | Lexical slot of the original syntax wire. |
| `occurrence` | 1 | integer | Exact original lexical occurrence index or source-snapshot inventory. |
| `first` | 1 | integer | First aligned token position or first region in declared tool-port order. |
| `last` | 1 | integer | Last aligned token position. |
| `last_start` | 0–1 | integer | UTF-16 start of the final aligned token, when present. |
| `start` | 1 | integer | Inclusive UTF-16 start. |
| `end` | 1 | integer | Exclusive UTF-16 end. |
| `text` | 1 | string | Exact original lexical or literal payload text. |
| `penultimate_end` | 0–1 | integer | UTF-16 end of the preceding token, when present. |
| `query` | 1 | ref to `tool.scan_source` | Original source-scan activation. |
| `result` | 1 | ref to `source.scan_result` | Original native source-scan result. |
| `origin` | 1 | ref to `turn.lexical_span` | Exact original native or lexical occurrence reference. |
| `owner_value` | 0+ | string | Exact ordered original syntax field values, when verified. |
| `scope` | 1 | `outside`, `literal`, `crossing`, `unverified` | Physical relation between this occurrence and original quotes. |
| `region` | 0–1 | ref to `source.literal_region` | Original literal-container region or ordered region inventory. |

### `sem.source_slot`

Declares one grammatical slot in a source form. The operation word, literal roles, wrapper and relation positions can draw vocabulary from an action frame.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `kind` | 1 | `verb`, `word`, `object`, `marked`, `relation`, `wrapper`, `wrapper_relation` | Physical tape item category or declared grammar-slot kind. |
| `word` | 0+ | string | Declared vocabulary permitted at this slot. |
| `optional` | 0–1 | boolean | Whether this grammar slot can be skipped. |

### `sem.source_form`

An ordered grammar over the unquoted tape and opaque literal items, shared by one or more declared action frames.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `frame` | 1+ | ref to `sem.action_frame` | Declared action frame or frames eligible for the form. |
| `slot` | 1+ | ref to `sem.source_slot` | Exact grammar slot or ordered slot inventory. |

### `ground.source_cursor`

Internal monotone source-form state. It records the next tape position, remaining slots and original uses already matched.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Original unmodified turn. |
| `result` | 1 | ref to `source.scan_result` | Original native source-scan result. |
| `form` | 1 | ref to `sem.source_form` | Declared grammar form whose source proof is being reconstructed. |
| `frame` | 1 | ref to `sem.action_frame` | Declared action frame or frames eligible for the form. |
| `next` | 1 | integer | Next canonical tape position to consume. |
| `remaining` | 0+ | ref to `sem.source_slot` | Original grammar slots still to consume. |
| `use` | 0+ | ref to `ground.source_slot_use` | Original matched source-slot evidence in consumption order. |

### `ground.source_slot_use`

Internal evidence that one exact source item matched one declared slot. An opaque role slot additionally identifies its physical literal and role.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `cursor` | 1 | ref to `ground.source_cursor` | Specific source-form state that licensed this match. |
| `item` | 1 | ref to `source.item` | Original matched item or ordered original tape inventory. |
| `slot` | 1 | ref to `sem.source_slot` | Exact grammar slot or ordered slot inventory. |
| `next` | 1 | integer | Next canonical tape position to consume. |
| `region` | 0–1 | ref to `source.literal_region` | Original literal-container region or ordered region inventory. |
| `role` | 0–1 | ref to `sem.action_role_spec` | Declared action role for an opaque argument. |

### `sem.source_application`

Provisional complete source-form interpretation with the original physical role regions in tool input order. Its own grammar can license a plan without an original reader clause.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Original unmodified turn. |
| `result` | 1 | ref to `source.scan_result` | Original native source-scan result. |
| `form` | 1 | ref to `sem.source_form` | Declared grammar form whose source proof is being reconstructed. |
| `frame` | 1 | ref to `sem.action_frame` | Declared action frame or frames eligible for the form. |
| `mapping` | 1 | ref to `sem.action_port_map` | Declared operation and role-to-tool port map. |
| `operation` | 1 | `repeat`, `reverse`, `count` | Selected text operation. |
| `first` | 1 | ref to `source.literal_region` | First aligned token position or first region in declared tool-port order. |
| `second` | 0–1 | ref to `source.literal_region` | Second literal region in declared tool-port order, when present. |
| `obligation` | 0–1 | ref to `sem.source_answer_obligation` | Complete reply obligation carried by this authority. |

### `ground.source_application`

Internal reconstruction of a complete source-form interpretation. Inherits its full semantic tuple.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Original unmodified turn. |
| `result` | 1 | ref to `source.scan_result` | Original native source-scan result. |
| `form` | 1 | ref to `sem.source_form` | Declared grammar form whose source proof is being reconstructed. |
| `frame` | 1 | ref to `sem.action_frame` | Declared action frame or frames eligible for the form. |
| `mapping` | 1 | ref to `sem.action_port_map` | Declared operation and role-to-tool port map. |
| `operation` | 1 | `repeat`, `reverse`, `count` | Selected text operation. |
| `first` | 1 | ref to `source.literal_region` | First aligned token position or first region in declared tool-port order. |
| `second` | 0–1 | ref to `source.literal_region` | Second literal region in declared tool-port order, when present. |
| `obligation` | 0–1 | ref to `sem.source_answer_obligation` | Complete reply obligation carried by this authority. |

### `ground.source_tape_seal`

Read-only validation seal for the complete original turn, query and inventories after separately scoped scan results agree.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Original unmodified turn. |
| `result` | 1 | ref to `source.scan_result` | Original native source-scan result. |
| `recheck` | 1 | ref to `source.scan_result` | Independent analysis-stage scan of the same raw input. |
| `policy` | 1 | ref to `source.delimiter_policy` | Declared physical delimiter policy. |
| `input_text` | 1 | string | Complete original raw input text. |
| `item` | 1+ | ref to `source.item` | Original matched item or ordered original tape inventory. |
| `region` | 1+ | ref to `source.literal_region` | Original literal-container region or ordered region inventory. |
| `occurrence` | 0+ | ref to `source.occurrence` | Exact original lexical occurrence index or source-snapshot inventory. |
| `trailing_gap` | 1 | string | Exact whitespace after the final tape item. |
| `query` | 1 | ref to `tool.scan_source` | Original source-scan activation. |
| `input` | 1+ | ref | Exact original input-wire inventory. |

### `ground.source_item_seal`

Read-only validation seal of one exact tape item. Inherits the native item tuple.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `query` | 1 | ref to `tool.scan_source` | Original source-scan activation. |
| `result` | 1 | ref to `source.scan_result` | Original native source-scan result. |
| `turn` | 1 | ref to `turn.input` | Original unmodified turn. |
| `index` | 1 | integer | Zero-based source order. |
| `kind` | 1 | `word`, `punct`, `literal` | Physical tape item category or declared grammar-slot kind. |
| `start` | 1 | integer | Inclusive UTF-16 start. |
| `end` | 1 | integer | Exclusive UTF-16 end. |
| `gap` | 1 | string | Exact raw whitespace preceding this tape item. |
| `text` | 0–1 | string | Exact original lexical or literal payload text. |
| `region` | 0–1 | ref to `source.literal_region` | Original literal-container region or ordered region inventory. |
| `origin` | 1 | ref to `source.item` | Exact original native or lexical occurrence reference. |

### `ground.source_region_seal`

Read-only validation seal of one exact original literal region. Inherits its native coordinates and text.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `query` | 1 | ref to `tool.scan_source` | Original source-scan activation. |
| `result` | 1 | ref to `source.scan_result` | Original native source-scan result. |
| `turn` | 1 | ref to `turn.input` | Original unmodified turn. |
| `policy` | 1 | ref to `source.delimiter_policy` | Declared physical delimiter policy. |
| `index` | 1 | integer | Zero-based source order. |
| `container_start` | 1 | integer | Inclusive UTF-16 start of the complete quote, including the opening delimiter. |
| `container_end` | 1 | integer | Exclusive UTF-16 end of the complete quote, including the closing delimiter. |
| `start` | 1 | integer | Inclusive UTF-16 start. |
| `end` | 1 | integer | Exclusive UTF-16 end. |
| `text` | 1 | string | Exact original lexical or literal payload text. |
| `origin` | 1 | ref to `source.literal_region` | Exact original native or lexical occurrence reference. |

### `ground.source_occurrence_seal`

Read-only validation seal of a native lexical occurrence snapshot.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Original unmodified turn. |
| `source` | 1 | ref to `syntax.nominal` or `syntax.clause` or `syntax.relation` or `syntax.coordination` | Original syntax owner of this field occurrence. |
| `field` | 1 | atom | Lexical slot of the original syntax wire. |
| `occurrence` | 1 | integer | Exact original lexical occurrence index or source-snapshot inventory. |
| `first` | 1 | integer | First aligned token position or first region in declared tool-port order. |
| `last` | 1 | integer | Last aligned token position. |
| `last_start` | 0–1 | integer | UTF-16 start of the final aligned token, when present. |
| `start` | 1 | integer | Inclusive UTF-16 start. |
| `end` | 1 | integer | Exclusive UTF-16 end. |
| `text` | 1 | string | Exact original lexical or literal payload text. |
| `penultimate_end` | 0–1 | integer | UTF-16 end of the preceding token, when present. |
| `query` | 1 | ref to `tool.scan_source` | Original source-scan activation. |
| `result` | 1 | ref to `source.scan_result` | Original native source-scan result. |
| `origin` | 1 | ref to `turn.lexical_span` | Exact original native or lexical occurrence reference. |
| `owner_value` | 0+ | string | Exact ordered original syntax field values, when verified. |
| `scope` | 1 | `outside`, `literal`, `crossing`, `unverified` | Physical relation between this occurrence and original quotes. |
| `region` | 0–1 | ref to `source.literal_region` | Original literal-container region or ordered region inventory. |
| `prior` | 1 | ref to `source.occurrence` | Original occurrence snapshot compared to the independent recheck. |

### `ground.source_replayed`

Internal planner evidence that an original tape item, quote region or occurrence still equals its independent seal.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `result` | 1 | ref to `source.scan_result` | Original native source-scan result. |
| `origin` | 1 | ref to `source.item` or `source.literal_region` or `source.occurrence` | Exact original native or lexical occurrence reference. |

### `sem.source_form_residual`

Diagnostic for an open source form or a conflict between independently grounded operation or role assignments.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Original unmodified turn. |
| `result` | 1 | ref to `source.scan_result` | Original native source-scan result. |
| `form` | 1 | ref to `sem.source_form` | Declared grammar form whose source proof is being reconstructed. |
| `frame` | 1 | ref to `sem.action_frame` | Declared action frame or frames eligible for the form. |
| `item` | 0+ | ref to `source.item` | Original matched item or ordered original tape inventory. |
| `reason` | 1 | `trailing_input`, `missing_or_unlicensed_slot`, `competing_mappings` | Specific reason for a limited, malformed or unresolved interpretation. |

### `ground.source_word_policy`

Internal vocabulary projection from a declared grammar slot and action frame under a demanded source match.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `frame` | 1 | ref to `sem.action_frame` | Declared action frame or frames eligible for the form. |
| `slot` | 1 | ref to `sem.source_slot` | Exact grammar slot or ordered slot inventory. |
| `word` | 1+ | string | Declared vocabulary permitted at this slot. |

### `ground.source_scan_pair`

Internal validation relation between the native first scan and independent recheck of that turn.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Original unmodified turn. |
| `result` | 1 | ref to `source.scan_result` | Original native source-scan result. |
| `recheck` | 1 | ref to `source.scan_result` | Independent analysis-stage scan of the same raw input. |

### `ground.source_blocked_boundary`

Internal finding that a lexical occurrence cannot govern an action or reply boundary because of its physical scope.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Original unmodified turn. |
| `boundary` | 1 | ref to `turn.lexical_span` | Original reader occurrence proposed as a governing boundary. |

### `ground.source_usable`

Internal planner clearance for one source tape after current text, original inventory and all sealed records have been checked.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `result` | 1 | ref to `source.scan_result` | Original native source-scan result. |

### `ground.source_text_payload`

Internal candidate payload assembled from a fully verified source form and its exact mapped region order.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `mode` | 1 | `repeat`, `reverse`, `count`, `insert_after_word` | Selected text tool operation. |
| `text` | 1 | string | Exact original lexical or literal payload text. |
| `argument` | 0–1 | string | Exact mapped second-role payload, when present. |
| `turn` | 1 | ref to `turn.input` | Original unmodified turn. |
| `result` | 1 | ref to `source.scan_result` | Original native source-scan result. |
| `first` | 1 | ref to `source.literal_region` | First aligned token position or first region in declared tool-port order. |
| `second` | 0–1 | ref to `source.literal_region` | Second literal region in declared tool-port order, when present. |
| `obligation` | 0–1 | ref to `sem.source_answer_obligation` | Complete reply obligation carried by this authority. |

### `ground.source_plan_conflict`

Internal indication that two independently complete operation or physical role assignments disagree.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Original unmodified turn. |
| `result` | 1 | ref to `source.scan_result` | Original native source-scan result. |

### `ground.source_scan_ends`

Internal boundary proof that both tapes have canonical first and last positions for their verified item count.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `result` | 1 | ref to `source.scan_result` | Original native source-scan result. |

### `ground.source_scan_order_conflict`

Internal signal that neighboring tape entries disagree with their canonical indices.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `result` | 1 | ref to `source.scan_result` | Original native source-scan result. |

### `ground.source_occurrence_owner`

Internal planner evidence that the complete current source field matches the native occurrence snapshot.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `prior` | 1 | ref to `source.occurrence` | Original occurrence snapshot compared to the independent recheck. |

## Source-backed reply composition

### `ground.source_content`

Completed action fragment with its exact final item and the first unconsumed tape position.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Original unmodified conversation turn. |
| `result` | 1 | ref to `source.scan_result` | Original physical scan whose item addresses define the interpretation. |
| `form` | 1 | ref to `sem.source_form` | Declared grammar form. |
| `frame` | 1 | ref to `sem.action_frame` | Declared frame evidence. |
| `mapping` | 1 | ref to `sem.action_port_map` | Declared mapping evidence. |
| `operation` | 1 | `repeat`, `reverse`, `count` | Declared operation evidence. |
| `first` | 1 | ref to `source.literal_region` | Original literal region in the first tool port. |
| `second` | 0–1 | ref to `source.literal_region` | Original literal region in the second tool port, when present. |
| `obligation` | 0–1 | ref to `sem.source_answer_obligation` | Complete reply obligation carried by this authority. |
| `end` | 1 | integer ≥1 | First unconsumed source-tape index. |
| `last` | 1 | ref to `source.item` | Exact final source item consumed by the content fragment. |

### `sem.source_answer_policy`

Declares the reply vocabulary policy and exact outside separators eligible for composition.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `answer` | 1 | ref to `sem.answer_policy` | Existing reply vocabulary policy. |
| `separator` | 1+ | string | Exact declared outside separator or its original source-item address. |

### `sem.source_answer_form`

Ordered reusable presentation grammar. Its mode can restrict the eligible answer kinds.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `slot` | 1+ | ref to `sem.source_answer_slot` | Ordered grammar slots to consume. |
| `mode` | 0–1 | `exact`, `only` | Required projection mode, when restricted by this form. |

### `sem.source_answer_slot`

A declared grammar slot obtains its words from the answer policy, selected answer kind or terminal policy.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `domain` | 1 | `policy`, `kind`, `marker`, `terminal` | Source of the slot’s licensed vocabulary. |
| `key` | 0–1 | atom | Attribute read from the selected vocabulary policy or kind. |
| `kind_optional` | 0–1 | boolean | Skip this kind attribute only when that attribute is absent. |
| `terminal` | 0–1 | ref to `sem.source_slot` | Existing punctuation slot used at the end of the reply fragment. |

### `ground.source_answer_cursor`

Monotone continuation over the original outside tape, tied to one content fragment, kind and separator.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `content` | 1 | ref to `ground.source_content` | Original completed content-fragment evidence. |
| `form` | 1 | ref to `sem.source_answer_form` | Declared grammar form. |
| `policy` | 1 | ref to `sem.source_answer_policy` | Declared vocabulary and separator policy. |
| `kind` | 1 | ref to `sem.answer_kind` | Selected output requirement. |
| `separator` | 1 | ref to `source.item` | Exact declared outside separator or its original source-item address. |
| `next` | 1 | integer ≥0 | Next original tape index to consume. |
| `remaining` | 0+ | ref to `sem.source_answer_slot` | Ordered slots that remain to be consumed. |
| `item` | 0+ | ref to `source.item` | Original suffix items in consumption order. |

### `ground.source_answer_word`

Vocabulary licensed for the current reply slot by the selected policy or kind.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `cursor` | 1 | ref to `ground.source_answer_cursor` | Exact grammar continuation that licensed the word. |
| `word` | 1 | string | Licensed surface vocabulary. |

### `sem.source_answer_obligation`

Complete presentation interpretation preserving its exact separator, content boundary and ordered suffix items.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Original unmodified conversation turn. |
| `result` | 1 | ref to `source.scan_result` | Original physical scan whose item addresses define the interpretation. |
| `policy` | 1 | ref to `sem.source_answer_policy` | Declared vocabulary and separator policy. |
| `kind` | 1 | ref to `sem.answer_kind` | Selected output requirement. |
| `content_last` | 1 | ref to `source.item` | Exact final content item before the separator. |
| `separator` | 1 | ref to `source.item` | Exact declared outside separator or its original source-item address. |
| `item` | 1+ | ref to `source.item` | Original suffix items in consumption order. |

### `ground.source_answer_scope`

Planning authority that binds the selected source application, verified tape and its declared reply requirement.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Original unmodified conversation turn. |
| `result` | 1 | ref to `source.scan_result` | Original physical scan whose item addresses define the interpretation. |
| `application` | 1+ | ref to `sem.source_application` | Complete source applications agreeing on the selected argument ports. |
| `obligation` | 1 | ref to `sem.source_answer_obligation` | Complete reply obligation carried by this authority. |
| `kind` | 1 | ref to `sem.answer_kind` | Selected output requirement. |
| `seal` | 1 | ref to `ground.source_tape_seal` | Independent full-tape validation seal. |
| `content_last` | 1 | ref to `source.item` | Exact final content item before the separator. |
| `separator` | 1 | ref to `source.item` | Exact declared outside separator or its original source-item address. |
| `item` | 1+ | ref to `source.item` | Original suffix items in consumption order. |

### `ground.answer_projection_authority`

Normalized typed authority for a projection, preserving either syntax-backed or source-backed provenance.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `projection` | 1 | ref to `plan.answer_projection` | Projection whose qualified result and requirement have been joined. |
| `turn` | 1 | ref to `turn.input` | Original unmodified conversation turn. |
| `kind` | 1 | ref to `sem.answer_kind` | Selected output requirement. |

### `ground.source_goal_scope`

Reconstructed agreement between a source goal and its frozen presentation scope.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `goal` | 1 | ref to `plan.text_goal` | Selected plan goal. |
| `application` | 1 | ref to `sem.source_application` | Complete source applications agreeing on the selected argument ports. |
| `scope` | 0–1 | ref to `ground.source_answer_scope` | Verified interpretation or presentation authority. |

### `ground.source_goal_binding`

Reconstructed agreement between the current source application and the selected goal’s ordered literal ports.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `goal` | 1 | ref to `plan.text_goal` | Selected plan goal. |
| `application` | 1 | ref to `sem.source_application` | Complete source applications agreeing on the selected argument ports. |
| `scope` | 0–1 | ref to `ground.source_answer_scope` | Verified interpretation or presentation authority. |

### `ground.answer_format_request`

An established output requirement that must be discharged before a plain successful result can render.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Original unmodified conversation turn. |


### `ground.source_goal_region`

Typed evidence in the source-backed request composition circuit.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `goal` | 1 | ref to `plan.text_goal` | Selected plan goal. |
| `region` | 1 | ref to `source.literal_region` | Declared region evidence. |

## Standalone discourse acts

A declared phrase can bind a discourse act when the whole turn is the lexical surface plus optional outer whitespace and one terminal mark. When reader syntax is present, recognition requires a sole discourse fragment and its aligned occurrence. The planner reconstructs that evidence and matches the complete semantic record before selecting a goal. The default preserves the aligned fragment when it licenses an act. Its fallback accepts a bare head or one declared modifier before or after a head from the same act class. The fallback consumes the complete raw turn independently of reader attachment, allows up to three terminal marks and checks for explicit reader negation. A declared method invokes the existing template tool. Reply selection checks the linked execution receipt and returned value before replacing the unsupported fallback.

### `sem.discourse_lexeme`

Standalone lexical licensing in SOP.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `surface` | 1 | string | Lowercase surface spelling used for exact case-folded matching. |
| `act` | 1 | atom | Declared discourse class. |

### `ground.discourse_surface`

Internal current-turn surface candidate before lexical licensing.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Current turn containing the standalone utterance. |
| `text` | 1 | string | Exact letters and internal spacing of the recognized utterance. |
| `start` | 1 | integer | Inclusive UTF-16 offset of the lexical surface. |
| `end` | 1 | integer | Exclusive UTF-16 offset of the lexical surface. |

### `ground.discourse_act`

Internal discourse interpretation reconstructed from current input.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Current turn containing the standalone utterance. |
| `text` | 1 | string | Exact letters and internal spacing of the recognized utterance. |
| `start` | 1 | integer | Inclusive UTF-16 offset of the lexical surface. |
| `end` | 1 | integer | Exclusive UTF-16 offset of the lexical surface. |
| `lexeme` | 1 | ref to `sem.discourse_lexeme` | Declared phrase that licenses this act. |
| `act` | 1 | atom | Declared discourse class. |
| `fragment` | 0–1 | ref to `syntax.clause` | The sole reader fragment when syntax was supplied. |
| `span` | 0–1 | ref to `turn.lexical_span` | Exact aligned discourse occurrence, present together with the fragment. |
| `modifier` | 0–1 | ref to `sem.discourse_modifier` | Declared prefix or suffix license for the composed surface. |

### `sem.discourse_act`

Published interpretation of a complete standalone utterance.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Current turn containing the standalone utterance. |
| `text` | 1 | string | Exact letters and internal spacing of the recognized utterance. |
| `start` | 1 | integer | Inclusive UTF-16 offset of the lexical surface. |
| `end` | 1 | integer | Exclusive UTF-16 offset of the lexical surface. |
| `lexeme` | 1 | ref to `sem.discourse_lexeme` | Declared phrase that licenses this act. |
| `act` | 1 | atom | Declared discourse class. |
| `fragment` | 0–1 | ref to `syntax.clause` | The sole reader fragment when syntax was supplied. |
| `span` | 0–1 | ref to `turn.lexical_span` | Exact aligned discourse occurrence, present together with the fragment. |
| `modifier` | 0–1 | ref to `sem.discourse_modifier` | Declared prefix or suffix license for the composed surface. |

### `plan.discourse_goal`

Goal grounded in the reconstructed discourse act.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Current turn containing the standalone utterance. |
| `act` | 1 | atom | Declared discourse class. |
| `evidence` | 1 | ref to `sem.discourse_act` | Verified semantic record licensing the goal. |

### `plan.discourse_method`

Declared response method selected by discourse class.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `act` | 1 | atom | Declared discourse class. |
| `template` | 1 | ref to `cnl.template` | Constant response template for this class. |

### `plan.discourse_step`

Selected method for the standalone dialogue goal.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `goal` | 1 | ref to `plan.discourse_goal` | Goal served by this step. |
| `method` | 1 | ref to `plan.discourse_method` | Declared method binding the response template. |


### `sem.discourse_modifier`

Lexical license for an optional modifier in the source composition strategy.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `surface` | 1 | string | Lowercase modifier used for exact case-folded matching. |
| `act` | 1 | atom | Discourse class in which the attachment is permitted. |
| `position` | 1 | atom | Licensed position before or after the head. |

### `ground.discourse_composition`

Internal split candidate. The recognizer fills all three composition slots together and uses the whole-turn surface for source custody.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Unmodified turn. |
| `text` | 1 | string | Exact surface before terminal punctuation. |
| `start` | 1 | integer | Inclusive UTF-16 offset of the surface. |
| `end` | 1 | integer | Exclusive UTF-16 offset of the surface. |
| `head` | 0–1 | string | Captured head phrase. |
| `affix` | 0–1 | string | Captured modifier token. |
| `position` | 0–1 | atom | Captured placement relative to the head. |

### `ground.composed_discourse_act`

Provisional source-composition interpretation before fallback selection. It carries the raw utterance and lexical licenses. The fragment and span slots are inherited and empty on this proof.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Current turn containing the standalone utterance. |
| `text` | 1 | string | Exact letters and internal spacing of the recognized utterance. |
| `start` | 1 | integer | Inclusive UTF-16 offset of the lexical surface. |
| `end` | 1 | integer | Exclusive UTF-16 offset of the lexical surface. |
| `lexeme` | 1 | ref to `sem.discourse_lexeme` | Declared phrase that licenses this act. |
| `act` | 1 | atom | Declared discourse class. |
| `fragment` | 0–1 | ref to `syntax.clause` | The sole reader fragment when syntax was supplied. |
| `span` | 0–1 | ref to `turn.lexical_span` | Exact aligned discourse occurrence, present together with the fragment. |
| `modifier` | 0–1 | ref to `sem.discourse_modifier` | Declared prefix or suffix license for the composed surface. |

## Comparative supplied-edit quantity

The isolated semantics presets bind a directional quantity to a current supplied edit directive. The narrow preset declares a decrease in words. The multiaxis preset adds policies for both directions over words, sentences, paragraphs and characters, using the same rule world. It requires an admitted passage, a scoped nominal complement and a governed comparative quantity whose lexical occurrences align with the raw directive. The set preset also interprets a sequence of successive comparative phrases, or two explicitly coordinated relations. It publishes one independently licensed constraint per original relation. Conflicting directions suppress their own dimension. A structurally supported phrase without a quantity policy can be present without acquiring a constraint. Default semantics and planning do not consume these experimental constraints.

### `sem.edit_quantity_policy`

SOP lexical and dimensional policy for the comparative attachment.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `marker` | 1 | string | Declared preposition introducing the quantity. |
| `degree` | 1+ | string | Licensed comparative terms. |
| `unit_surface` | 1 | string | Declared lexical surface for the quantity unit. |
| `unit` | 1 | atom | Declared dimension, one of word, sentence, paragraph or character. |
| `direction` | 1 | atom | Declared comparison direction, increase or decrease. |

### `ground.edit_quantity_target`

Internal classification of the directive's original complement as the target of the supplied edit.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Current unmodified turn. |
| `directive` | 1 | ref to `sem.supplied_directive` | Source-bound action directive. |
| `target` | 1 | ref to `syntax.nominal` | Original target complement. |
| `target_span` | 1 | ref to `turn.lexical_span` | Aligned occurrence of the target head. |

### `sem.edit_quantity_constraint`

A directional constraint on the result of editing the selected passage.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Current unmodified turn. |
| `directive` | 1 | ref to `sem.supplied_directive` | Source-bound action directive. |
| `passage` | 1 | ref to `turn.passage` | Exact supplied body in the current turn. |
| `action` | 1 | ref to `syntax.clause` | Original governing action clause. |
| `target` | 1 | ref to `syntax.nominal` | Original source target. |
| `target_span` | 1 | ref to `turn.lexical_span` | Aligned target head occurrence. |
| `quantity` | 1 | ref to `syntax.nominal` | Original comparative quantity nominal. |
| `relation` | 1 | ref to `syntax.relation` | Original attachment from the action to the quantity. |
| `policy` | 1 | ref to `sem.edit_quantity_policy` | Declared lexical and dimensional policy. |
| `marker_span` | 1 | ref to `turn.lexical_span` | Aligned quantity marker occurrence. |
| `degree_span` | 1 | ref to `turn.lexical_span` | Aligned comparative term occurrence. |
| `unit_span` | 1 | ref to `turn.lexical_span` | Aligned measurement unit occurrence. |
| `direction` | 1 | atom | Relative direction requested by the user. |
| `unit` | 1 | atom | Dimension of the comparison. |
| `coordination` | 0–1 | ref to `syntax.coordination` | Original two-relation group for an explicitly additive link. |
| `conjunction_span` | 0–1 | ref to `turn.lexical_span` | Aligned conjunction occurrence, carried with the group. |

### `sem.edit_quantity_join_policy`

Connector vocabulary used by the set preset.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `conjunction` | 1+ | string | Declared additive conjunction surfaces. |

### `ground.edit_quantity_phrase`

Original relation and shallow quantity phrase with exact same-turn lexical witnesses. A phrase may be part of the sequence before receiving a licensed interpretation.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Current unmodified turn. |
| `directive` | 1 | ref to `sem.supplied_directive` | Source-bound directive whose action governs the relation. |
| `relation` | 1 | ref to `syntax.relation` | Original phrase attachment. |
| `quantity` | 1 | ref to `syntax.nominal` | Original measurement nominal. |
| `marker_span` | 1 | ref to `turn.lexical_span` | Aligned marker. |
| `degree_span` | 1 | ref to `turn.lexical_span` | Aligned degree. |
| `unit_span` | 1 | ref to `turn.lexical_span` | Aligned unit. |

### `ground.edit_quantity_link`

Source-ordered adjacency between two phrases of the same directive, with an optional explicit connective.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `directive` | 1 | ref to `sem.supplied_directive` | Shared directive. |
| `from` | 1 | ref to `ground.edit_quantity_phrase` | Preceding phrase. |
| `to` | 1 | ref to `ground.edit_quantity_phrase` | Following phrase. |
| `group` | 0–1 | ref to `syntax.coordination` | Original coordination for an explicit additive relation. |
| `conjunction_span` | 0–1 | ref to `turn.lexical_span` | Original aligned connective, present with the group. |

### `ground.edit_quantity_cursor`

Reachability proof from one end of the comparative sequence.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `phrase` | 1 | ref to `ground.edit_quantity_phrase` | Verified phrase reached from the boundary. |
| `boundary` | 1 | atom | Start at the source target or end at the admitted header boundary. |

### `ground.edit_quantity_candidate`

Provisional directional interpretation before the set policy checks same-dimension compatibility.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Current unmodified turn. |
| `directive` | 1 | ref to `sem.supplied_directive` | Source-bound action directive. |
| `passage` | 1 | ref to `turn.passage` | Exact supplied body in the current turn. |
| `action` | 1 | ref to `syntax.clause` | Original governing action clause. |
| `target` | 1 | ref to `syntax.nominal` | Original source target. |
| `target_span` | 1 | ref to `turn.lexical_span` | Aligned target head occurrence. |
| `quantity` | 1 | ref to `syntax.nominal` | Original comparative quantity nominal. |
| `relation` | 1 | ref to `syntax.relation` | Original attachment from the action to the quantity. |
| `policy` | 1 | ref to `sem.edit_quantity_policy` | Declared lexical and dimensional policy. |
| `marker_span` | 1 | ref to `turn.lexical_span` | Aligned quantity marker occurrence. |
| `degree_span` | 1 | ref to `turn.lexical_span` | Aligned comparative term occurrence. |
| `unit_span` | 1 | ref to `turn.lexical_span` | Aligned measurement unit occurrence. |
| `direction` | 1 | atom | Relative direction requested by the user. |
| `unit` | 1 | atom | Dimension of the comparison. |
| `coordination` | 0–1 | ref to `syntax.coordination` | Original two-relation group for an explicitly additive link. |
| `conjunction_span` | 0–1 | ref to `turn.lexical_span` | Aligned conjunction occurrence, carried with the group. |

### `sem.constraint_group_status`

The opt-in conflict strategy records opposing independently grounded directions for one unit under the same source, action and target. It keeps the underlying witnesses available while the set strategy withholds the conflicting active constraints. Repeated observations with the same direction do not create conflict.

| Attribute | Cardinality | Type | Meaning |
| --- | --- | --- | --- |
| `turn` | 1 | ref to `turn.input` | Current unmodified turn. |
| `scope` | 1 | ref to `sem.supplied_directive` | Shared source-bound directive. |
| `owner` | 1 | ref to `syntax.clause` | Shared governing action. |
| `source` | 1 | ref to `turn.passage` | Shared admitted source. |
| `target` | 1 | ref to `syntax.nominal` | Shared original target operand. |
| `unit` | 1 | atom | Compared dimension within the ownership group. |
| `status` | 1 | atom | Conflicting directions were independently witnessed. |
| `evidence` | 1+ | ref to `ground.edit_quantity_candidate` | Witnessed observations with original relation and same-turn spans. A conflict requires at least two distinct original relations with opposing directions. |
