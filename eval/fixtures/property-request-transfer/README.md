# Directed property request transfer

The 22 English cases were frozen before recording BrainVSS. They independently test direct, dative, and modal requests for a single property of a named entity. Eight neighboring controls vary the addressee, quotation, negation, number of entities, time qualification, property modifier, or artifact goal. Missing and conflicting evidence are predeclared positive retrieval tests with different expected dispositions.

The runner uses the public synthesizer and a controlled in-memory graph. The evidence includes decoy subjects and predicates. It checks grammatical roles directly from the referenced clause and ownership relation, then follows the grounded label, graph predicate, exact invocation, execution receipt, sourced edge, and selected reply. Scores apply to this controlled graph and its stated negative controls.

```sh
node eval/fixtures/property-request-transfer/run.mjs
node eval/fixtures/property-request-transfer/run.mjs --runtime-dir .cache/baseline/sop-to-action
```

The same saved reader snapshot drives both runtimes and binds the ordered prompts to the corpus digest. Use `--record` only to deliberately replace that snapshot with a new live recording. For a cold baseline checkout, make the same installed `soplang-nlu` schema available as a sibling checkout or read-only symlink.

| Runtime | Direct | Dative | Modal | All requests | Negative controls |
| --- | ---: | ---: | ---: | ---: | ---: |
| Baseline `417d5c2` | 0/5 | 0/5 | 0/4 | 0/14 | 8/8 |
| Directed property requests | 4/5 | 5/5 | 4/4 | 13/14 | 8/8 |
| Shared relation-noun ports | 5/5 | 5/5 | 4/4 | 14/14 | 8/8 |

All 22 BrainVSS entries were scorable in both runs. The first directed-property strategy delivered eleven verified facts, one correct missing result, and one correct ambiguity. The shared relation-noun ports recovered the remaining direct request, “Provide the currency of Laos,” with one sourced lookup and a verified reply. The original eight controls still passed.
