# A3 native goal continuity

A2 input fixture: {"pool":"mtbench","filename":"0043-01.md","promptDigest":"a3b0c09e78ad52e5b2aa646c2b5ac03ab318a41a137519cbd315b6970281f199","sourceDigest":"0d6f1388ffe56377d858aa7c18119cc0ec8e3e7cfe48f03c5c6b8373e7a5874b"}

Native A2 adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution and changes](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

## Request

```sop
@x0 syntax.clause form=imperative verb="Write" complement=$x1
@x1 syntax.nominal dependent="a" dependent="simple" head="website"
@x2 syntax.relation attachment=ambiguous marker="in" from=$x0 to=$x3
@x3 syntax.nominal head="HTML"
@x4 syntax.relation marker="When" from=$x9 to=$x6
@x5 syntax.nominal dependent="a" head="user"
@x6 syntax.clause form=declarative verb="clicks" subject=$x5 complement=$x7
@x7 syntax.nominal dependent="the" head="button"
@x8 syntax.nominal head="it"
@x9 syntax.clause form=declarative verb="shows" subject=$x8 complement=$x10
@x10 syntax.nominal dependent="a" dependent="random" head="joke"
@x11 syntax.relation marker="from" from=$x10 to=$x12
@x12 syntax.nominal dependent="a" head="list"
@x13 syntax.relation marker="of" from=$x12 to=$x14
@x14 syntax.nominal dependent="4" head="jokes"
@official.current dialogue.current position=1 speaker=user
@syntax.turn.1 turn.syntax_input
@gr.d60062ac418113926b927f85 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$official.current clause=$x0 form=imperative observed_verb="Write" illocution=unknown unresolved_clause=$x6 unresolved_clause=$x9 unattached_clause=$x6 unattached_clause=$x9
@gr.ee54a0f13776b894f7891d65 sem.request_goal candidate=$gr.d60062ac418113926b927f85 turn=$syntax.turn.1 clause=$x0
@gr.54acda6f003a8c1b58a2d499 sem.interpretation_outcome turn=$syntax.turn.1 status=goal_hypotheses syntax=$x0 syntax=$x1 syntax=$x10 syntax=$x11 syntax=$x12 syntax=$x13 syntax=$x14 syntax=$x2 syntax=$x3 syntax=$x4 syntax=$x5 syntax=$x6 syntax=$x7 syntax=$x8 syntax=$x9 clause=$x0 clause=$x6 clause=$x9 goal=$gr.ee54a0f13776b894f7891d65
@gr.01af261111324596eaf45d31 sem.owned_response_constraint_candidate goal=$gr.ee54a0f13776b894f7891d65 clause=$x0 producer=$x0 operand=$x3 relation=$x2 owner=$x1 scope=inline dimension=format value=html
```

## Result

Preserve every scoped A2 goal and its evidence as open planning obligations. Preserve unresolved alternatives and the original outcome. The semantic input authorizes no action, execution, method or answer.
