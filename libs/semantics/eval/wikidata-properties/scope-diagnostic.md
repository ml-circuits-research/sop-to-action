# Native scope of lexical property hits

The indexed catalog matched 169 typed nominal sites across 148 of 2,159 captured turns. The diagnostic inspects current native wires and A2 licensed goals with their scoped information demands. It replays the existing property projector and compares one test-only structural alternative. It uses no source prose, A1, answer output, or external service.

```sh
node libs/semantics/eval/wikidata-properties/scope-diagnostic.mjs
node --test libs/semantics/eval/wikidata-properties/scope-diagnostic.test.mjs
```

The [receipt](scope-diagnostic-receipt.json) records frozen corpus and SQLite pins, counts by pool, and the typed fields at the small set of demand and scope witnesses. Pass `--details` to list the furthest category for every lexical-hit turn. Each turn occupies one row in the table, even when more than one of its nominals matches.

| Furthest typed evidence on the turn | Turns |
| --- | ---: |
| No licensed goal | 29 |
| Hit outside the direct subject or complement of a licensed goal | 104 |
| Direct goal port, without a same-clause matrix information demand | 5 |
| Direct goal port with a matrix demand, without an outgoing nominal relation | 7 |
| Direct goal port with a matrix demand and nominal relation, without a supported scope | 1 |
| Existing scope or scoped candidate | 2 |

The audit counted 118 off-port nominal sites in turns with goals. Of those, 63 had no forward nominal path from the goal, 40 were in other clause ports, 10 were attached to a nominal in a direct goal port, and five were under a goal-clause oblique. None of the 118 was itself the owner of a typed information demand. These are structural categories. They identify missing evidence for a property read without labeling the original speaker's intent.

The only linked matrix-demand case outside the existing scope had a selection demand, comparative modification and a native `for` relation. The graph offers no basis for treating that relation as property ownership. Two other selection cases use the matching noun as the subject of an action predicate and have no owner relation. Other value cases include classification or naming shapes and nominal heads with no attached owner. A same-clause value demand alone cannot distinguish these from a property retrieval.

## Copular diagnostic

The test-only SOP looks for a nominal that is both the lexical property and the owner of an A2 matrix `value` demand at its dependent slot. It then checks that an interrogative copular clause has one nominal at each port and assigns the opposite nominal as a potential owner. A stricter arm allows a bare owner or a definite determiner, with no outgoing qualifier relation.

The loose arm found one case in 148 turns. The property nominal is `color`; the opposite nominal has head `grass` and dependent `fresh`. The guarded arm admitted zero. Dropping that dependent would broaden the subject description without evidence. The focused controls show the diagnostic accepts a clean same-nominal value question, rejects selection and a noncopular predicate, and keeps a shared property port from supplying a witness. Production still makes no request for the new shape.

There is no repeated family that supports an additional authorized read on this cohort. A next targeted evaluation can test the copular construction on captured factual property questions and check that entity binding preserves restrictive owner qualifiers. The lexical count alone gives no evidence that widening the route would answer more questions.
