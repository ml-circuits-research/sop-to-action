# A3 native goal continuity

A2 input fixture: {"pool":"mtbench","filename":"0068-01.md","promptDigest":"5ef83d6fb2e2a626800e951b35a4f17b332033763fb9537478590160a1411d6a","sourceDigest":"cbb462a538c4d16bd24d7c2503b77ec771e572ec98dc23e8b3a5bad97e99e43d"}

Native A2 adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution and changes](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

## Request

```sop
@x0 syntax.nominal head="You"
@x1 syntax.clause form=declarative auxiliary="have" verb="been" modifier="tasked" subject=$x0
@x2 syntax.relation marker="with" from=$x1 to=$x3
@x3 syntax.clause form=nonfinite verb="designing" complement=$x4
@x4 syntax.nominal dependent="a" dependent="solar" dependent="powered" dependent="water" dependent="heating" head="system"
@x5 syntax.relation marker="for" from=$x3 to=$x6
@x6 syntax.nominal dependent="a" dependent="residential" head="building"
@x7 syntax.clause form=imperative verb="Describe" complement=$x8
@x8 syntax.nominal dependent="the" dependent="key" head="components"
@x9 syntax.coordination conjunction="and" conjunct=$x7 conjunct=$x10
@x10 syntax.clause form=declarative verb="considerations" auxiliary="would" modifier="include" subject=$x11
@x11 syntax.nominal head="you"
@x12 syntax.relation marker="in" from=$x10 to=$x13
@x13 syntax.nominal dependent="your" head="design"
@x14 syntax.clause form=imperative verb="Design" complement=$x15
@x15 syntax.nominal dependent="a" dependent="five" dependent="step" head="workflow"
@official.current dialogue.current position=1 speaker=user
@syntax.turn.1 turn.syntax_input
@gr.53c4f410d69de7c23a344f07 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$official.current clause=$x14 form=imperative observed_verb="Design" illocution=unknown
@gr.f1533e6ff3aa95f5bdb7a9f7 sem.coordinated_goal_candidate turn=$syntax.turn.1 current=$official.current coordination=$x9 request_form_clause=$x7 matrix_form_clause=$x7 scoped_clause=$x10 scoped_clause=$x7 status=partial illocution=unknown activation=unresolved
@gr.77dac8af7960941227219ca5 sem.request_goal candidate=$gr.f1533e6ff3aa95f5bdb7a9f7 turn=$syntax.turn.1 coordination=$x9
@gr.c765ed2811df504c30773035 sem.request_goal candidate=$gr.53c4f410d69de7c23a344f07 turn=$syntax.turn.1 clause=$x14
@gr.306bbca0610fd58ad80f1d2a sem.syntax_goal_group turn=$syntax.turn.1 status=relationship_unresolved goal=$gr.77dac8af7960941227219ca5 goal=$gr.c765ed2811df504c30773035 unattached_clause=$x1 unattached_clause=$x3
@gr.bbefde993799d4c77f7c59b5 sem.interpretation_outcome turn=$syntax.turn.1 status=goal_hypotheses syntax=$x0 syntax=$x1 syntax=$x10 syntax=$x11 syntax=$x12 syntax=$x13 syntax=$x14 syntax=$x15 syntax=$x2 syntax=$x3 syntax=$x4 syntax=$x5 syntax=$x6 syntax=$x7 syntax=$x8 syntax=$x9 clause=$x1 clause=$x10 clause=$x14 clause=$x3 clause=$x7 goal=$gr.77dac8af7960941227219ca5 goal=$gr.c765ed2811df504c30773035 goal_group=$gr.306bbca0610fd58ad80f1d2a
@conversation.user_voice source.conversation_voice speaker=user addressee=assistant
@conversation.you source.conversation_pronoun surface="you" surface="You" slot=head form=personal person=second number=undetermined
@gr.e7b689d5c1792882ccf6f5d2 sem.conversation_role turn=$syntax.turn.1 current=$official.current clause=$x1 owner=$x1 nominal=$x0 port=subject entry=$conversation.you voice=$conversation.user_voice surface="You" slot=head form=personal person=second number=undetermined perspective=addressee status=possible_addressee candidate_participant=assistant
```

## Result

Preserve every scoped A2 goal and its evidence as open planning obligations. Preserve unresolved alternatives and the original outcome. The semantic input authorizes no action, execution, method or answer.
