---
id: "syntax_to_semantics/directive-relation/exact-two-ordered-members"
stage: "syntax_to_semantics"
family: "directive-relation"
origin: "eval/stages/directive-relation-cases.mjs#syntax_to_semantics/directive-relation/exact-two-ordered-members"
withoutDefaults: ["sem.forms.2","sem.forms.6","nominal.phrase.policy"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Reformat this report with items and wording: The labels and wording remain visible with the original text."
@passage turn.passage turn=$turn boundary="nlu.envelope.reshape" directive_end=43 start=45 end=106 text="The labels and wording remain visible with the original text."
@request syntax.clause form=imperative verb="Reformat" complement=$report
@report syntax.nominal dependent="this" head="report"
@edge syntax.relation from=$request to=$group marker="with"
@items syntax.nominal head="items"
@wording syntax.nominal head="wording"
@group syntax.coordination conjunction="and" conjunct=$items conjunct=$wording
@turn.span.1 turn.lexical_span turn=$turn source=$request field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=8 text="Reformat"
@turn.span.2 turn.lexical_span turn=$turn source=$report field=dependent occurrence=1 first=1 last=1 start=9 last_start=9 end=13 text="this"
@turn.span.3 turn.lexical_span turn=$turn source=$report field=head occurrence=1 first=2 last=2 start=14 last_start=14 end=20 text="report"
@turn.span.4 turn.lexical_span turn=$turn source=$edge field=marker occurrence=1 first=3 last=3 start=21 last_start=21 end=25 text="with"
@turn.span.5 turn.lexical_span turn=$turn source=$items field=head occurrence=1 first=4 last=4 start=26 last_start=26 end=31 text="items"
@turn.span.6 turn.lexical_span turn=$turn source=$wording field=head occurrence=1 first=6 last=6 start=36 last_start=36 end=43 text="wording"
@turn.span.7 turn.lexical_span turn=$turn source=$group field=conjunction occurrence=1 first=5 last=5 start=32 last_start=32 end=35 text="and"
```

## Result

### Variant 1

```sop
@local sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.reshape clause=$request form=imperative verb="reformat" verb_span=$turn.span.1 pending_coordination=$group
@port0 sem.directive_relation turn=$turn directive=$local passage=$passage edge=$edge from=$request to=$items policy=$directive.relation.with marker_span=$turn.span.4 target_span=$turn.span.5 group=$group conjunction_span=$turn.span.7 member=$items member=$wording
@port1 sem.directive_relation turn=$turn directive=$local passage=$passage edge=$edge from=$request to=$wording policy=$directive.relation.with marker_span=$turn.span.4 target_span=$turn.span.6 group=$group conjunction_span=$turn.span.7 member=$items member=$wording
```
