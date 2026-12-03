# Native observation lowering evaluation

The 122 input-first Markdown cases freeze public A4 refinement circuits. The 108 official cases comprise 36 turns each from ARC, IFEval and MT-Bench. The 14 authored controls preserve A4 handoffs backed by the pinned SQLite pack. Each case identifies its A4 fixture and circuit by digest and states the lowering contract. The A5 gate reads typed circuits and requires no A1, original prompts, network access, or store.

Run from the repository root.

```sh
node libs/lowering/eval/native-observations/run.mjs
node --test libs/lowering/eval/native-observations/oracle.test.mjs
node libs/lowering/eval/native-observations/run.mjs --verify-source
```

The first command independently checks each frozen A4 input and runs the public A5 lowering API against it. The focused tests check renamed and reordered IDs, cross-owner evidence, missing and invented arguments, lost multivalue evidence, pending promotion, and execution or result injection. The source-backed gate additionally replays the public A4 handoff from the pinned upstream cases, including the SQLite-backed controls, and compares it with the frozen circuits. Its JSON output reproduces [receipt.json](receipt.json). The offline gate reports the same counts and sets `sourceVerified` to false.

`node libs/lowering/eval/native-observations/prepare.mjs --write` rebuilds the frozen case files. `node libs/lowering/eval/native-observations/run.mjs --packet` runs the source-backed gate and focused tests before writing a bounded, six-case masked packet with a separate digest-bound key to the ignored `private/` directory.

## Results

| Cohort | Turns | Pending | No licensed goal | Missing syntax | Mixed | Lowered | Invocation descriptors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Official | 108 | 86 | 12 | 10 | 0 | 0 | 0 |
| SQLite controls | 14 | 9 | 0 | 0 | 1 | 4 | 5 |

The official cases preserve all 193 pending dispositions. The SQLite controls preserve 10 pending dispositions and lower five observed relation reads as pure local invocation descriptors. The oracle checks exact subject and predicate arguments, four typed arguments and one scoped candidate-evidence destination per invocation, and eight value-edge joins, including all four values in the multivalue invocation. The positive evidence comes from the controlled cases. The official cases exercise unresolved handoffs and provide no positive lowering coverage. No descriptor is executed during evaluation.

### Masked lowering review

A Sol reviewer inspected six masked pairs after the symbolic checks. The packet SHA-256 was `40dfd4889fe4f7aeb69884410bfc6b67831bc5565d6b1a2b2bba06c5501d4315`. All six were adequate for fidelity to the supplied A4 circuit. L01 and L02 preserved the single-value and four-value evidence inventories and their destinations. L03 retained a missing value demand, L04 an unlicensed goal, and L06 unresolved composite activation. L05 described exactly one local read and kept the independent action pending. The review measures the lowering boundary. Each described invocation still requires an executor before a result exists.
