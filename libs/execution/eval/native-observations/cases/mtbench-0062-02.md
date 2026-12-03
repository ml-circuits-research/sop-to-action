# A6 native observations

A5 input identity: {"kind":"official","a5Fixture":"mtbench-0062-02.md","a5FixtureDigest":"b18cd5a12d6ac6f312cbd58ac0ff771f9d4f90ba2d0ec1995c4b09337f01ee40","a5CircuitDigest":"91debab9f0da65e2acb60f019b23d0cbe73b0e120e6b28837aa9475801c64a40","pool":"mtbench"}

Native benchmark adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

## Request

```sop
@x0 syntax.nominal head="What"
@x1 syntax.clause form=interrogative verb="are" complement=$x0 subject=$x3
@x2 syntax.nominal dependent="some" dependent="corner" head="cases"
@x3 syntax.coordination conjunction="or" conjunct=$x2 conjunct=$x4
@x4 syntax.nominal dependent="edge" head="cases"
@x5 syntax.relation marker="in" from=$x3 to=$x6
@x6 syntax.nominal dependent="your" head="solution"
@x7 syntax.clause form=interrogative modifier="How" auxiliary="do" verb="handle" subject=$x8 complement=$x9
@x8 syntax.nominal head="you"
@x9 syntax.nominal head="them"
@official.current dialogue.current position=2 speaker=user
@syntax.turn.1 turn.syntax_input
@gr.446340571ac6cb2c1fffa744 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$official.current clause=$x7 form=interrogative observed_verb="handle" illocution=unknown
@gr.84031d4cfc5ec3d8e0b0fb1c sem.syntax_goal_candidate turn=$syntax.turn.1 current=$official.current clause=$x1 form=interrogative observed_verb="are" illocution=unknown
@gr.70cda1a7ae04fc1d36b5b451 sem.request_goal candidate=$gr.84031d4cfc5ec3d8e0b0fb1c turn=$syntax.turn.1 clause=$x1
@gr.ab388f20f6188ae9f9b79c7a sem.request_goal candidate=$gr.446340571ac6cb2c1fffa744 turn=$syntax.turn.1 clause=$x7
@gr.3d78c213b1fa4acf46d9f732 sem.syntax_goal_group turn=$syntax.turn.1 status=relationship_unresolved goal=$gr.70cda1a7ae04fc1d36b5b451 goal=$gr.ab388f20f6188ae9f9b79c7a
@gr.3e7ddd35c987c8b1f252723c sem.interpretation_outcome turn=$syntax.turn.1 status=goal_hypotheses syntax=$x0 syntax=$x1 syntax=$x2 syntax=$x3 syntax=$x4 syntax=$x5 syntax=$x6 syntax=$x7 syntax=$x8 syntax=$x9 clause=$x1 clause=$x7 goal=$gr.70cda1a7ae04fc1d36b5b451 goal=$gr.ab388f20f6188ae9f9b79c7a goal_group=$gr.3d78c213b1fa4acf46d9f732
@conversation.user_voice source.conversation_voice speaker=user addressee=assistant
@conversation.you source.conversation_pronoun surface="you" surface="You" slot=head form=personal person=second number=undetermined
@gr.ce4b9ef5b52308c707752698 sem.conversation_role turn=$syntax.turn.1 current=$official.current clause=$x7 owner=$x7 nominal=$x8 port=subject entry=$conversation.you voice=$conversation.user_voice surface="you" slot=head form=personal person=second number=undetermined perspective=addressee status=possible_addressee candidate_participant=assistant
@information.how lex.information_form lead="how" site=head site=modifier kind=manner
@information.what lex.information_form lead="what" site=head site=dependent kind=value
@gr.13a35e485e44acfe04a03e48 sem.information_demand goal=$gr.ab388f20f6188ae9f9b79c7a clause=$x7 scope=matrix port=modifier site=modifier owner=$x7 lexeme=$information.how kind=manner status=candidate
@gr.88de5ac2e3592090e8590f48 sem.information_demand goal=$gr.70cda1a7ae04fc1d36b5b451 clause=$x1 scope=matrix port=complement site=head owner=$x0 lexeme=$information.what kind=value status=candidate
@participant.them sem.participant_reference_form head=them surface=them surface=Them
@participant.complement sem.participant_slot_policy slot=complement excluded_verb=am excluded_verb=is excluded_verb=are excluded_verb=was excluded_verb=were excluded_verb=be excluded_verb=been excluded_verb=being excluded_verb=seem excluded_verb=seems excluded_verb=seemed excluded_verb=become excluded_verb=becomes excluded_verb=became
@gr.cba27345c6768884faeead59 sem.participant_site goal=$gr.ab388f20f6188ae9f9b79c7a current=$official.current clause=$x7 nominal=$x9 slot=complement slot_policy=$participant.complement reference_form=$participant.them
@gr.0ea3bc65a3dfd935fc16427f plan.goal_gap goal=$gr.ab388f20f6188ae9f9b79c7a reason=participant_reference_open
@gr.2c3cd1df2c662a92c96bfa5c plan.goal_obligation goal=$gr.70cda1a7ae04fc1d36b5b451 turn=$syntax.turn.1 candidate=$gr.84031d4cfc5ec3d8e0b0fb1c clause=$x1 disposition=open refinement=information_question information_demand=$gr.88de5ac2e3592090e8590f48
@gr.76ea72a9ed324f7553f1709b plan.goal_obligation goal=$gr.ab388f20f6188ae9f9b79c7a turn=$syntax.turn.1 candidate=$gr.446340571ac6cb2c1fffa744 clause=$x7 disposition=open refinement=information_question gap=$gr.0ea3bc65a3dfd935fc16427f information_demand=$gr.13a35e485e44acfe04a03e48 participant_site=$gr.cba27345c6768884faeead59 conversation_role=$gr.ce4b9ef5b52308c707752698
@gr.a7514905c54a47b3a0ef7c52 plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.3e7ddd35c987c8b1f252723c status=goal_hypotheses goal_group=$gr.3d78c213b1fa4acf46d9f732 obligation=$gr.2c3cd1df2c662a92c96bfa5c obligation=$gr.76ea72a9ed324f7553f1709b
@gr.b19a1733f04d0c77946705b1 plan.refinement_blocker obligation=$gr.2c3cd1df2c662a92c96bfa5c reason=method_missing
@gr.d3e6c65684968b9e75938441 plan.refinement_blocker obligation=$gr.76ea72a9ed324f7553f1709b reason=method_missing
@gr.98a90d9107bd93a404bfe0d9 plan.goal_refinement obligation=$gr.2c3cd1df2c662a92c96bfa5c turn=$syntax.turn.1 status=pending reason=method_missing blocker=$gr.b19a1733f04d0c77946705b1
@gr.43dc51bc340c62d37c554d3a plan.goal_refinement obligation=$gr.76ea72a9ed324f7553f1709b turn=$syntax.turn.1 status=pending reason=method_missing blocker=$gr.d3e6c65684968b9e75938441
@gr.f6091bdc84dc567bcb4c1034 plan.refinement_receipt preservation=$gr.a7514905c54a47b3a0ef7c52 turn=$syntax.turn.1 status=pending refinement=$gr.43dc51bc340c62d37c554d3a refinement=$gr.98a90d9107bd93a404bfe0d9
@gr.376d3e889772ba68007c3327 lower.refinement_disposition refinement=$gr.43dc51bc340c62d37c554d3a obligation=$gr.76ea72a9ed324f7553f1709b turn=$syntax.turn.1 status=pending reason=method_missing
@gr.54b59b11beae8f0f7d2a77a7 lower.refinement_disposition refinement=$gr.98a90d9107bd93a404bfe0d9 obligation=$gr.2c3cd1df2c662a92c96bfa5c turn=$syntax.turn.1 status=pending reason=method_missing
@gr.82734a0a85c2568c59748e8b lower.lowering_receipt refinement=$gr.f6091bdc84dc567bcb4c1034 turn=$syntax.turn.1 status=pending disposition=$gr.376d3e889772ba68007c3327 disposition=$gr.54b59b11beae8f0f7d2a77a7
```

## Result

Project the exact originally captured edge values to each local invocation’s candidate-evidence destination. Preserve pending and missing inputs. Report no final answer, external action, or new fact.
