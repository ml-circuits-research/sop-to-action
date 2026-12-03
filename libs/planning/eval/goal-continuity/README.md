# A3 native goal continuity

The suite contains 108 input-first Markdown cases, 36 each from MT-Bench, IFEval, and ARC-Challenge. Each Request is the actual typed A2 circuit produced from the checked-in current and earlier native benchmark circuits. It includes no separate natural-language prompt, assistant answer, official answer key, or raw source span. The source pointer and checksums identify the native fixture. Each case carries the source attribution and license.

The Result section states the continuity contract without prescribing exact new wires. The independent oracle verifies one open obligation per A2 goal, the same turn and native anchor, and the correct evidence and unresolved alternatives. It checks goal-specific scope and group membership, preserves missing and unlicensed outcomes, and rejects new action, method, execution, or answer authority. Equivalent ordering and A3 wire addresses are accepted. The focused tests deliberately vary addresses and order, remove possible targets, and inject unauthorized output.

Run from the repository root:

```sh
npm run eval:a3
node libs/planning/eval/goal-continuity/run.mjs --live-chain
node --test libs/planning/eval/goal-continuity/run.test.mjs
```

The first command evaluates the stored A2 inputs in the isolated A3 library. The live chain check independently reopens each official source fixture, verifies its native identity, runs A2 on its current and earlier native syntax, counts changes from the stored Request and verifies A3 against the actual in-memory A2 result. Neither mode opens an official raw-prompt cache or uses an LLM judge.

The selection is frozen at 108 cases and one turn per source conversation within each pool. To regenerate it from the working A2 strategy:

```sh
node libs/planning/eval/goal-continuity/prepare.mjs --write
```

The builder inspects all 480 official turns. It reserves available missing-syntax and no-licensed-goal cases, seeks coverage of distinct structural evidence types, and fills each pool to 36 using a coverage score and a fixed SHA-256 tie-break with seed `a3-native-continuity-v1`. It favors underrepresented observed features and categories. This is a bounded continuity sample; the counts do not estimate end-to-end benchmark performance. If a strategy change changes the selection, move the previous cases aside before intentionally freezing a new inventory.

The frozen [receipt](receipt.json) records 86 goal-containing cases, 12 unlicensed cases, and 10 cases with missing syntax. It checks 193 obligations, 70 unresolved groups, 31 composite roots, 64 gap records, three unresolved constraint alternatives, two owned constraints, two role alternatives, and the scoped information and participant evidence. The official turns used the ordinary A2 session without a knowledge store, so this sample has no knowledge-edge receipts.

## Private plausibility packet

After the deterministic checks, run:

```sh
node libs/planning/eval/goal-continuity/review.mjs
```

The runner replays the full chain and fixture tests, then selects nine bounded, distinct cases from the frozen suite. It includes empty and unlicensed outcomes, a constraint with several possible targets, an owned constraint, reference alternatives, a role alternative, composite cases, and a simple information demand. It bounds each case at 70 A2 wires and 28 A3 additions, balances pools when the requested shape permits, and uses a seeded hash for ties and display order. Each packet entry preserves the reachable evidence and uses case-local masked addresses. The private key records eligibility and source identities; only the separate packet is for review. No prompts or publisher labels are included in that packet.

### Independent circuit review

A Sol reviewer saw nine masked A2→A3 cases after the deterministic gates passed. Of the 108 fixtures, 102 met the compactness bounds. Selection covered empty input, unlicensed goals, competing constraint targets, participant alternatives, option-material uncertainty and composite goals. Packet SHA-256 `5acff192afeb7692e59ebf564b846ce27f2f80e0aa79fd10043896e91953012f`.

| Cases | Reviewer's stage judgment | Basis |
| --- | --- | --- |
| P01, P02 | Adequate | The manner demand, open participant, owned response restriction and unresolved attachments stayed with their goals. |
| P03, P04 | Adequate | The missing and unlicensed states stayed distinguishable, with no invented obligation. |
| P05, P06 | Adequate | The four possible constraint targets stayed open. The ambiguous option-material reading remained attached to its composite. |
| P07 | Adequate | Both goals, the dependency and the three antecedent options and their preferences survived. |
| P08, P09 | Adequate | Scope relations and open composite goals survived. Unattached clauses remain recoverable through a group reference rather than an explicit per-clause A3 gap. |

All nine were adequate for faithful transfer into planning. Two were adequate specifically because no actionable goal could be justified. The sample gives no estimate of end-to-end task success. [Separate persisted-session and SQLite evidence controls](../session-knowledge/README.md)

For a new A2 strategy, run `node libs/planning/eval/goal-continuity/run.mjs --live-chain --strategy syntax-only-unlinked`. This checks every A3 result against its actual incoming circuit, reports how many A2 inputs changed and compares their feature counts with the frozen suite. Exact historical replay with `--verify-chain` requires the A2 rules at commit `553d42b`. The addition of bound comparators subsequently changed two live A2 inputs. The 108 frozen A3 handoffs and their private review packet retain their historical identities.
