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

The default stage audit passed 121 cards in 16 families. Eighty-eight checked fields and references. Forty-two checked suppression, including 21 all-empty contracts, 19 Forbidden checks, and two absent-slot cases. Every card scored an output assertion. Seventeen emitted wires lacked scored field witnesses. The artifact-revision and semantic-reference families account for 48 cases together. Six families check only suppression, and most scored alternatives use partial patterns. These counts measure the authored boundary checks.

The competing-history card requires the original possessive mention and its grammatical site. It forbids a committed reference because two history views claim selection for the same turn. The diagnostic status may vary with the strategy. Removing the newer view selects the older source even though the newer focus remains in the input. The paired card checks the binding through the selected candidate and forbids an out-of-view reference.

Four declared output types had no observed output or positive field check. `sem.discourse_act` and `sem.edit_quantity_constraint` have experimental catalogs. `sem.tentative_nominal_phrase` and `tool.surface_occurrence_result` are gaps in the active local corpus. Forty-five of 60 guarded rules fired at least once. The report lists the unobserved rule IDs and the types with no targeted suppression.

[Standalone discourse experiment](standalone-discourse-transfer/README.md)
