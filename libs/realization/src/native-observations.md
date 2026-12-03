# Grounded native observation realization

`realizeNativeObservations(a6.circuit, { knowledgeStore, labelBudget })` is the standalone A7 entry. It accepts an A6 circuit or its typed SOP wire array. The result contains `status`, `text`, `reply`, `sentences`, `slots`, `labels`, and `circuit`. It verifies the typed A6 result and its original destination, edge, and complete proof inventory through the earlier handoff contracts. The realization reads those contracts directly. Valid renaming and reordering preserve the response and its semantic provenance.

A ranked English CNL catalog selects an observation template for each captured edge, a reason-specific pending template for each unresolved disposition, or a separate receipt template for missing syntax and unlicensed input. The catalog differentiates tied subjects, missing verified evidence, budget limits, ambiguous role or response scope, missing predicates and methods, unresolved compositional activation, incomplete invocation, and unavailable operation. Observations come first, and sentences are ordered lexically within a section. Each still cites its own source and original obligation. A pending sentence cites its source disposition and any scoped A4 blockers. No template claims that a captured value is the only possible value or that an action succeeded.

The property name comes from the admitted relation lexeme. An optional borrowed `knowledgeStore.displayLabel(iri)` supplies display names for observed subjects and objects. The authored default budget is 12 distinct terms, with a maximum of 64 and a deterministic order by term. A lookup receipt records the exact term, provider, result status and returned label when available. Names returned by the store take precedence. An admitted explicitly resolved request may supply the subject name if its captured labels agree. Missing names select plain English templates that explain the gap. Exact identifiers, edge values and lookup receipts stay in the evidence graph, including for unnamed values.

Each `cnl.native_sentence` records its template, source, obligation where applicable, interpolation slot witnesses, and label or blocker references. `cnl.native_reply` contains the individual sentences and composed English text. The source A6 wires remain available in their original order. The entry performs only optional label reads. It uses the captured data for all semantic and execution evidence. [CNL catalog](../../../knowledge/stages/native-realization/catalog.sop) · [Rules](../../../knowledge/stages/native-realization/rules.sop) · [Schema](../../../knowledge/schema/realization/native-observations.sop)

An attributed `exec.observed_record_value` renders as one possible match for its label. The candidate template keeps each captured record separate, including distinct senses with identical literal values. The record supplies each slot witness and preserves the exact relation, source release and source identifier through the sentence’s execution reference. The CNL catalog names known releases in English and uses the captured source name for other releases. Record values require no graph-label reads, and repeated composition preserves every candidate sentence.

### Repeated evidence and pending parts

Pass `composeRepeated: true` to opt into compact reply text. The published
`cnl.native_reply.group` references each `cnl.native_group`, whose members are
the original `cnl.native_sentence` wires. Sentence, slot, label and blocker
traces remain available for every source. Read `reply.text` or `result.text`
for the composed reply. The `sentences` list remains the source-by-source record.

SOP rules license grouping for catalog entries that declare count-aware
wording. Pending explanations group when their template and rendered wording
agree. Unnamed graph records also require the same obligation, subject and
predicate. Identically worded observations from separate obligations retain
separate presentations. The count covers the cited records or pending parts.
A6 data and status carry through without mutation. Existing callers retain the
original realization unless they opt in.

The paired replay and masked review output are available via
`node libs/realization/eval/native-observations/repetition.mjs --packet .cache/a7-repetition-masked.json`.
The panel contains naturally occurring changes only, with a separate
`.key` mapping for unmasking after review.

One masked Luna comparison preferred the grouped wording in 15 of the 17
changed pairs. The original was preferred for R13 and R16, both MT-Bench
examples with multiple unresolved question parts. This comparison covered the
changed pairs only. Of those, 16 grouped pending explanations and one grouped
unnamed graph records. In the latter, the four source records all concern the
official language of Papua New Guinea for the same obligation, and the reply
says their display names are unavailable. The post-review wording counts
pending parts in the response-target and coordination templates, because
A6 supplies one disposition per obligation and its evidence may cite shared
restrictions or overlapping coordinated hypotheses. The affected revised
wording has yet to receive a second reader review.

The experiment remains opt-in. Separate per-part language can be preferable
for unresolved questions, and the 17-pair comparison gives only one reader’s
preferences on this changed subset. The original profile retains the
historical text and projection receipts.
