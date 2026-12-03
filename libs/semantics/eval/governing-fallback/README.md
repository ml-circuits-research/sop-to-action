# Governing fallback API evaluation

Run `node libs/semantics/eval/governing-fallback/run.mjs` from the repository root. The gate reuses the frozen natural-dialogue pack and the isolated governing-goal provenance auditor. It calls `interpretSemanticGoals` with its canonical default and with `strategy: 'governing-fallback'` on the same reader circuit.

Every public result must carry the original turn and reader wires, a single common interpretation outcome, and the corresponding `sem.request_goal` inventory. Each goal slice must exactly cover the reachable references, and every reachable historical message must precede the current user turn. On canonical abstentions, the gate independently runs the isolated governing candidate. Each recovery must wrap that exact candidate and retain its verified closure. The remaining turns must return the canonical wire inventory, outcome, roots, and slices identically. Projection digests use the same method as the [canonical interpretation receipt](../interpret-goals/receipt.json).

## Frozen replay results

| Pool | Turns | Canonical roots | Fallback roots | Recovered turns | Identical turns |
| --- | ---: | ---: | ---: | ---: | ---: |
| Fixed | 340 | 72 | 75 | 3 | 337 |
| WildBench | 16 | 0 | 0 | 0 | 16 |
| WildChat | 1,002 | 142 | 158 | 16 | 986 |
| Combined | 1,358 | 214 | 233 | 19 | 1,339 |

All 631 conversations passed. The canonical digest matched the earlier frozen receipt. Every recovered root retained its isolated governing evidence, and the replay found zero dangling or future goal references. These checks establish API parity and provenance. The [isolated review](../governing-goals/review-sol.json) documents semantic fidelity limitations in the screened changed turns. [Aggregate receipt](receipt.json)
