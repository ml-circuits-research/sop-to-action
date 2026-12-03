# Native A4 and A5 capability gaps

Run `node libs/evaluation/eval/native-chain/run.mjs --capability-gaps` from the repository root to reproduce [the inventory](capability-gaps.json). The audit uses the official and natural syntax panels and the installed native chain. For every turn it reconciles the A4 gap wires against the actual method blockers. It reruns A5 with an empty signature catalog on the identical A4 circuit.

| Panel | Turns | A4 method gaps | Turns with A4 gaps | Installed A5 signature gaps | A5 signature gaps with catalog withheld |
|---|---:|---:|---:|---:|---:|
| Natural | 1,358 | 1,111 | 889 | 0 | 17 |
| Official | 480 | 618 | 383 | 0 | 2 |
| Total | 1,838 | 1,729 | 1,272 | 0 | 19 |

Of the 1,729 method gaps, 1,064 belong to action obligations and 665 to information questions. Method availability was the sole recorded blocker for 1,262 obligations. The remaining 467 carry additional blockers. The gap is a diagnosis of the current refinement premise. An eligible method would allow the stage to recheck the obligation, with its constraints and competing interpretations still in force. The diagnosis does not establish that a suitable method exists or that one change would solve an obligation.

The A4 wire links the original goal, obligation, candidate, refinement and method blocker. Available event or directive candidates and argument or demand evidence retain their original references. The A5 wire links an admitted step, its method, captured evidence and requested result role. A signature for that method would allow the stage to check its scoped argument bindings. Both wires are advisory and carry no execution authority.

The catalog-withheld run exposes 19 gaps for captured-record reads. The [lowering tests](../../../lowering/test/native-lowering.test.mjs) also withdraw the signature from a captured relation read and add a locally named SOP declaration for the same method. The gap becomes a local invocation on the same A4 handoff. The tests reject reports that change the admitted method or cite a different goal. The audit reports no stage errors.

The diagnostics cover missing eligible methods and missing exact local signatures. Other recorded blockers remain available as evidence. Inferring new facts, schema, rules, or preferences from arbitrary failed matches would require a separate proposal mechanism that identifies the exact unmet premise and independently verifies its effect on the same goal.

The gap rules read admitted stage evidence and never read their own outputs. The graph interpreter caps each projection at 2,000 firings and raises a `graph_firings` execution limit when exhausted. This bound applies to firings. Join evaluation has no separate wall-clock limit.
