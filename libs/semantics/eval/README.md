# Semantic-stage evidence coverage

Run the owned `syntax_to_semantics` Markdown cards with the shared evaluator. The command executes that stage against each card's authored context and request, with no reader or other stage invocation.

```sh
node libs/semantics/eval/family-metrics.mjs
node libs/semantics/eval/family-metrics.mjs --json
node --test libs/semantics/eval/family-metrics.test.mjs
```

Each family row uses the same definitions.

| Column | Measurement |
| --- | --- |
| Evidence | Cases with a passed scored Result variant or Required pattern that checks a slot, over cases declaring such a binding. This includes exact checks of a diagnostic or unresolved state. |
| References | Cases that pass a matched binding containing an authored reference slot. |
| Empty | Passing quiescent cases with zero public output, over all cases whose alternatives explicitly require zero output. |
| Forbidden | Passed forbidden-pattern checks over declared forbidden patterns. Permitted advisory output can still be present. |
| Absent slots | Cases with a passed variant asserting at least one field's absence, over cases with any such variant. |
| Unchecked | Cases without a scored output assertion. A bare exploration expectation, signal, or reviewed example can describe output without gating the verdict. |
| Unscored wires | Actual public wires without a witness to a scored output field. Cardinality, type and schema checks can still apply. |
| Guarded rules fired | Distinct graph rules with `unless` recorded firing on a case in that family. |

Evidence and suppression can overlap. The JSON lists each public output type's observed cases, passed evidence checks, and targeted absence or prohibition checks. A whole empty Result checks the total output count without isolating a type. A firing trace records a successful guarded match. A never-observed rule can be dormant, redundant, or uncovered by these fixtures.

The default stage audit passed 129 cards in 18 families. Ninety-six checked fields and references. Fifty checked suppression, including 21 all-empty contracts, 27 Forbidden checks, and two absent-slot cases. Every card scored an output assertion. Thirty emitted wires lacked scored field witnesses. The artifact-revision and semantic-reference families account for 48 cases together. Six families check only suppression, and most scored alternatives use partial patterns. These counts measure the authored boundary checks.

The competing-history card requires the original possessive mention and its grammatical site. It forbids a committed reference because two history views claim selection for the same turn. The diagnostic status may vary with the strategy. Removing the newer view selects the older source even though the newer focus remains in the input. The paired card checks the binding through the selected candidate and forbids an out-of-view reference.

Both tentative phrases and surface occurrence receipts cross the semantic boundary. The nominal assembly rule submits a lexical inventory through `sem.nominal_phrase_query`. Its binding publishes `sem.tentative_nominal_phrase` for a contiguous constituent with one ambiguous incoming owner. The cards check exact UTF-16 slices, original owner and span references, and the different commitments supported by clear or ambiguous nested qualifiers. [Nominal assembly rule](../../../knowledge/stages/syntax-to-semantics/nominal-phrase.sop) · [Tentative constituent cards](../cases/syntax_to_semantics/)

`answer.project_fused_content` submits `tool.project_surface_occurrence` after a nominal-owned answer boundary is identified. Its binding publishes `tool.surface_occurrence_result` for downstream use. Two positive cards require the verified original owner, source span, UTF-16 range, text and punctuation gap. Two controls preserve the verified request prefix while forbidding a verified clip after a nonterminal separator or a stale span offset. A separate formatting clause still yields the prefix and requires no projection. [Semantic projection rule](../../../knowledge/stages/syntax-to-semantics/answer-obligation.sop) · [Occurrence binding](../../../knowledge/stages/surface-occurrence/bindings.sop)

Three declared output types had no observed output or positive field check in the default suite. The opt-in catalogs exercise `sem.discourse_act`, `sem.edit_quantity_constraint` and `sem.constraint_group_status`. Forty-nine of 60 guarded rules fired at least once. The report lists the unobserved rule IDs and the types with no targeted suppression.

[Standalone discourse experiment](standalone-discourse-transfer/README.md)

## Ready symbolic gates

```sh
node libs/semantics/eval/check-gates.mjs
```

The command reports default family metrics, compares the opt-in set strategy on the same core cards, runs the frozen set panel, and verifies that the saved eight-item packet matches the gated context, request and outputs. A catalog-only change marks matching saved judgments as archived, with zero current approvals and a successful symbolic exit. Symbolic failures or a packet mismatch return a nonzero exit code. Saved judge dispositions appear separately and require the current packet SHA-256 and exactly one disposition per item. Missing or stale review evidence carries no judgment. The command makes no reader or model calls.
