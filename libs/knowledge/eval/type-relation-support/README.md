# Type-based relation lookup hints

The pilot ranks predicates worth looking up for an exact typed graph term. It reads the index through a borrowed SQLite connection and performs no writes. The SOP catalog supplies the edge sources, direct membership predicates, exclusions, support thresholds and lookup budgets. Each `kb.type_relation_support` records the source-local type and predicate, distinct supporting peers, eligible peers, support fraction in basis points, graph release digest, cohort digest and a supporting source assertion ID. Each `kb.relation_lookup_candidate` cites that metawire and the target's own membership assertion. It has no object slot.

```js
import { DatabaseSync } from 'node:sqlite';
import { createTypeRelationSupport, relationSupportCatalog }
  from './libs/knowledge/src/type-relation-support.mjs';

const db = new DatabaseSync('knowledge/data/browser.sqlite', { readOnly: true });
try {
  const [policy] = relationSupportCatalog();
  const { candidates, supports } = createTypeRelationSupport(db, policy)
    .suggest('http://www.wikidata.org/entity/Q192860');
  console.log(candidates, supports);
} finally {
  db.close();
}
```

The direct P31, P279, IsA and hypernym cohorts are separate. A property must appear on at least three distinct peers and at least 15% of the admitted cohort. The pilot declines oversized cohorts and high-degree terms. The live target and any supplied held-out terms stay outside training. Candidate predicates already visible in that source are suppressed. The catalog pairs each ordered `rank_field` with a `rank_direction` sign. The installed order prefers empirical support fraction, then support count, with lexical tie-breaks. For a predicate supported by several types, that order also selects its cited type. The fraction describes observed graph coverage. Its denominator reflects incomplete graph sampling.

| Membership proof | Edges | Subjects | Type targets | Cohorts in benchmark size range | Predicate kinds in source |
| --- | ---: | ---: | ---: | ---: | ---: |
| Wikidata P31 | 142,616 | 134,288 | 3,307 | 703 | 650 |
| Wikidata P279 | 13,084 | 10,596 | 4,670 | 245 | 650 |
| ConceptNet IsA | 76,817 | 68,826 | 26,946 | 1,129 | 47 |
| WordNet hypernym | 89,172 | 87,677 | 20,017 | 2,052 | 30 |

The benchmark selects up to 24 bounded type cohorts per source by stable IRI hash. From each cohort it selects a unique subject with a recorded eligible property and holds out one such predicate. Every test subject is excluded from all training in that arm. Type memberships and other observed properties stay visible. The numerical score is recovery of the one masked predicate. Other candidates remain unconfirmed by this test. The source-frequency comparison ranks distinct supporting subjects with the same test subjects excluded.

| Membership proof | Held-out subjects | SQL with hints | SQL Hit@3 | Frequency Hit@3 | Signature with hints | Signature Hit@3 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Wikidata P31 | 24 | 24 | 22 | 11 | 24 | 18 |
| Wikidata P279 | 24 | 19 | 12 | 6 | 24 | 15 |
| ConceptNet IsA | 9 | 1 | 0 | 6 | 9 | 5 |
| WordNet hypernym | 23 | 9 | 8 | 5 | 23 | 15 |

The separate signature arm uses 256-dimensional bipolar vectors. It binds type and predicate roles by componentwise multiplication, bundles each subject's supported features, and builds a unit prototype per predicate. The prototype excludes its own predicate feature from each contributing peer. Each held-out query hides the same predicate, suppresses visible predicates and ranks by cosine score. The arm abstains on types absent from training. It is an exploratory retrieval comparison in the evaluator.

Across the four arms, SQL emitted 95 candidate slots and recovered the hidden predicate in 42. Signature scoring emitted 231 candidate slots and recovered 53. These counts imply observed masked-hit fractions of 44% and 23% among emitted slots. Because each subject has only one masked property, this is an observed precision proxy. The synthetic tests exercise known negatives, including cross-source evidence, multivalued duplicate weighting, untyped inputs and unsupported types. Both arms emitted zero visible duplicates and zero candidates on their respective untyped or unseen-type controls.

A local timed run took about 16 seconds for the full audit. Median SQL lookup and provenance construction took 0.66–1.79 ms per case across sources, with a 30.64 ms maximum. Offline signature preparation took 26–142 ms per source, including SQL feature collection. Median signature scoring took 0.04–0.69 ms once features were loaded, with a 1.64 ms maximum. The scoring numbers exclude feature extraction and source verification.

The prototype supports bounded Wikidata relation search. WordNet and P279 show more coverage from the signature arm, with more unconfirmed hints per recovered predicate. ConceptNet direct IsA often points to small or sparse cohorts with few other admitted relations. This panel supports using those weaker signatures as exploration leads and using a source lookup before construction of an answer. It tests retrieval of stored predicates within one release.

```sh
node --test libs/knowledge/test/type-relation-support.test.mjs
node libs/knowledge/eval/type-relation-support/run.mjs | diff -u libs/knowledge/eval/type-relation-support/receipt.json -
node libs/knowledge/eval/type-relation-support/run.mjs --timings
```

Use `--path` for an archived copy of the pinned browser pack. [SOP policy](../../../../knowledge/stages/type-relation-support/catalog.sop) · [Wire schema](../../../../knowledge/schema/data/type-relation-support.sop) · [Replay receipt](receipt.json)
