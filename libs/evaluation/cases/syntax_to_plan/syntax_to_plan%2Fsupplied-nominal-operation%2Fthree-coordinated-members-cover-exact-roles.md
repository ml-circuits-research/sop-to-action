---
id: "syntax_to_plan/supplied-nominal-operation/three-coordinated-members-cover-exact-roles"
stage: "syntax_to_plan"
family: "supplied-nominal-operation"
origin: "eval/stages/supplied-nominal-operation-cases.mjs#syntax_to_plan/supplied-nominal-operation/three-coordinated-members-cover-exact-roles"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Give me a bullet list from this report with exactly two points, no wording changes, and no wording alterations: The gates opened after the rain. Three visitors entered."
@passage turn.passage turn=$turn boundary="nlu.envelope.nominal_operation" directive_end=110 start=112 end=168 text="The gates opened after the rain. Three visitors entered."
@clause syntax.clause form=imperative verb="Give" complement=$recipient complement=$artifact
@recipient syntax.nominal head="me"
@artifact syntax.nominal head="list" dependent="a" dependent="bullet"
@object syntax.nominal head="report" dependent="this"
@from syntax.relation marker="from" from=$artifact to=$object
@amount syntax.nominal head="points" dependent="exactly" dependent="two"
@change syntax.nominal head="changes" dependent="no" dependent="wording"
@alteration syntax.nominal head="alterations" dependent="no" dependent="wording"
@composed_edge syntax.relation from=$artifact to=$group marker="with"
@group syntax.coordination conjunction="and" conjunct=$amount conjunct=$change conjunct=$alteration
@nlu.envelope.nominal_operation nlu.source_envelope purpose=nominal_operation directive_role=affirmative_operation verb="give" separator=":" max_header=256
@turn.span.1 turn.lexical_span turn=$turn source=$clause field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=4 text="Give"
@turn.span.2 turn.lexical_span turn=$turn source=$recipient field=head occurrence=1 first=1 last=1 start=5 last_start=5 end=7 text="me"
@turn.span.3 turn.lexical_span turn=$turn source=$artifact field=head occurrence=1 first=4 last=4 start=17 last_start=17 end=21 text="list"
@turn.span.4 turn.lexical_span turn=$turn source=$artifact field=dependent occurrence=1 first=2 last=2 start=8 last_start=8 end=9 text="a"
@turn.span.5 turn.lexical_span turn=$turn source=$artifact field=dependent occurrence=2 first=3 last=3 start=10 last_start=10 end=16 text="bullet"
@turn.span.6 turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=7 last=7 start=32 last_start=32 end=38 text="report"
@turn.span.7 turn.lexical_span turn=$turn source=$object field=dependent occurrence=1 first=6 last=6 start=27 last_start=27 end=31 text="this"
@turn.span.8 turn.lexical_span turn=$turn source=$from field=marker occurrence=1 first=5 last=5 start=22 last_start=22 end=26 text="from"
@turn.span.9 turn.lexical_span turn=$turn source=$amount field=head occurrence=1 first=11 last=11 start=56 last_start=56 end=62 text="points"
@turn.span.10 turn.lexical_span turn=$turn source=$amount field=dependent occurrence=1 first=9 last=9 start=44 last_start=44 end=51 text="exactly"
@turn.span.11 turn.lexical_span turn=$turn source=$amount field=dependent occurrence=2 first=10 last=10 start=52 last_start=52 end=55 text="two"
@turn.span.12 turn.lexical_span turn=$turn source=$change field=head occurrence=1 first=14 last=14 start=75 last_start=75 end=82 text="changes"
@turn.span.13 turn.lexical_span turn=$turn source=$change field=dependent occurrence=1 first=12 last=12 start=64 last_start=64 end=66 text="no"
@turn.span.14 turn.lexical_span turn=$turn source=$change field=dependent occurrence=2 first=13 last=13 start=67 last_start=67 end=74 text="wording"
@turn.span.15 turn.lexical_span turn=$turn source=$alteration field=head occurrence=1 first=18 last=18 start=99 last_start=99 end=110 text="alterations"
@turn.span.16 turn.lexical_span turn=$turn source=$alteration field=dependent occurrence=1 first=16 last=16 start=88 last_start=88 end=90 text="no"
@turn.span.17 turn.lexical_span turn=$turn source=$alteration field=dependent occurrence=2 first=17 last=17 start=91 last_start=91 end=98 text="wording"
@turn.span.18 turn.lexical_span turn=$turn source=$composed_edge field=marker occurrence=1 first=8 last=8 start=39 last_start=39 end=43 text="with"
@turn.span.19 turn.lexical_span turn=$turn source=$group field=conjunction occurrence=1 first=15 last=15 start=84 last_start=84 end=87 text="and"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.nominal_operation clause=$clause verb="give" verb_span=$turn.span.1 pending_coordination=$group form=imperative
@projection_amount sem.directive_relation turn=$turn directive=$witness passage=$passage edge=$composed_edge from=$artifact to=$amount policy=$directive.relation.with marker_span=$turn.span.18 target_span=$turn.span.9 group=$group conjunction_span=$turn.span.19 member=$amount member=$change member=$alteration
@projection_change sem.directive_relation turn=$turn directive=$witness passage=$passage edge=$composed_edge from=$artifact to=$change policy=$directive.relation.with marker_span=$turn.span.18 target_span=$turn.span.12 group=$group conjunction_span=$turn.span.19 member=$amount member=$change member=$alteration
@projection_alteration sem.directive_relation turn=$turn directive=$witness passage=$passage edge=$composed_edge from=$artifact to=$alteration policy=$directive.relation.with marker_span=$turn.span.18 target_span=$turn.span.15 group=$group conjunction_span=$turn.span.19 member=$amount member=$change member=$alteration
```

## Result

### Variant 1

```sop
@goal plan.reshape_goal source=$passage clause=$clause input_unit=sentence output_layout=bullet_lines count=2
```
