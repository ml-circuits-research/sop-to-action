# A2 contextual gap audit

The audit replays the public A2 projection on 1,358 natural dialogue turns and 480 official turns, using the same four-frame window and browser SQLite release as the native chain. The natural capture has earlier user syntax. The official fixtures supply their own captured speakers and frame context. The receipt includes the frozen input and SQLite digests.

| Measure | Natural | Official |
| --- | ---: | ---: |
| Goals | 1,294 | 698 |
| Goals with earlier native syntax | 652 | 77 |
| Goals with an earlier eligible subject or complement nominal | 505 | 64 |
| Goals with open or alternative event roles | 44 | 9 |
| Unresolved event goals with earlier native syntax | 11 | 0 |
| Unresolved event goals with an earlier eligible nominal | 8 | 0 |
| Unresolved event goals with any same-goal participant option | 0 | 0 |
| Unresolved event goals with scoped SQLite proof | 0 | 0 |
| Participant sites, empty / sole option / competing | 26 / 15 / 22 | 11 / 2 / 2 |
| Participant sites with a historical option | 36 | 4 |
| Sites with SQLite proof tied to an option | 0 | 0 |

An earlier eligible nominal passes the installed independent-clause and grammatical-slot rules. Its presence is context availability. It leaves the current role's ownership, antecedent identity and relevance open. Across the 37 empty participant sites, 11 had some earlier syntax and none had an eligible earlier nominal. Adding a history preference would not supply a missing earlier mention.

Of 347 event role wires, 294 had supported grammatical ports, 24 were open and 29 retained alternatives. The 24 open roles lacked a direct complement (12), had a complement whose native wire was not a nominal (6), lacked the declared marked relation (3), or lacked a nominal in the required head class (3). All 29 alternative roles concerned direct-complement themes. Four advisory preference wires fired. Two official goal roots also retain the separate answer-option-material interpretation. The missing native argument or role premise must remain open when history offers no licensed connection.

The native property pass emitted one explicit-label request. Its SQLite receipt reported an ambiguous label. There were 27 record scopes and 43 unresolved record proofs, all with current-origin requests. No property or record request used an earlier participant option in this replay.

## Candidate strategy

Introduce a general SOP rule family for an owned marked reference port. The rule should require a current A2 goal, an explicit unambiguous A1 path from that goal's clause to its reference-form nominal, and a declared port and marker policy. It can then license the existing eligible-history projection to emit separate, same-goal antecedent hypotheses with their original frame, nominal, and native relation. The source and role remain provisional. A2 can preserve those hypotheses even without a source resolver. A later graph or record probe requires its own lexical and source policy as well as an already bound query.

The read-only [marked-port probe](context-site.sop) found five structural witnesses absent from the installed subject, complement and property-owner routes. One natural witness had eligible earlier context and no participant options anywhere on its own goal. None belonged to the 53 unresolved event goals. The test replaces the marker and reference form with fresh SOP declarations, removes either license, and checks that shared, ambiguous and sibling-only attachments cannot transfer. It exercises admission of a possible site. It does not assign an antecedent or simulate a new production A2 output.

For comparison, 16 direct known reference-form uses had no site under the installed copular exclusion. Eight had eligible earlier context. Existing typed demands were absent for ten, degree for four, reason for one and value for one. A separate opposite-port matrix selector probe licensed zero additional sites. This panel supplies no evidence to relax the copular exclusion or substitute history for a missing event port.

```sh
node --test libs/semantics/eval/next-context-audit/transfer.test.mjs
node libs/semantics/eval/next-context-audit/run.mjs | diff -u libs/semantics/eval/next-context-audit/receipt.json -
```

[Audited counts and source digests](receipt.json)
