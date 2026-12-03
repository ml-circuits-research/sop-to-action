# Source-backed command candidates

`projectCommandCandidates(wires)` is exported by the semantics library. Pass a trusted current turn circuit with its saved clauses and lexical span wires, as returned by `createDialogueSemantics`. The returned circuit retains the complete input. Duplicate addresses and input-supplied projection wires are invalid.

The rules license a single directly addressed, affirmative imperative whose verb is the first word of the request and whose exact source span is available. They preserve the source spelling and the syntax verb's case-folded spelling. A catalog or verb lemma is unnecessary. The ordinary `standalone` form has a conservative sentence boundary. Explicit subjects, auxiliary or negated clauses, leading discourse markers, additional clauses and coordinated syntax remain outside this boundary.

For `standalone`, the candidate retains the direct complement IDs in syntax order. An exact owned nominal-head span licenses a direct port. A prepositional port additionally cites its unambiguous clause-owned relation and marker span. Port positions are UTF-16 offsets of the heads. An unresolved argument or qualifier remains inspectable in the input and in the raw request tail. The `residual` field is the exact opaque source tail after the anchored verb, including words already linked by ports and their original punctuation.

An initial colon, a literal quotation after the verb, or an existing verified passage boundary can license the `opaque_tail` form. It records only the anchored outer command and full original request. The opaque form provides no structural claims about the payload. A quote around the opening verb cannot license an outer command.

A supplied `sem.command_annotation` can declare a constraint or preference tied to a current clause and lexical span. A standalone candidate links the annotation only when the exact span belongs to the command clause or one of its projected grammatical ports. The stage does not derive typed preferences from text. Neither candidate form confers capability selection, execution authority, or effects.
