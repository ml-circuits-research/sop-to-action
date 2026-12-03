# Interpret semantic goals

`interpretSemanticGoals(current, options)` is the standalone semantics
library entry. Its default `syntax-only` strategy accepts a native formalizer
SOP circuit or its parsed wires. The result includes `status`, `outcome`,
`circuit`, `roots`, and the reference closure of each root in `goalCircuits`.

The [installed strategy preferences](../../../knowledge/preferences/defaults/native-semantic-strategies.sop) select one default. With `strategy: 'syntax-only'`, local antecedents can be proposed across evidence-linked clauses. `strategy: 'syntax-only-unlinked'` omits that source of antecedents. Both strategies use the same schemas, admit the same historical frames, retain the same native roots, and can use the same knowledge store. Pass the strategy name to `interpretSemanticGoals`, `projectNativeRelationEvidence` or `createNativeSemanticSession`. The returned `strategy` names the selected policy. The selection applies a stage policy stored in SOP.

The [480-turn ablation](../eval/official-benchmarks/review/linked-local-receipt.json) found three additional local options on two turns, with the other participant options and roots preserved. An independent reviewer preferred the linked policy on the one changed reference case in the fixed nine-case comparison. This evidence supports the default for the tested relation shapes. It leaves broader antecedent ranking open.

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
offer separate hypotheses for native imperative and interrogative clauses
with no incoming syntactic relation or clause coordination. Each candidate
cites its clause and records its native form and `illocution=unknown`.
A supplied verb is recorded as `observed_verb`. A clause with an explicit
request form and an unspecified verb carries `predicate_status=missing`.

A unique unambiguous native attachment from a matrix or reached dependent is
cited in `dependent_relation`. Those dependents remain semantically unresolved.
A top-level native coordination with at least two distinct clause conjuncts
and an unowned imperative or interrogative form can support one composite
hypothesis. The sole anchor on its `sem.request_goal` is the native
`coordination`. The candidate distinguishes observed `request_form_clause` members
from the unowned `matrix_form_clause` evidence that licenses the hypothesis.
It cites all conjuncts and their unique clause dependencies in `scoped_clause`,
the corresponding `dependent_relation` wires, and any structural links between
members or from a uniquely owned nominal port to another nominal in
`coordination_relation`. The coordinator's original conjunction stays on its
native wire. The candidate records `status=partial`, `illocution=unknown`,
and `activation=unresolved`. A2 leaves the semantic effect of conjunction,
restriction, alternatives, and conditions open. Conjuncts remain evidence
inside the composite hypothesis. An incoming relation to the group, an external owner of a
member, shared conjuncts, external ellipsis, or mixed nominal/clause membership
prevents this projection. Reported or quoted material is withheld when it has
such explicit ownership. Quotation at an otherwise top-level group remains
unresolved because native syntax lacks a quotation field.

When several matrices or composites are present, the outcome cites one
`sem.syntax_goal_group` with `status=relationship_unresolved`. The group retains
clauses with no verified path to a root. Each candidate cites its scoped
clauses. A single ordinary matrix also retains other clauses in
`unresolved_clause` and flags unattached ones in `unattached_clause`.
Per-clause projections require an ordinary clause anchor.

`goal_hypotheses` means at least one root was emitted. `missing_syntax`
means there are no native syntax wires. `no_licensed_goal` distinguishes
an assistant turn from the absence of a licensed native request form or coordination
through its `reason` field.

The native [conversation-role projection](conversation-roles.md) keeps
speaker and possible addressee evidence separate from remembered names. It
also records open first-person groups and grammatical possession when the
native nominal supports those readings. It runs on statements and fragments
as well as on goal-bearing turns.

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
