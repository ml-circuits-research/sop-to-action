---
id: "syntax_to_semantics/directive-relation/unseen-marker-uses-declared-policy"
stage: "syntax_to_semantics"
family: "directive-relation"
origin: "eval/stages/directive-relation-cases.mjs#syntax_to_semantics/directive-relation/unseen-marker-uses-declared-policy"
withoutDefaults: ["sem.forms.2","sem.forms.6","nominal.phrase.policy"]
inputOrder: ["turn","passage","request","report","edge","items","wording","group","fixture.relation.via","turn.span.1","turn.span.2","turn.span.3","turn.span.4","turn.span.5","turn.span.6","turn.span.7"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@fixture.relation.via sem.directive_relation_policy marker="via" conjunction="and"
```

## Request

```sop
@turn turn.input text="Reformat this report via items and wording: The labels and wording remain visible with the original text."
@passage turn.passage turn=$turn boundary="nlu.envelope.reshape" directive_end=42 start=44 end=105 text="The labels and wording remain visible with the original text."
@request syntax.clause form=imperative verb="Reformat" complement=$report
@report syntax.nominal dependent="this" head="report"
@edge syntax.relation from=$request to=$group marker="via"
@items syntax.nominal head="items"
@wording syntax.nominal head="wording"
@group syntax.coordination conjunction="and" conjunct=$items conjunct=$wording
@turn.span.1 turn.lexical_span turn=$turn source=$request field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=8 text="Reformat"
@turn.span.2 turn.lexical_span turn=$turn source=$report field=dependent occurrence=1 first=1 last=1 start=9 last_start=9 end=13 text="this"
@turn.span.3 turn.lexical_span turn=$turn source=$report field=head occurrence=1 first=2 last=2 start=14 last_start=14 end=20 text="report"
@turn.span.4 turn.lexical_span turn=$turn source=$edge field=marker occurrence=1 first=3 last=3 start=21 last_start=21 end=24 text="via"
@turn.span.5 turn.lexical_span turn=$turn source=$items field=head occurrence=1 first=4 last=4 start=25 last_start=25 end=30 text="items"
@turn.span.6 turn.lexical_span turn=$turn source=$wording field=head occurrence=1 first=6 last=6 start=35 last_start=35 end=42 text="wording"
@turn.span.7 turn.lexical_span turn=$turn source=$group field=conjunction occurrence=1 first=5 last=5 start=31 last_start=31 end=34 text="and"
```

## Result

### Variant 1

```sop
@local sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.reshape clause=$request form=imperative verb="reformat" verb_span=$turn.span.1 pending_coordination=$group
@port0 sem.directive_relation turn=$turn directive=$local passage=$passage edge=$edge from=$request to=$items policy=$fixture.relation.via marker_span=$turn.span.4 target_span=$turn.span.5 group=$group conjunction_span=$turn.span.7 member=$items member=$wording
@port1 sem.directive_relation turn=$turn directive=$local passage=$passage edge=$edge from=$request to=$wording policy=$fixture.relation.via marker_span=$turn.span.4 target_span=$turn.span.6 group=$group conjunction_span=$turn.span.7 member=$items member=$wording
```
