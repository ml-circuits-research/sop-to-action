# Native A7 composition audit

This read-only replay runs the public A2–A7 stages on 1,358 natural and 480 official frozen native syntax turns. It counts template IDs, slot names, and typed source and blocker shapes. A reply shape is the multiset of selected template IDs, sections, and exact slot bindings. The receipt retains only aggregate counts and source digests. Exact reply-string counts are used to cross-check the previously published full-chain receipt.

| Evidence or realization shape | Count |
| --- | ---: |
| Sentences | 2,412 |
| Sentences sourced from a captured result | 42 |
| Turns with a captured result | 19 |
| No-goal or missing-syntax receipt sentences | 397 |
| Disposition sentences | 1,973 |
| Dispositions with zero interpolation slots | 1,180 |
| Dispositions interpolating only a verb | 793 |
| Generic pending questions with one same-clause matrix demand | 280 of 469 |
| Verb-only pending actions with one directly supported nominal and no participant site on that nominal | 236 of 793 |
| Dispositions with two or more provisional members | 110 |
| Same-obligation, same-label, same-relation record lists | 7 |

There are 381 distinct reply shapes. The three most common cover 864 turns. A7 selects a ranked CNL template using its source kind, execution status, primary blocker reason, refinement category, and available slots. It preserves the full blocker set, but ordinary pending-question templates use no slot and named-action templates use only the observed verb. A4 supplies capability gaps on 1,729 of the pending dispositions. Of these, 726 cite a typed demand or event-role parameter. The generic reply often follows from absent execution evidence. Source-local enrichment can make the pending scope legible.

The demand-specific pending template joins the A4 preparation and current A3 matrix demand through the exact A5/A6 disposition, turn, obligation and clause. Its slot cites those preparations and the input owner and scope. SOP rules check that the owner occupies the actual clause modifier, nominal port, or unambiguous oblique attachment. The CNL catalog supplies the wording for each demand kind. Competing matrix candidates, nested-only demands, or a missing label lead to the ordinary pending explanation for that scope. The controls replace the wording with an unseen authored value, remove it, and present mismatched owner evidence. The optional repetition policy groups equal demand slots while retaining every individual sentence. A future named-action extension can cite a direct role port and the native nominal it binds. The 236 action cases are an upper bound before role, output-restriction, and reference-form checks.

Existing opt-in composition affected 111 turns, grouping 246 source sentences into 115 count summaries and removing 131 extra renderings. Seventeen groups shared template and slot bindings while their full blocker inventories differed. Keeping the complete set of blocker reason identities in the grouping key would preserve this distinction. Splitting those groups entirely would leave 112 of the 131 reductions. The group should continue to refer to each original sentence and obligation. Compound activation can separately show the count of provisional members while retaining their open status and shared blockers. A record list can group candidates by same obligation, label and relation, with every value and source kept individually attributed.

The replay evaluates both arms over the same A6 circuit. The baseline passes an empty `demandCatalog` to A7 and matches the previously published full-chain receipt. The enriched arm leaves the installed SOP labels active and checks the complete A6 prefix, source sentence count, obligations, blockers and pending status. Run it from the repository root. Use `--sqlite-path` for an archived copy of the pinned browser pack.

The current chain produced 412 A4 information preparations. A7 used 280 for pending-demand wording in 270 turns. The remaining preparations had other execution dispositions or blocker reasons. The enriched slots cite 212 nominal owners and 68 clause owners. Distinct replies rose from 238 to 259 on the natural turns and from 175 to 192 on the official turns. The two arms each retain 2,412 sentences and 42 result-sourced sentences. These counts describe wording coverage and structural provenance.

```sh
node libs/realization/eval/next-composition-audit/run.mjs | diff -u libs/realization/eval/next-composition-audit/receipt.json -
node --test libs/realization/test/*.test.mjs
```
