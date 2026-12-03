---
id: "syntax_to_semantics/directive-relation/direct-complement-keeps-written-owner"
stage: "syntax_to_semantics"
family: "directive-relation"
origin: "eval/stages/directive-relation-cases.mjs#syntax_to_semantics/directive-relation/direct-complement-keeps-written-owner"
withoutDefaults: ["sem.forms.2","sem.forms.6","nominal.phrase.policy"]
variants: [{"name":"Expected output","mode":"pattern","absent":{"port0":["group","member","conjunction_span"]}}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Reformat this report with two points: The labels and wording remain visible with the original text."
@passage turn.passage turn=$turn boundary="nlu.envelope.reshape" directive_end=36 start=38 end=99 text="The labels and wording remain visible with the original text."
@request syntax.clause form=imperative verb="Reformat" complement=$report
@report syntax.nominal dependent="this" head="report"
@edge syntax.relation from=$report to=$points marker="with"
@points syntax.nominal dependent="two" head="points"
@turn.span.1 turn.lexical_span turn=$turn source=$request field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=8 text="Reformat"
@turn.span.2 turn.lexical_span turn=$turn source=$report field=dependent occurrence=1 first=1 last=1 start=9 last_start=9 end=13 text="this"
@turn.span.3 turn.lexical_span turn=$turn source=$report field=head occurrence=1 first=2 last=2 start=14 last_start=14 end=20 text="report"
@turn.span.4 turn.lexical_span turn=$turn source=$edge field=marker occurrence=1 first=3 last=3 start=21 last_start=21 end=25 text="with"
@turn.span.5 turn.lexical_span turn=$turn source=$points field=dependent occurrence=1 first=4 last=4 start=26 last_start=26 end=29 text="two"
@turn.span.6 turn.lexical_span turn=$turn source=$points field=head occurrence=1 first=5 last=5 start=30 last_start=30 end=36 text="points"
```

## Result

### Variant 1

```sop
@local sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.reshape clause=$request form=imperative verb="reformat" verb_span=$turn.span.1
@port0 sem.directive_relation turn=$turn directive=$local passage=$passage edge=$edge from=$report to=$points policy=$directive.relation.with marker_span=$turn.span.4 target_span=$turn.span.6
```
