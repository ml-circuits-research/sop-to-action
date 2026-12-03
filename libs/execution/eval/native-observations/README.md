# Native observation execution evaluation

The 122 input-first Markdown cases freeze A5 handoffs from the published native lowering cohort. The official subset has 36 turns each from ARC, IFEval and MT-Bench. The 14 authored controls include observations captured from pinned SQLite, withheld evidence, unresolved ownership and mixed dispositions. The fixtures contain typed circuits and source digests. They contain no raw prompts, expected answer prose, or output gold.

Run from the repository root.

```sh
node libs/execution/eval/native-observations/run.mjs
node --test libs/execution/eval/native-observations/oracle.test.mjs
node libs/execution/eval/native-observations/run.mjs --verify-source
```

The offline gate uses only frozen A5 inputs. It checks the upstream handoff, then verifies each A6 value against the incoming descriptor and captured edge. It checks the exact subject, predicate, object, source, source identifier, edge-specific evidence and scoped destination. It preserves all upstream wires and checks disposition ownership, including pending goals. It rejects dropped values, invented witnesses, additional action or answer wires, and reassignment to another goal. Every case runs twice from its original A5 input and must produce identical output. This checks deterministic retries from the same stage input. The focused tests also exercise alpha-renamed and reordered inputs and outputs.

The source-backed gate additionally replays A5 from the published A4 handoffs. Neither run invokes A1, chat, external tools or a network. To regenerate the Markdown handoffs from the pinned source, run `node libs/execution/eval/native-observations/prepare.mjs --write`.

The optional `--packet` mode runs the source-backed and focused gates first, then writes a bounded six-case packet and separate digest-bound key to the ignored `private/` directory.

## Results

| Cohort | Turns | Pending turns | No licensed goal | Missing syntax | Mixed | Projected turns | Values |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Official | 108 | 86 | 12 | 10 | 0 | 0 | 0 |
| SQLite controls | 14 | 9 | 0 | 0 | 1 | 4 | 8 |

The official cases preserve all 193 pending dispositions and provide no positive projection coverage. The SQLite controls preserve ten pending dispositions and project five descriptors into candidate evidence. One descriptor preserves all four of its captured values. The focused controls also exercise incomplete bindings and unsupported operations. Both produce no observation. See [receipt.json](receipt.json) for per-pool counts and source pins.

### Masked execution review

A Sol reviewer saw six masked pairs after the deterministic gates, packet SHA-256 `c889d7e33a17a066b78aa814a5c7587197607b327f25f05afc71784a3a8f83b7`. All six were adequate for the local execution duty. E01 returned the single captured value with its original edge, source and destination. E04 also preserved the separate pending action. E05 returned all four observed values with their individual edge and source row identities. E02, E03 and E06 preserved the unlicensed, missing-syntax and missing-demand dispositions respectively. This measures execution fidelity only.
