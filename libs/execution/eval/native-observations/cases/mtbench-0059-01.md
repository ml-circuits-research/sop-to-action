# A6 native observations

A5 input identity: {"kind":"official","a5Fixture":"mtbench-0059-01.md","a5FixtureDigest":"160a7933a3dcca760a36d981cade97fce7bf351b83130302c260a29374fa5336","a5CircuitDigest":"0714ca22d80ab5818f2956fe0bda1b38246383221958e98ef9573f426ad899ef","pool":"mtbench"}

Native benchmark adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

## Request

```sop
@official.current dialogue.current position=1 speaker=user
@syntax.turn.1 turn.syntax_input
@gr.cc4bcda74d1075e5a80bc024 sem.interpretation_outcome turn=$syntax.turn.1 status=missing_syntax
@gr.58d60b5e7f0eb9b1b8d7b516 plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.cc4bcda74d1075e5a80bc024 status=missing_syntax
@gr.5f601f9dafed006d22b05420 plan.refinement_receipt preservation=$gr.58d60b5e7f0eb9b1b8d7b516 turn=$syntax.turn.1 status=missing_syntax
@gr.94aef7773c3e0de0f413a251 lower.lowering_receipt refinement=$gr.5f601f9dafed006d22b05420 turn=$syntax.turn.1 status=missing_syntax
```

## Result

Project the exact originally captured edge values to each local invocation’s candidate-evidence destination. Preserve pending and missing inputs. Report no final answer, external action, or new fact.
