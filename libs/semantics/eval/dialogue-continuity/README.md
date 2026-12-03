# Dialogue continuity at the semantic boundary

This gate checks the next semantic circuit given the current saved syntax and the earlier attributed dialogue circuits. It runs source analysis as the semantic stage's required predecessor. It stops at `syntax_to_semantics` and uses the recorded syntax readings without calling an NLU reader, retrieval, planning, or response generation. The input bundle and original WildChat alignment are documented in [natural-dialogues](../natural-dialogues/OPENING-CONTROL.md).

```sh
node libs/semantics/eval/dialogue-continuity/run.mjs --controlled-only
node libs/semantics/eval/dialogue-continuity/run.mjs
node libs/semantics/eval/dialogue-continuity/run.mjs --baseline
node libs/semantics/eval/dialogue-continuity/run.mjs --original-wildchat --private-evidence
```

The controlled digest covers all user turns, optional assistant readings, and expected candidates, including their factual strings, speaker attribution, and source round. Cases hold the current syntax fixed across alternate user entities, alternate typed assistant entities, literal assistant text with no circuit, competing speakers, and a stale topic. Each case is rerun with its earlier prefix removed. The 40 controlled cases use the original roles. The optional roles used in the default natural run are exploratory.

The portable replay includes all 631 deduplicated recorded dialogues and their 1,358 user turns. It carries the historical Olivaw replies as attributed literals. The optional authentic replay reads original WildChat replies from the ignored local cache. Each arm reports its own denominator. Assistant text requires a typed reading before it can license a candidate. The portable pack contains user syntax only and the authentic cache supplies original assistant text only.

For each later turn the gate compares the full, ordered earlier message set, circuit ownership and stage identifiers to the current semantic input and verifies that these inputs are reachable from the semantic stage entry. The full and no-history runs retain the same user text, source analysis, and current semantics input. The comparison counts differences in published semantic wires separately from provenanced history candidates. For each history candidate it resolves the cited scoped output back to the owning previous circuit, checks the grammatical role and the exact source spans, and tests the current mention and candidate's resolution basis. A tentative candidate carries no verified binding.

The broad run reports source fidelity for checked fields on mentions, nominal phrases, supplied directives and answer obligations. A clean structural check provides evidence about those fields. It does not score the complete current user task. It also counts empty semantic outputs, missing syntax and any mechanical failures. Recorded queries may depend on material outside the prefix. Neither the gate nor its private review supplies facts to answer them.

With `--private-evidence`, deterministic selection produces a small local blind packet for later WildChat turns. The packet contains the current syntax, the next semantic circuit and enough of the recorded earlier sequence to assess the task. Candidates must pass the structural checks. A task-signal stratum includes a certified directive, response constraint or contextual candidate. A limited-output stratum includes only mechanically checked mention or nominal evidence and can still receive an inadequate task rating. The selection screens obvious identifying and sensitive text and limits the size of eligible prefixes. Selection hashes, review dispositions and counts can be published without the external transcripts. The private packets remain under ignored `.cache/dialogue-continuity/`, with owner-only permissions.

## Results

All 40 controlled cases passed. Removing earlier context changed 28 cases with an expected candidate, including 12 user-sourced and 16 typed assistant-sourced candidates. The other 12 preserved abstention. No controlled case yielded a mandatory contextual binding.

| Recorded input | Conversations | User turns | Later turns with exact prefix | Later turns with a history candidate removed by ablation |
| --- | ---: | ---: | ---: | ---: |
| Portable replay, original roles | 631 | 1,358 | 727 / 727 | 0 |
| Portable replay, extended roles | 631 | 1,358 | 727 / 727 | 1 |
| Authentic WildChat, extended roles | 83 | 218 | 135 / 135 | 0 |

The portable replay includes 366 singletons and 265 multi-turn dialogues. With extended roles, 626 later turns had structurally checked output without a history candidate, 91 emitted no independent semantic wire and 9 lacked current syntax. All 727 ablations used the same saved current reading. The single causal candidate came from an earlier user circuit in exploratory data inspected during development. It is evidence that the intervention changed the outgoing circuit. It cannot establish held-out natural reference accuracy.

In the authentic WildChat replay, 111 later turns had structurally checked output without a history candidate, 21 emitted no independent semantic wire and 3 lacked current syntax. All 135 earlier prefixes contained attributed user and original assistant text. Zero verified bindings and zero mechanical failures were observed in either arm. The authentic blind sample contains 8 turns from distinct conversations, of which 2 have a checked task signal and 6 have mechanically grounded limited output. The selected sample is a targeted diagnostic and cannot estimate the overall adequacy rate. See [the aggregate receipt](receipt.json) for exact counts and packet identity.

Independent Sol review of the recorded authentic packet found five coherent and three mixed outputs. Two outputs adequately expressed the task, four captured part of it, and two were inadequate. Both cases that needed earlier meaning omitted it. These are eight targeted follow-ups, one per conversation. The ratings apply to the frozen packet identified in the receipt. [Abstract judgments without source transcripts](original-review-sol.json)
