# Interpret semantic goals

`interpretSemanticGoals(current, options)` is the standalone semantics
library entry. Its default `syntax-only` strategy accepts a native formalizer
SOP circuit or its parsed wires. The result includes `status`, `outcome`,
`circuit`, `roots`, and the reference closure of each root in `goalCircuits`.

The result keeps native syntax addresses and references. It also retains an
optional `turn.input` or `turn.syntax_input` address as a text-free identity.
A circuit without an envelope receives a `turn.syntax_input` identity.
The supported structured context is `dialogue.current` with speaker, context,
position, and prior round, and `turn.context` with its round number. A supplied current-speaker record requires a typed speaker, and a supplied round record requires a typed number. An
explicit assistant speaker suppresses a request hypothesis. Raw turn text, passage content, lexical spans, and unsupported wires or
attributes are rejected at the boundary. For an older mixed stage circuit,
the caller must explicitly select native syntax and allowed text-free context
before calling this strategy.

The [syntax-only rules](../../../knowledge/stages/syntax-goals/rules.sop)
offer one hypothesis for a unique native imperative or interrogative clause
with no incoming syntactic relation or clause coordination. Its candidate
cites the original clause, records the observed syntactic verb and form, and
has `illocution=unknown`. Other clauses stay in `unresolved_clause`. A unique
unambiguous native attachment from the matrix or a reached dependent is cited
in `dependent_relation`. Clauses with no such path also appear in
`unattached_clause`. This evidence describes syntactic relationships.
Speaker intent, independent utterance order, quotation that the formalizer
does not encode, and executable or question-target meaning remain open.

`goal_hypotheses` means a root was emitted. `missing_syntax` means there are
no native syntax wires, and `no_licensed_goal` distinguishes competing
clauses, an assistant turn, and the absence of an independent request-form
clause through its `reason` field.

## Historical diagnostic profiles

Historical evaluators use the separate `interpretLegacySemanticGoals` adapter.
It preserves the earlier reader circuit with source text and lexical spans and
provides the named diagnostic profiles below. The normal semantics entry has
no routing to this adapter.

| Strategy | Evidence |
| --- | --- |
| `evidence-first` | Retains anchored command candidates, grammatical ports, and scope-checked attachments. An individual goal adds only the role assignments and frame hypotheses directly supported by its provenance-backed history options. |
| `governing-fallback` | Runs `evidence-first` and tries a governing-clause hypothesis only for `no_licensed_goal` turns. |
| `governing-arguments` | Extends `governing-fallback` with source-verified grammatical ports on recovered dependent clauses. |
| `baseline` | Keeps the grammatical evidence and command goals with an empty linguistic frame catalog. |
| `linguistic-frames` | Adds the [default linguistic catalog](command-roles.md) wherever applicable, including role candidates, open requirements, and eligible history options. This strategy accepts a local interpretive `preference`. |

The opt-in [governing fallback](governing-goals.md) uses the same
`sem.request_goal` and `sem.interpretation_outcome` types as the other strategies.
A recovered goal cites a `sem.governing_request` candidate with the original
opening, matrix verb, and dependent clause evidence. The dependent roles remain
unclassified. The fallback preserves the canonical result when it has a goal,
has no saved syntax, or lacks governing evidence. Outcome validation reruns the
governing rules on the original reader evidence for circuits carrying governing
proofs. This adds one governing pass on recovered turns.

With `governing-arguments`, each recovered dependent can cite a
`sem.governing_argument` for an overt subject or complement. An argument
links its clause and nominal to the original head span and any modifier spans
owned by that nominal. Shared, coordinated, or elliptical arguments remain
syntax evidence. The argument's role names its grammatical slot. The
dependent's role remains unclassified.

An evidence-first command goal cites the installed `sem.command_goal_grouping`
policy. Its history options also link the specific role, source, and witness
that support their inclusion.

The historical evidence-first strategy omits unsupported frames. A [paired blinded review](../eval/command-roles/review-sol.json)
of eight selected command excerpts gave the frame-enriched presentation three
lower fidelity ratings, five unchanged ratings, and zero higher ratings.
Seven reviewed goals had frames and one was frameless. The sample contained
no history-backed role options. These judgments apply to the reviewed excerpts
and give neither an overall accuracy estimate nor a test of history options.

### Nominal quantifiers

Set `quantifiers: true` in the separate historical adapter to add nominal quantifier
evidence. A goal links its qualifiers through `quantifier`. Each
`sem.nominal_quantifier` cites the original turn, the owning clause and its
subject or complement port, the nominal, the exact modifier and head spans, and its authored lexicon entry.
The local nominal reading is universal for `all`, `each`, and `every` and
existential for `some`. A qualifier in a verified conditional dependent
belongs to that clause. The evidence carries no claim about operator ordering,
the truth of the condition, or a wider sentence scope.

The [SOP rules](../../../knowledge/stages/nominal-quantifiers/rules.sop) require
a uniquely owned nominal, a single quantifier at the start of its lexical
material, and an expressed alphabetic head. The lexicon appears alongside
the rules. Clause negation, immediate `not` or `never`, competing
determiners from the quantifier lexicon, `some` used before a cardinal,
ambiguous `all` in a copular complement with an overt subject, quoted or opaque material, and incomplete reader evidence keep their existing
interpretation. An occurrence used as the nominal head stays syntax evidence.
