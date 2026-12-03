# Native relation evidence gate

From the repository root, run:

```sh
node libs/semantics/eval/native-relation-evidence/run.mjs > /tmp/native-relation-evidence.json
cmp /tmp/native-relation-evidence.json libs/semantics/eval/native-relation-evidence/receipt.json
```

The runner uses the [checksummed native dialogue archive](../natural-dialogues/README.md) for 631 distinct conversations. The sessions consume saved native user SOP with consecutive user-reading positions and a typed user speaker. Each arm uses its own conversation history. The receipt binds the native archive and installed SQLite pack by checksum.

The experimental arm reads installed `knowledge/data/browser.sqlite`. The no-edge control uses the same alias resolver and exposes an empty graph edge set. A third arm uses the ordinary native session without a knowledge store. The gate checks that all three arms preserve root and outcome wires, and that the two knowledge arms preserve native scopes and requests. Each knowledge arm is replayed with its independently reconstructed prior frames. The gate checks native ownership, request and receipt linkage, exact edge subject, predicate and release joins, assessment status, and per-goal evidence closure.

| Pool | Conversations | Turns | Eligible scopes | Direct requests | Historical requests | Supported | Tied | Open |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Fixed | 27 | 340 | 1 | 1 | 0 | 0 | 0 | 1 |
| WildBench | 10 | 16 | 0 | 0 | 0 | 0 | 0 | 0 |
| WildChat | 594 | 1,002 | 0 | 0 | 0 | 0 | 0 | 0 |
| Total | 631 | 1,358 | 1 | 1 | 0 | 0 | 0 | 1 |

The sole scope was open because the direct label had multiple in-namespace matches. Neither knowledge arm returned an edge, so the natural run establishes abstention and replay behavior in this case. It provides no positive join observations. The focused memory and installed-SQLite tests separately exercise positive joins, tied historical subjects, and invalid-edge rejection.

```sh
node --test libs/semantics/test/native-relation-evidence.test.mjs
```

## Native denominator

Four turns contained a native noun head from the existing relation lexicon. The fixed pool contributed one and WildChat contributed three. Each qualifying turn contained one matching noun head. Only the fixed occurrence was directly owned by a current goal's subject or complement slot, and it produced the sole scope.

Of the remaining three noun heads, two occurred on turns without a current goal and one was an argument of a non-goal clause. Their native relation shapes included one outgoing `of` link, one incoming link, and one outgoing link with another marker or no marker. There were no declared possessive dependents, explicit possessive relation markers or coordination members among the four occurrences. A possessive-owner experiment thus has zero opportunities on this frozen pack under the existing vocabulary. The single unowned `of` shape is an opportunity for a future goal-ownership study. Its eligibility would require independent ownership evidence.
