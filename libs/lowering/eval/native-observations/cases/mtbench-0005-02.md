# A5 native observation lowering

A4 input identity: {"kind":"official","a4Fixture":"mtbench-0005-02.md","a4FixtureDigest":"b87d7071b96f45022ca8f680c621252c229daae47a54b7c6b732730be4d6e7c4","a4CircuitDigest":"cab270260e47e53841324636d3e536ffb9675bb32f04841aca85c4027799b62d","pool":"mtbench"}

Native benchmark adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

## Request

```sop
@x0 syntax.clause form=imperative verb="Revise" complement=$x1
@x1 syntax.nominal dependent="your" dependent="previous" head="response"
@x2 syntax.coordination conjunction="and" conjunct=$x0 conjunct=$x3
@x3 syntax.clause form=nonfinite verb="incorporate" complement=$x4
@x4 syntax.nominal dependent="an" head="allusion"
@x5 syntax.relation marker="to" from=$x3 to=$x6
@x6 syntax.nominal dependent="a" dependent="famous" head="work"
@x7 syntax.relation marker="of" from=$x6 to=$x9
@x8 syntax.nominal head="literature"
@x9 syntax.coordination conjunction="or" conjunct=$x8 conjunct=$x10
@x10 syntax.nominal dependent="historical" head="event"
@x11 syntax.relation attachment=ambiguous marker="in" from=$x3 to=$x12
@x12 syntax.nominal dependent="each" head="sentence"
@official.current dialogue.current position=2 speaker=user
@syntax.turn.1 turn.syntax_input
@gr.ad5bfc1eb30070247f00137c sem.coordinated_goal_candidate turn=$syntax.turn.1 current=$official.current coordination=$x2 request_form_clause=$x0 matrix_form_clause=$x0 scoped_clause=$x0 scoped_clause=$x3 status=partial illocution=unknown activation=unresolved
@gr.f9193b9987dc2570c1aa9426 sem.request_goal candidate=$gr.ad5bfc1eb30070247f00137c turn=$syntax.turn.1 coordination=$x2
@gr.d3ce8b0d09aa46cf67dd2656 sem.interpretation_outcome turn=$syntax.turn.1 status=goal_hypotheses syntax=$x0 syntax=$x1 syntax=$x10 syntax=$x11 syntax=$x12 syntax=$x2 syntax=$x3 syntax=$x4 syntax=$x5 syntax=$x6 syntax=$x7 syntax=$x8 syntax=$x9 clause=$x0 clause=$x3 goal=$gr.f9193b9987dc2570c1aa9426
@gr.4190b2a0036f1796d56139ff plan.goal_obligation goal=$gr.f9193b9987dc2570c1aa9426 turn=$syntax.turn.1 candidate=$gr.ad5bfc1eb30070247f00137c coordination=$x2 disposition=open refinement=composite_relationship
@gr.3762b25b28128ae295a5818b plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.d3ce8b0d09aa46cf67dd2656 status=goal_hypotheses obligation=$gr.4190b2a0036f1796d56139ff
@gr.c131bab96572510a3b4cc9d4 plan.refinement_blocker obligation=$gr.4190b2a0036f1796d56139ff reason=composite_activation_unresolved witness=$gr.ad5bfc1eb30070247f00137c
@gr.121d37371b565981e7194a1d plan.provisional_subgoal obligation=$gr.4190b2a0036f1796d56139ff turn=$syntax.turn.1 clause=$x0 activation=pending
@gr.20f8d0cc1a4d8f68be856ac5 plan.goal_refinement obligation=$gr.4190b2a0036f1796d56139ff turn=$syntax.turn.1 method=provisional_composite status=pending reason=composite_activation_unresolved blocker=$gr.c131bab96572510a3b4cc9d4 provisional_subgoal=$gr.121d37371b565981e7194a1d
@gr.9a22055317746f9b60d85dcb plan.refinement_receipt preservation=$gr.3762b25b28128ae295a5818b turn=$syntax.turn.1 status=pending refinement=$gr.20f8d0cc1a4d8f68be856ac5
```

## Result

Preserve the original refinement and pending dispositions. Lower supported observed relation reads to pure local candidate-evidence invocations with exact native witnesses and a scoped destination. The projection creates no executed operation, result value, answer, or authorization.
