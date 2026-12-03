# A6 native observations

A5 input identity: {"kind":"official","a5Fixture":"mtbench-0048-02.md","a5FixtureDigest":"d0bb55249c378ac790066ed1980d8cdd8d70909cbbef2cf6c8814ea3ea645daa","a5CircuitDigest":"eef01f91339efa58c9934c209a042c2b84a79f4f71149c4fd1a042575257b84f","pool":"mtbench"}

Native benchmark adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

## Request

```sop
@x0 syntax.nominal head="What"
@x1 syntax.relation marker="if" from=$x8 to=$x3
@x2 syntax.nominal dependent="the" head="problem"
@x3 syntax.clause form=declarative verb="changed" subject=$x2
@x4 syntax.relation marker="from" from=$x3 to=$x5
@x5 syntax.nominal dependent="a" dependent="binary" head="tree"
@x6 syntax.relation marker="to" from=$x3 to=$x7
@x7 syntax.nominal dependent="a" dependent="ternary" head="tree"
@x8 syntax.clause form=fragment complement=$x0
@official.current dialogue.current position=2 speaker=user
@syntax.turn.1 turn.syntax_input
@gr.797668ef8093454da0e06d41 sem.interpretation_outcome turn=$syntax.turn.1 status=no_licensed_goal syntax=$x0 syntax=$x1 syntax=$x2 syntax=$x3 syntax=$x4 syntax=$x5 syntax=$x6 syntax=$x7 syntax=$x8 clause=$x3 clause=$x8 reason=no_independent_request_form
@gr.e3cd0884619b390b1bc12da2 plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.797668ef8093454da0e06d41 status=no_licensed_goal reason=no_independent_request_form
@gr.61c7df6c21e34f3e6bc56096 plan.refinement_receipt preservation=$gr.e3cd0884619b390b1bc12da2 turn=$syntax.turn.1 status=no_licensed_goal
@gr.bcbe60a1452a7c4da839e395 lower.lowering_receipt refinement=$gr.61c7df6c21e34f3e6bc56096 turn=$syntax.turn.1 status=no_licensed_goal
```

## Result

Project the exact originally captured edge values to each local invocation’s candidate-evidence destination. Preserve pending and missing inputs. Report no final answer, external action, or new fact.
