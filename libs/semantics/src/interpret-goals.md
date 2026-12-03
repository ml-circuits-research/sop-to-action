# Interpret semantic goals

`interpretSemanticGoals(current, options)` is the isolated semantics library
entry for a committed current-turn semantic circuit. Pass the original
`Circuit` or its parsed SOP wires, including the saved syntax, exact lexical
spans, and any available provenance-backed history inputs. The result contains
the full `circuit`, its `roots`, and independent `goalCircuits` built from the
references on each root.

The `status` comes from the returned `sem.interpretation_outcome` wire, also
available as `outcome`. It is `goal_hypotheses` when the rules produced a goal,
`no_licensed_goal` when saved syntax yielded no supported goal, or
`missing_syntax` when the current turn had no saved syntax. Every outcome
retains the input, including the source text. A goal can preserve an unknown
verb, opaque tail, unresolved argument, or unanswered question.
The supported forms come from the [command candidate rules](command-candidate.md)
and [direct question rules](question-goals.md).

| Strategy | Evidence |
| --- | --- |
| `evidence-first` (default) | Retains anchored command candidates, grammatical ports, and scope-checked attachments. An individual goal adds only the role assignments and frame hypotheses directly supported by its provenance-backed history options. |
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

The default is conservative because a [paired blinded review](../eval/command-roles/review-sol.json)
of eight selected command excerpts gave the frame-enriched presentation three
lower fidelity ratings, five unchanged ratings, and zero higher ratings.
Seven reviewed goals had frames and one was frameless. The sample contained
no history-backed role options. These judgments apply to the reviewed excerpts
and give neither an overall accuracy estimate nor a test of history options.

### Nominal quantifiers

Set `quantifiers: true` with any goal strategy to add nominal quantifier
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
