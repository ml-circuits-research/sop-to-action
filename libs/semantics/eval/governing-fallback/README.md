# Governing fallback API evaluation

Run `node libs/semantics/eval/governing-fallback/run.mjs` from the repository root. The gate reuses the frozen natural-dialogue pack and the isolated governing-goal provenance auditor. It calls `interpretLegacySemanticGoals` with the explicitly selected `evidence-first` profile and with `strategy: 'governing-fallback'` on the same reader circuit.

Every public result must carry the original turn and reader wires, a single common interpretation outcome, and the corresponding `sem.request_goal` inventory. Each goal slice must exactly cover the reachable references, and every reachable historical message must precede the current user turn. On canonical abstentions, the gate independently runs the isolated governing candidate. Each recovery must wrap that exact candidate and retain its verified closure. The remaining turns must return the canonical wire inventory, outcome, roots, and slices identically. Projection digests use the same method as the [canonical interpretation receipt](../interpret-goals/receipt.json).

## Frozen replay results

| Pool | Turns | Canonical roots | Fallback roots | Recovered turns | Identical turns |
| --- | ---: | ---: | ---: | ---: | ---: |
| Fixed | 340 | 72 | 75 | 3 | 337 |
| WildBench | 16 | 0 | 0 | 0 | 16 |
| WildChat | 1,002 | 142 | 158 | 16 | 986 |
| Combined | 1,358 | 214 | 233 | 19 | 1,339 |

All 631 conversations passed. The canonical digest matched the earlier frozen receipt. Every recovered root retained its isolated governing evidence, and the replay found zero dangling or future goal references. These checks establish API parity and provenance. The [isolated review](../governing-goals/review-sol.json) documents semantic fidelity limitations in the screened changed turns. [Aggregate receipt](receipt.json)

## Argument evidence comparison

Run `node libs/semantics/eval/governing-fallback/run.mjs --argument-evidence` to pair the public `governing-arguments` strategy with `governing-fallback` on the same replay. The paired gate checks identical outcomes and root order, preserves all previous witnesses, and verifies every argument against a uniquely owning dependent clause and original lexical occurrences. A dependent links to each argument, and every argument reference points into the original reader circuit. Controlled examples exercise repeated text in separate grammatical roles, suppression when roles share one nominal address or an incoming relation competes for ownership, a forged cross-role span, and a forged back edge.

The report counts subject and complement attributions, exact head and modifier witnesses, directly traced subordinate spans, and dependents whose role remains unclassified. These measures describe explicit syntactic attribution and source provenance. Semantic fidelity is a separate review question.

Pass `--private-evidence` after `--argument-evidence` for an owner-only comparison packet after the full gate passes. Both views render the same retained syntax fields, including nominal heads and modifiers. Explicit owner-linked span hypotheses appear separately. The packet uses a separate local key and covers only screened enriched turns.

| Pool | Enriched turns | Subject attributions | Complement attributions | Subordinate spans traced before | Subordinate spans traced after |
| --- | ---: | ---: | ---: | ---: | ---: |
| Fixed | 2 | 0 | 2 | 3 of 7 | 6 of 7 |
| WildBench | 0 | 0 | 0 | 0 of 0 | 0 of 0 |
| WildChat | 13 | 2 | 13 | 25 of 72 | 55 of 72 |
| Combined | 15 | 2 | 15 | 28 of 79 | 61 of 79 |

The 17 attributions carry 17 exact head spans and 16 modifier spans. All 233 public roots and their outcome assignments retain their scope and order. All 21 subordinate roles remain unclassified. The paired gate found zero failures and reproduced the prior public fallback report. The optional screen selected two turns from distinct conversations for paired review. [Argument evidence receipt](arguments-receipt.json)

### Independent fidelity review

Sol rated both variants partial in both screened cases and found zero mismatches between stored offsets and the cited text. The reviewer slightly preferred argument enrichment in the first case because an explicit citation supported a complement already present in the grammar. The application context and ownership of a numerical constraint remained unclear. In the second case, the reviewer preferred enrichment because its citation distinguished two occurrences with the same spelling. The question's threshold and its relationship to a qualifier remained unresolved. Both preferences reflect more explicit provenance, with zero changes in semantic fidelity grades. [Scrubbed judgments](arguments-review-sol.json)
