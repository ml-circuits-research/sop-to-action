# Offline class guard induction

Run from the repository root with the installed portable WordNet pack.

    node eval/fixtures/property-guard-induction/run.mjs

An optional SQLite path overrides the default browser pack. The program reports the case and SOP policy hashes, candidate scores, and each observation's terminal evidence classes.

The labels in [cases.json](cases.json) concern whether an ordinary unqualified noun can supply a human role in this task without choosing between a person sense and an unrelated nonperson sense. They were authored before running candidate scoring. The development and novel held-out nouns are disjoint. “Pilot” had been inspected during the graph-path implementation and is reported separately as a historical control. It does not participate in ranking or held-out scores.

For every noun, the experiment calls the installed bounded path primitive with the installed SOP WordNet policy. A completed probe exposes the endpoints of the terminal predicate through its published edges. Unavailable, incomplete, and truncated traversals cannot satisfy either class guard. The search considers a list of exact positive names and, for every terminal class observed during development, two guards. One accepts any matching terminal and the other requires every terminal to match. It ranks only candidates consistent with all development labels, by the number of stored noun or class keys. The quantifier and graph policy are fixed prior costs. Holdout queries happen after ranking, and tied candidates must agree before deciding a label.

| Candidate | Development | Held-out | Stored keys |
| --- | --- | --- | --- |
| Exact positive labels | 6/6 | 6/11 | 2 |
| Any terminal is a person class | 5/6 | 10/11 | 1 |
| Every terminal is a person class | 6/6 | 11/11 | 1 |

The learner selected the every-terminal guard. Exact memorization missed all five new positive nouns. The any-terminal guard admitted the mixed-sense “coach” in development and “guide” in held-out evaluation. Even without a unanimous role, “pilot” or “guide” can refer to a person in disambiguating context. Their labels concern eligibility without that context. A missing path, as observed for “bookcartwright”, supplies no class and is distinct from a complete ambiguous path.

The experiment compares a deliberately small hypothesis class against an authored lexical panel. The result supports compression and transfer for those examples. It cannot establish a general theory of sense selection, noun coverage, or end-to-end story quality.

## Verification through the installed binder

The program serializes the unique universal winner as this SOP declaration.

    @learned.path_role ground.path_role policy=lexical.wordnet_noun_class terminal="urn:wordnet:3.1:lexname:noun.person" domain=named_character

It validates the declaration with the production schema and runs the installed role-evidence rules against the original published holdout edges. The emitted declaration is the only role mapping supplied to those rules. The binder makes the same decision on all 11 held-out nouns. A separate named circuit binds Mara as a geologist and points directly to the path result that licenses the role.

Only the terminal class key is learned. The path policy, destination domain, and installed binder's unanimity requirement are supplied. An existential winner or unresolved tie would produce no SOP declaration.
