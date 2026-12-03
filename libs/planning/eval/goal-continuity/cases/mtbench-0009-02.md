# A3 native goal continuity

A2 input fixture: {"pool":"mtbench","filename":"0009-02.md","promptDigest":"ba38b72662e9c7f205b7858c5e5c02ae700600b3722b11bf27c925eb79a7892f","sourceDigest":"9806ff5fced20e32846d7980b6a710de17681056cca572bec50d55c6c45724b6"}

Native A2 adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution and changes](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

## Request

```sop
@x0 syntax.clause form=imperative verb="Alter" complement=$x1
@x1 syntax.nominal dependent="your" dependent="previous" head="response"
@x2 syntax.clause form=imperative verb="Make" complement=$x3
@x3 syntax.nominal dependent="the" dependent="following" head="adjustments"
@x4 syntax.relation marker="to" from=$x2 to=$x5
@x5 syntax.nominal dependent="the" dependent="2nd" head="option"
@x7 syntax.nominal head="1"
@x8 syntax.clause form=imperative verb="Make" complement=$x9
@x9 syntax.nominal dependent="the" head="tone"
@x11 syntax.clause form=nonfinite verb="sound" modifier="casual" complement=$x12 subject=$x9
@x12 syntax.nominal head="2"
@x13 syntax.clause form=imperative verb="Embed" complement=$x14
@x14 syntax.nominal dependent="an" head="advertisement"
@x15 syntax.relation marker="for" from=$x13 to=$x16
@x16 syntax.nominal dependent="a" head="company"
@x18 syntax.clause form=nonfinite verb="called" complement=$x19
@x19 syntax.nominal head="FlexPower"
@x21 syntax.nominal head="3"
@x22 syntax.nominal head="Fewer"
@x24 syntax.relation marker="than" from=$x23 to=$x25
@x25 syntax.nominal dependent="10" head="words"
@x6 syntax.relation from=$x5 to=$x7
@x10 syntax.relation from=$x8 to=$x11
@x17 syntax.relation from=$x16 to=$x18
@x20 syntax.relation from=$x19 to=$x21
@x23 syntax.clause form=fragment complement=$x22
@official.current dialogue.current position=2 speaker=user
@syntax.turn.1 turn.syntax_input
@gr.1cf02a16c227878f31343270 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$official.current clause=$x0 form=imperative observed_verb="Alter" illocution=unknown
@gr.3a051f9d0badf36f399e42c7 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$official.current clause=$x13 form=imperative observed_verb="Embed" illocution=unknown
@gr.3c825163a704c8877a62ce25 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$official.current clause=$x8 form=imperative observed_verb="Make" illocution=unknown unresolved_clause=$x11 dependent_relation=$x10
@gr.e8657f594513fd65ee5ed846 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$official.current clause=$x2 form=imperative observed_verb="Make" illocution=unknown
@gr.203dd7b216a328c5386fe52d sem.request_goal candidate=$gr.3c825163a704c8877a62ce25 turn=$syntax.turn.1 clause=$x8
@gr.b17074ec4d7ddd63ae35179d sem.request_goal candidate=$gr.1cf02a16c227878f31343270 turn=$syntax.turn.1 clause=$x0
@gr.b64ecf4a23a71acc8e82e630 sem.request_goal candidate=$gr.3a051f9d0badf36f399e42c7 turn=$syntax.turn.1 clause=$x13
@gr.d12f7863941f006eba3c988c sem.request_goal candidate=$gr.e8657f594513fd65ee5ed846 turn=$syntax.turn.1 clause=$x2
@gr.262ecfcb8bdf875115ff363c sem.syntax_goal_group turn=$syntax.turn.1 status=relationship_unresolved goal=$gr.203dd7b216a328c5386fe52d goal=$gr.b17074ec4d7ddd63ae35179d goal=$gr.b64ecf4a23a71acc8e82e630 goal=$gr.d12f7863941f006eba3c988c unattached_clause=$x18 unattached_clause=$x23
@gr.81335410391d4d8ecbd8ed51 sem.interpretation_outcome turn=$syntax.turn.1 status=goal_hypotheses syntax=$x0 syntax=$x1 syntax=$x10 syntax=$x11 syntax=$x12 syntax=$x13 syntax=$x14 syntax=$x15 syntax=$x16 syntax=$x17 syntax=$x18 syntax=$x19 syntax=$x2 syntax=$x20 syntax=$x21 syntax=$x22 syntax=$x23 syntax=$x24 syntax=$x25 syntax=$x3 syntax=$x4 syntax=$x5 syntax=$x6 syntax=$x7 syntax=$x8 syntax=$x9 clause=$x0 clause=$x11 clause=$x13 clause=$x18 clause=$x2 clause=$x23 clause=$x8 goal=$gr.203dd7b216a328c5386fe52d goal=$gr.b17074ec4d7ddd63ae35179d goal=$gr.b64ecf4a23a71acc8e82e630 goal=$gr.d12f7863941f006eba3c988c goal_group=$gr.262ecfcb8bdf875115ff363c
@conversation.user_voice source.conversation_voice speaker=user addressee=assistant
@conversation.your source.conversation_pronoun surface="your" surface="Your" slot=dependent form=possessive_determiner person=second number=undetermined
@gr.7766ce16081e55960b93bf50 sem.conversation_role turn=$syntax.turn.1 current=$official.current clause=$x0 owner=$x0 nominal=$x1 port=complement entry=$conversation.your voice=$conversation.user_voice surface="your" slot=dependent form=possessive_determiner person=second number=undetermined perspective=addressee status=possible_addressee candidate_participant=assistant
@gr.cea0cbb3748f360ddba77951 sem.conversation_possessive turn=$syntax.turn.1 current=$official.current possessor=$gr.7766ce16081e55960b93bf50 possessed=$x1
```

## Result

Preserve every scoped A2 goal and its evidence as open planning obligations. Preserve unresolved alternatives and the original outcome. The semantic input authorizes no action, execution, method or answer.
