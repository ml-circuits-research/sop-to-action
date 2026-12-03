# A4 native planning refinement

This input-first suite freezes 108 actual A3 handoffs from the library's [A3 continuity suite](../goal-continuity/README.md) and 14 separately reported controlled handoffs backed by the pinned local browser SQLite pack. Each Markdown Request is a typed A3 result with semantic and native-grammar evidence. There are no original prompt fields or official answers. The Result states the refinement and non-authorization contract. It does not prescribe generated wire IDs, ordering, or a model answer.

The official handoffs preserve source fixture hashes and A3 circuit identities. The independent oracle checks existing A3 evidence and dependencies, one refinement per obligation, open-state diagnostics, scoped provisional members, and the exact subject, predicate, release, scope, request, and receipt joins for any declared read step. Each read also needs the goal's unique matrix value demand and must describe candidate evidence. Missing and unlicensed inputs stay distinct. The adversarial tests reject invented methods, authority, altered predicates, wrong-scope edge evidence, and activated composite members. They accept equivalent A4 addresses and ordering and accept an independently renamed and reordered valid A3 handoff with a positive read.

| Cohort | Turns | A3 obligations | A4 refined | A4 pending | Provisional subgoals | Declarative read steps | Observed edge joins |
|---|---:|---:|---:|---:|---:|---:|---:|
| Official A3 sample | 108 | 193 | 0 | 193 | 47 | 0 | 0 |
| SQLite controls | 14 | 15 | 5 | 10 | 0 | 5 | 8 |

The official sample includes 12 unlicensed and 10 missing-syntax inputs. It was generated without a knowledge store and provides no positive read observations. The separate controls test observed capital, currency, authorship, and language properties from the installed Wikidata release. They include a single owner with four observed property values and a mixed case where one observation is supported and another obligation stays pending. Other controls cover multiple possible owners, an ambiguous label, an identified owner without an edge, the same alias resolver with edges withheld, an open dependency, and reason, quantity, and polar questions that have matching graph evidence without a matrix value demand. The control syntax is hand-authored. A2 evidence and A3 wires are produced by the actual libraries and SQLite data rather than written as expected outputs.

From the repository root:

```sh
node libs/planning/eval/plan-refinement/run.mjs
node libs/planning/eval/plan-refinement/run.mjs --verify-chain --verify-sqlite > /tmp/a4-refinement.json
cmp /tmp/a4-refinement.json libs/planning/eval/plan-refinement/receipt-v2.json
node --test libs/planning/eval/plan-refinement/run.test.mjs
```

The first command runs only the A4 API over frozen handoffs. Chain verification separately reconstructs official handoffs from their checked-in A3 input fixtures. SQLite verification checks the installed pack digest and regenerates the controlled A2→A3 evidence before verifying A4 again. To regenerate all 122 Markdown inputs from those sources, run `node libs/planning/eval/plan-refinement/prepare.mjs --write`.

For an independent plausibility check, run `node libs/planning/eval/plan-refinement/review.mjs` after the deterministic gates. It reuses the nine checked-in [panel identities](review-panel.json) and writes a private packet and a separate private selection key. The packet contains case-masked A3 inputs and A4 additions with all reachable references preserved. It includes both positive observations and pending controls, and carries no publisher tags, source fixture identities, or original prompts.

### Masked plausibility review

After the deterministic gates, a Sol reviewer inspected nine masked handoffs (four official and five SQLite controls). The packet digest was `8b86dd2df415308bb2833a7a55ad4e36be8d4a1435a7f4f8dc12486b6612d896`. The reviewer received only the packet. The cases were chosen to exercise distinct dispositions, so the counts describe this panel.

| Cases | Assessment | Observation |
| --- | --- | --- |
| Q01, Q03, Q04, Q06, Q09 | Adequate | Preserved competing format targets, missing syntax, an open assessment, missing value demand and an unlicensed goal respectively. |
| Q02, Q08 | Adequate | Preserved scoped candidate evidence in a mixed turn and all four observed graph edges in a multi-value turn. |
| Q05 | Partial | Both candidate owners had supporting observations. A generic evidence blocker made the outstanding owner selection less clear. |
| Q07 | Partial | Both composite members stayed pending. One member's qualifier was recoverable through its parent but omitted from the provisional member. |

Seven cases were adequate and two partial. The reviewer marked zero misleading or indeterminate. This evaluates the A3-to-A4 handoff, including whether a pending decision is explained. It does not measure the ability to complete the underlying request.

The historical panel and its judgments remain tied to the original [receipt](receipt.json). The independent oracle now checks that a fully supported tie cites both observed owners, stays pending, and does not add a missing-evidence diagnosis. It also checks that a provisional member carries its recoverable native qualifier only when the relation is supported by the A3 obligation and its nominal owner is unique. Wrong-member and unrelated qualifier injections fail the gate. The [updated receipt](receipt-v2.json) and regenerated packet use the same fixture and panel identities. The nine masked A3 inputs and their order are byte-identical. Only Q05 and Q07 changed on output.

A second Sol reviewer saw only the updated packet (SHA-256 `e71e5ef8822dcfd54c3d019a0848626dbe7755fe68fa451b67abd35abed00d80`). That reviewer rated Q01–Q03 and Q05–Q09 adequate. Q05 now cites both supported owners, and Q07 carries the native qualifier to its member. Q04 was partial because its evidence blocker cited the scope and left the ambiguous-label receipt indirect. Both reviewers inspected the same unchanged Q04 output and differed on the adequacy of that explanation. The second panel yielded eight adequate, one partial, zero misleading and zero indeterminate. Its results measure explanations on the fixed panel. The number of refined obligations stayed the same.
