# A4 native planning refinement

A3 input identity: {"kind":"official","pool":"mtbench","a3Fixture":"mtbench-0048-02.md","a3FixtureDigest":"e3f8b7be9f29a7d7812cff10d284fe9b8b4ad214d26c080c502c9855b710052f","a3Digest":"1545d218ef03a7048ad315fa8a7ad30a84506ea90f66c2901b3832d35eb3ce6e"}

Native benchmark adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution and changes](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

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
```

## Result

Refine open A3 obligations only when the typed input licenses the method. Keep incomplete or ambiguous obligations pending, preserve original dependencies, and grant no authorization to execute or answer.
