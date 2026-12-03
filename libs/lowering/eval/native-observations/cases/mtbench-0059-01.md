# A5 native observation lowering

A4 input identity: {"kind":"official","a4Fixture":"mtbench-0059-01.md","a4FixtureDigest":"e4878c4439228140e6aece68a96ffcd20cecc075942cc32abfee840275fbf660","a4CircuitDigest":"e507774068e3d7203e6b520f2ab23053c25ef0802c71f91ac2c37dada6e8baef","pool":"mtbench"}

Native benchmark adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

## Request

```sop
@official.current dialogue.current position=1 speaker=user
@syntax.turn.1 turn.syntax_input
@gr.cc4bcda74d1075e5a80bc024 sem.interpretation_outcome turn=$syntax.turn.1 status=missing_syntax
@gr.58d60b5e7f0eb9b1b8d7b516 plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.cc4bcda74d1075e5a80bc024 status=missing_syntax
@gr.5f601f9dafed006d22b05420 plan.refinement_receipt preservation=$gr.58d60b5e7f0eb9b1b8d7b516 turn=$syntax.turn.1 status=missing_syntax
```

## Result

Preserve the original refinement and pending dispositions. Lower supported observed relation reads to pure local candidate-evidence invocations with exact native witnesses and a scoped destination. The projection creates no executed operation, result value, answer, or authorization.
