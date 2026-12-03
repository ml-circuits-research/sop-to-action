# A3 native goal continuity

A2 input fixture: {"pool":"mtbench","filename":"0021-01.md","promptDigest":"d9a7459b89240f10a3ceba0975908fefee821ef14ee68b8c1dc0b59f0fead943","sourceDigest":"d54f960daf47c2ecac52eb78c533e5a17d0da9d92f01b81ac3814a2a63035dcd"}

Native A2 adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution and changes](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

## Request

```sop
@x0 syntax.clause form=imperative verb="Imagine"
@x1 syntax.nominal head="you"
@x3 syntax.clause form=declarative auxiliary="are" verb="participating" subject=$x1
@x4 syntax.relation marker="in" from=$x3 to=$x5
@x5 syntax.nominal dependent="a" head="race"
@x6 syntax.relation marker="with" from=$x5 to=$x7
@x7 syntax.nominal dependent="a" head="group"
@x8 syntax.relation marker="of" from=$x7 to=$x9
@x9 syntax.nominal head="people"
@x10 syntax.relation marker="If" from=$x15 to=$x12
@x11 syntax.nominal head="you"
@x12 syntax.clause form=declarative auxiliary="have" modifier="just" verb="overtaken" subject=$x11 complement=$x13
@x13 syntax.nominal dependent="the" dependent="second" head="person"
@x14 syntax.nominal head="what"
@x15 syntax.clause form=interrogative verb="'s" complement=$x14 subject=$x16
@x16 syntax.nominal dependent="your" dependent="current" head="position"
@x17 syntax.clause form=interrogative modifier="Where" verb="is" subject=$x18
@x18 syntax.nominal dependent="the" head="person"
@x19 syntax.nominal head="you"
@x21 syntax.clause form=declarative modifier="just" verb="overtook" subject=$x19
@x2 syntax.relation from=$x0 to=$x3
@x20 syntax.relation from=$x18 to=$x21
@official.current dialogue.current position=1 speaker=user
@syntax.turn.1 turn.syntax_input
@gr.1e16cfcbe63093d48687101c sem.syntax_goal_candidate turn=$syntax.turn.1 current=$official.current clause=$x0 form=imperative observed_verb="Imagine" illocution=unknown unresolved_clause=$x3 dependent_relation=$x2
@gr.6bd14f8e18a66578422625ff sem.syntax_goal_candidate turn=$syntax.turn.1 current=$official.current clause=$x15 form=interrogative observed_verb="'s" illocution=unknown unresolved_clause=$x12 dependent_relation=$x10
@gr.f2b678c0a162fef2bde63851 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$official.current clause=$x17 form=interrogative observed_verb="is" illocution=unknown
@gr.47f19584bdc3286d9e536103 sem.request_goal candidate=$gr.6bd14f8e18a66578422625ff turn=$syntax.turn.1 clause=$x15
@gr.bc01ec2214b768721e46bb67 sem.request_goal candidate=$gr.1e16cfcbe63093d48687101c turn=$syntax.turn.1 clause=$x0
@gr.fb2df8f9748331b8f5997305 sem.request_goal candidate=$gr.f2b678c0a162fef2bde63851 turn=$syntax.turn.1 clause=$x17
@gr.8c3f75b3bfc4a5f5137d0faa sem.syntax_goal_group turn=$syntax.turn.1 status=relationship_unresolved goal=$gr.47f19584bdc3286d9e536103 goal=$gr.bc01ec2214b768721e46bb67 goal=$gr.fb2df8f9748331b8f5997305 unattached_clause=$x21
@gr.9039bc82e4099939b5e83410 sem.interpretation_outcome turn=$syntax.turn.1 status=goal_hypotheses syntax=$x0 syntax=$x1 syntax=$x10 syntax=$x11 syntax=$x12 syntax=$x13 syntax=$x14 syntax=$x15 syntax=$x16 syntax=$x17 syntax=$x18 syntax=$x19 syntax=$x2 syntax=$x20 syntax=$x21 syntax=$x3 syntax=$x4 syntax=$x5 syntax=$x6 syntax=$x7 syntax=$x8 syntax=$x9 clause=$x0 clause=$x12 clause=$x15 clause=$x17 clause=$x21 clause=$x3 goal=$gr.47f19584bdc3286d9e536103 goal=$gr.bc01ec2214b768721e46bb67 goal=$gr.fb2df8f9748331b8f5997305 goal_group=$gr.8c3f75b3bfc4a5f5137d0faa
@conversation.user_voice source.conversation_voice speaker=user addressee=assistant
@conversation.your source.conversation_pronoun surface="your" surface="Your" slot=dependent form=possessive_determiner person=second number=undetermined
@gr.f6380c881efdd5823180aa14 sem.conversation_role turn=$syntax.turn.1 current=$official.current clause=$x15 owner=$x15 nominal=$x16 port=subject entry=$conversation.your voice=$conversation.user_voice surface="your" slot=dependent form=possessive_determiner person=second number=undetermined perspective=addressee status=possible_addressee candidate_participant=assistant
@gr.970cebfdc473eb1b4c1b2953 sem.conversation_possessive turn=$syntax.turn.1 current=$official.current possessor=$gr.f6380c881efdd5823180aa14 possessed=$x16
@information.what lex.information_form lead="what" site=head site=dependent kind=value
@information.where lex.information_form lead="where" site=head site=modifier kind=place
@gr.465f46d1f93cc9d49af75616 sem.information_demand goal=$gr.fb2df8f9748331b8f5997305 clause=$x17 scope=matrix port=modifier site=modifier owner=$x17 lexeme=$information.where kind=place status=candidate
@gr.ac97300843543e3e9dc76813 sem.information_demand goal=$gr.47f19584bdc3286d9e536103 clause=$x15 scope=matrix port=complement site=head owner=$x14 lexeme=$information.what kind=value status=candidate
```

## Result

Preserve every scoped A2 goal and its evidence as open planning obligations. Preserve unresolved alternatives and the original outcome. The semantic input authorizes no action, execution, method or answer.
