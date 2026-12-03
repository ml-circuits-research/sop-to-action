# Native record evidence

`projectNativeRecordEvidence(a2.circuit, { knowledgeStore, catalog })` is an opt-in record lookup over one typed A2 interpretation. It returns `scopes`, `requests`, `receipts`, `records`, `evidence`, and the augmented `circuit`. The original A2 wires and request roots retain their addresses and contents.

The installed SOP policies recognize a narrow candidate shape: a licensed standalone question with one native matrix value or person demand and a copular predicate. A head-level “what” or “who” nominal occupies one grammatical port. A simple topic occupies the other. The current argument can supply its native name directly. A retained name can also supply the topic when the same goal’s typed participant site has exactly one option and the earlier frame owns its named nominal. Qualified topics, competing references, nested or conditional clauses, and definite discourse-dependent cues such as “the answer” leave lookup outside this shape. Their evidence remains in the supplied A2 circuit.

Every admitted scope has `reading=descriptive_alternative`. The policy connects this shape to lookup categories `description` and `kind_definition`. Both are permitted for the default value-demand shape, and the default person-demand shape proposes a description. This only supplies record candidates that might be relevant. A unique matching label does not resolve sense, question type, or relevance. All `sem.native_record_evidence` wires carry `relevance=unresolved` and cite their request, receipt, and the exact captured `kb.record`. Each record retains its original label, relation, source, source ID, value, and address.

The supplied store must expose `lookup(label, { relation, limit })`. The lookup uses the store’s label normalization and compares the returned records to the requested label and relation. The SOP budget orders distinct queries by normalized label and then relation. A caller of the isolated projection can supply a schema-valid `budget` wire with the lookup slots in a different order. The default allows 16 distinct normalized label/relation queries per turn and four records per query, with a fifth requested solely to detect overflow. Record values are limited to 2,048 UTF-16 code units. Exceeding a limit produces an explicit receipt without a truncated sense set. Receipts separately record `unavailable`, `no_match`, `matches`, `query_budget_exceeded`, `record_budget_exceeded`, or `invalid_evidence`. Repeated same-label queries reuse the observation while each scoped request retains a separate receipt. No article text is requested.

Passing `catalog` replaces the frame and query-policy declarations. The fixed native port pairs, qualifier guards, and budgets remain in force. New data can select a different allowed relation without modifying the interpreter.

```sop
@authored.copular sem.native_record_frame verb="is" verb="are"
@authored.person sem.native_record_policy frame=$authored.copular demand_kind=person question_head="who" relation=kind_definition
```

The standalone native session includes this projection. Callers using the lower-level goal interpreter can apply it explicitly. [Request rules](../../../knowledge/stages/native-record-evidence/rules.sop) · [Default declarations](../../../knowledge/stages/native-record-evidence/catalog.sop) · [Schema](../../../knowledge/schema/semantic/native-record-evidence.sop)
