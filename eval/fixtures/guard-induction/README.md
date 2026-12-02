# Offline guard induction

Run from the repository root.

    node eval/fixtures/guard-induction/run.mjs

The example uses a synthetic two-field request with a document form and an integer copy count. Training includes two eligible forms, the observed endpoints 1 and 3, and negative controls that isolate each field. The named form classes are declared in [domains.sop](domains.sop) before training. The held-out examples are separate from both the initial training rows and the disambiguating probe.

The search considers exact positive pairs, each declared form class, the closed interval between the minimum and maximum positive training counts, and each form class conjoined with that interval. It builds SOP rules and evaluates them with production schema validation, preflight, and the graph matcher. It retains only candidates consistent with all training labels and prefers fewer field constraints. This cost measures the guard written by the experiment. The existing named classes are fixed prior vocabulary.

| Outcome | Train | Held-out |
| --- | --- | --- |
| Exact positive pairs | 6/6 | 6/9 |
| Interval alone | 5/6 | 6/9, three false positives |
| Two tied compact guards, before the probe | 6/6 | Eight correct and one abstention |
| One compact guard, after a labeled disagreement probe | 7/7 | 9/9 |

Before the probe, both compact guards accept an unseen interior count on a known form. They disagree about the unseen form “article”, so the experiment abstains on that prediction. A separately labeled probe for “article” at the endpoint distinguishes those two guards. The final check still uses a new combination, “article” with the interior count. Hard negatives check an unknown form with the right count, a member with the wrong count, and absent fields.

These results cover the declared hypothesis class and the labeled fixture. The experiment can select an existing named set and infer a closed interval from observations. It provides no evidence that a real domain is contiguous or that its vocabulary is complete.

## Directed questions read by BrainVSS

Run against the recorded syntax from the repository root.

    node eval/fixtures/guard-induction/directed.mjs

Use the optional --record flag to replace the readings with a fresh BrainVSS run. The experiment checks the exact prompt and ID order before scoring. The natural-language labels in [directed-cases.mjs](directed-cases.mjs) were set before collecting syntax or evaluating the guards. These prompts are independent of the property-request transfer fixtures.

The target is one positive question addressed to bare “you” in the declared modal frame. A label concerns only that grammar decision. It does not license the utterance's requested action. The experiment fixes the single-clause scope and bound subject, then searches all 32 subsets of five constraints. These are interrogative form, exactly one auxiliary, membership in a declared modal class, no negation, and a bare “you” subject. It chooses the fewest constraints consistent with the development readings and abstains where equally compact guards disagree.

| Split | Labeled positive | Supported | Unsupported by guard | Reader no-match | False positive | False negative |
| --- | --- | --- | --- | --- | --- | --- |
| Development (12) | 4 | 4 | 8 | 0 | 0 | 0 |
| Held-out (16) | 6 | 7 | 9 | 0 | 1 | 0 |

Two guards fit all development readings. The smaller one omits the one-auxiliary constraint. The observed multi-auxiliary request was already rejected because BrainVSS represented its participle as a separate clause, so that example does not establish a need for the auxiliary-count guard. The selected guard transfers to the held-out modal “will” and several new verbs and intents. It rejects the unsupported modal “might”, declarative and fragment controls, negation, and a second action.

The one held-out false positive was “Can you both list the species in this marsh?” BrainVSS emitted “you” with no dependents and attached “both” through a separate relation. The learned guard checked dependents and did not test that relation. The development example with “you two” was rejected because the reader emitted a fragment. The experiment preserves this error in the report. It does not adjust the hypothesis class after inspecting the holdout.
