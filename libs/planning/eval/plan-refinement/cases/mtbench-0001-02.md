# A4 native planning refinement

A3 input identity: {"kind":"official","pool":"mtbench","a3Fixture":"mtbench-0001-02.md","a3FixtureDigest":"d8e89c0264af939a647e2049b4047050effb96b2d65e92364b9e7d8729d132b0","a3Digest":"270fc9275374fe200fe8041bde4dda705c5b159c346cc4c406be340324ba6c18"}

Native benchmark adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution and changes](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

## Request

```sop
@x0 syntax.clause form=imperative verb="Rewrite" complement=$x1
@x1 syntax.nominal dependent="your" dependent="previous" head="response"
@x2 syntax.clause form=imperative verb="Start" complement=$x3
@x3 syntax.nominal dependent="every" head="sentence"
@x4 syntax.relation marker="with" from=$x3 to=$x5
@x5 syntax.nominal dependent="the" head="letter"
@x7 syntax.nominal head="A"
@x6 syntax.relation from=$x5 to=$x7
@official.current dialogue.current position=2 speaker=user
@syntax.turn.1 turn.syntax_input
@gr.4720f2ce69c3140a29e548aa sem.syntax_goal_candidate turn=$syntax.turn.1 current=$official.current clause=$x2 form=imperative observed_verb="Start" illocution=unknown
@gr.d90c99f85e3413d6e263019d sem.syntax_goal_candidate turn=$syntax.turn.1 current=$official.current clause=$x0 form=imperative observed_verb="Rewrite" illocution=unknown
@gr.a03b78ab7118bed46750563e sem.request_goal candidate=$gr.d90c99f85e3413d6e263019d turn=$syntax.turn.1 clause=$x0
@gr.cb4bcd3096fcdf302a07b3d0 sem.request_goal candidate=$gr.4720f2ce69c3140a29e548aa turn=$syntax.turn.1 clause=$x2
@gr.a8767c6ed124fde6c632640c sem.syntax_goal_group turn=$syntax.turn.1 status=relationship_unresolved goal=$gr.a03b78ab7118bed46750563e goal=$gr.cb4bcd3096fcdf302a07b3d0
@gr.f15c35bca8be7a250b562b68 sem.interpretation_outcome turn=$syntax.turn.1 status=goal_hypotheses syntax=$x0 syntax=$x1 syntax=$x2 syntax=$x3 syntax=$x4 syntax=$x5 syntax=$x6 syntax=$x7 clause=$x0 clause=$x2 goal=$gr.a03b78ab7118bed46750563e goal=$gr.cb4bcd3096fcdf302a07b3d0 goal_group=$gr.a8767c6ed124fde6c632640c
@conversation.user_voice source.conversation_voice speaker=user addressee=assistant
@conversation.your source.conversation_pronoun surface="your" surface="Your" slot=dependent form=possessive_determiner person=second number=undetermined
@gr.7766ce16081e55960b93bf50 sem.conversation_role turn=$syntax.turn.1 current=$official.current clause=$x0 owner=$x0 nominal=$x1 port=complement entry=$conversation.your voice=$conversation.user_voice surface="your" slot=dependent form=possessive_determiner person=second number=undetermined perspective=addressee status=possible_addressee candidate_participant=assistant
@gr.cea0cbb3748f360ddba77951 sem.conversation_possessive turn=$syntax.turn.1 current=$official.current possessor=$gr.7766ce16081e55960b93bf50 possessed=$x1
@gr.b447de63d8831d2473773a24 plan.goal_obligation goal=$gr.a03b78ab7118bed46750563e turn=$syntax.turn.1 candidate=$gr.d90c99f85e3413d6e263019d clause=$x0 disposition=open refinement=requested_action conversation_role=$gr.7766ce16081e55960b93bf50
@gr.83b763cbfacd14d794f48cd5 plan.goal_obligation goal=$gr.cb4bcd3096fcdf302a07b3d0 turn=$syntax.turn.1 candidate=$gr.4720f2ce69c3140a29e548aa clause=$x2 disposition=open refinement=requested_action
@gr.cc97da8b87b2e31cf30c12e3 plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.f15c35bca8be7a250b562b68 status=goal_hypotheses goal_group=$gr.a8767c6ed124fde6c632640c obligation=$gr.83b763cbfacd14d794f48cd5 obligation=$gr.b447de63d8831d2473773a24
```

## Result

Refine open A3 obligations only when the typed input licenses the method. Keep incomplete or ambiguous obligations pending, preserve original dependencies, and grant no authorization to execute or answer.
