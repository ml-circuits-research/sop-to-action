---
id: "syntax_to_semantics/directive-relation/exact-eight-ordered-members"
stage: "syntax_to_semantics"
family: "directive-relation"
origin: "eval/stages/directive-relation-cases.mjs#syntax_to_semantics/directive-relation/exact-eight-ordered-members"
withoutDefaults: ["sem.forms.2","sem.forms.6","nominal.phrase.policy"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Reformat this report with alder, birch, cedar, elm, fir, holly, maple and oak: The labels and wording remain visible with the original text."
@passage turn.passage turn=$turn boundary="nlu.envelope.reshape" directive_end=77 start=79 end=140 text="The labels and wording remain visible with the original text."
@request syntax.clause form=imperative verb="Reformat" complement=$report
@report syntax.nominal dependent="this" head="report"
@edge syntax.relation from=$request to=$group marker="with"
@alder syntax.nominal head="alder"
@birch syntax.nominal head="birch"
@cedar syntax.nominal head="cedar"
@elm syntax.nominal head="elm"
@fir syntax.nominal head="fir"
@holly syntax.nominal head="holly"
@maple syntax.nominal head="maple"
@oak syntax.nominal head="oak"
@group syntax.coordination conjunction="and" conjunct=$alder conjunct=$birch conjunct=$cedar conjunct=$elm conjunct=$fir conjunct=$holly conjunct=$maple conjunct=$oak
@turn.span.1 turn.lexical_span turn=$turn source=$request field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=8 text="Reformat"
@turn.span.2 turn.lexical_span turn=$turn source=$report field=dependent occurrence=1 first=1 last=1 start=9 last_start=9 end=13 text="this"
@turn.span.3 turn.lexical_span turn=$turn source=$report field=head occurrence=1 first=2 last=2 start=14 last_start=14 end=20 text="report"
@turn.span.4 turn.lexical_span turn=$turn source=$edge field=marker occurrence=1 first=3 last=3 start=21 last_start=21 end=25 text="with"
@turn.span.5 turn.lexical_span turn=$turn source=$alder field=head occurrence=1 first=4 last=4 start=26 last_start=26 end=31 text="alder"
@turn.span.6 turn.lexical_span turn=$turn source=$birch field=head occurrence=1 first=5 last=5 start=33 last_start=33 end=38 text="birch"
@turn.span.7 turn.lexical_span turn=$turn source=$cedar field=head occurrence=1 first=6 last=6 start=40 last_start=40 end=45 text="cedar"
@turn.span.8 turn.lexical_span turn=$turn source=$elm field=head occurrence=1 first=7 last=7 start=47 last_start=47 end=50 text="elm"
@turn.span.9 turn.lexical_span turn=$turn source=$fir field=head occurrence=1 first=8 last=8 start=52 last_start=52 end=55 text="fir"
@turn.span.10 turn.lexical_span turn=$turn source=$holly field=head occurrence=1 first=9 last=9 start=57 last_start=57 end=62 text="holly"
@turn.span.11 turn.lexical_span turn=$turn source=$maple field=head occurrence=1 first=10 last=10 start=64 last_start=64 end=69 text="maple"
@turn.span.12 turn.lexical_span turn=$turn source=$oak field=head occurrence=1 first=12 last=12 start=74 last_start=74 end=77 text="oak"
@turn.span.13 turn.lexical_span turn=$turn source=$group field=conjunction occurrence=1 first=11 last=11 start=70 last_start=70 end=73 text="and"
```

## Result

### Variant 1

```sop
@local sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.reshape clause=$request form=imperative verb="reformat" verb_span=$turn.span.1 pending_coordination=$group
@port0 sem.directive_relation turn=$turn directive=$local passage=$passage edge=$edge from=$request to=$alder policy=$directive.relation.with marker_span=$turn.span.4 target_span=$turn.span.5 group=$group conjunction_span=$turn.span.13 member=$alder member=$birch member=$cedar member=$elm member=$fir member=$holly member=$maple member=$oak
@port1 sem.directive_relation turn=$turn directive=$local passage=$passage edge=$edge from=$request to=$birch policy=$directive.relation.with marker_span=$turn.span.4 target_span=$turn.span.6 group=$group conjunction_span=$turn.span.13 member=$alder member=$birch member=$cedar member=$elm member=$fir member=$holly member=$maple member=$oak
@port2 sem.directive_relation turn=$turn directive=$local passage=$passage edge=$edge from=$request to=$cedar policy=$directive.relation.with marker_span=$turn.span.4 target_span=$turn.span.7 group=$group conjunction_span=$turn.span.13 member=$alder member=$birch member=$cedar member=$elm member=$fir member=$holly member=$maple member=$oak
@port3 sem.directive_relation turn=$turn directive=$local passage=$passage edge=$edge from=$request to=$elm policy=$directive.relation.with marker_span=$turn.span.4 target_span=$turn.span.8 group=$group conjunction_span=$turn.span.13 member=$alder member=$birch member=$cedar member=$elm member=$fir member=$holly member=$maple member=$oak
@port4 sem.directive_relation turn=$turn directive=$local passage=$passage edge=$edge from=$request to=$fir policy=$directive.relation.with marker_span=$turn.span.4 target_span=$turn.span.9 group=$group conjunction_span=$turn.span.13 member=$alder member=$birch member=$cedar member=$elm member=$fir member=$holly member=$maple member=$oak
@port5 sem.directive_relation turn=$turn directive=$local passage=$passage edge=$edge from=$request to=$holly policy=$directive.relation.with marker_span=$turn.span.4 target_span=$turn.span.10 group=$group conjunction_span=$turn.span.13 member=$alder member=$birch member=$cedar member=$elm member=$fir member=$holly member=$maple member=$oak
@port6 sem.directive_relation turn=$turn directive=$local passage=$passage edge=$edge from=$request to=$maple policy=$directive.relation.with marker_span=$turn.span.4 target_span=$turn.span.11 group=$group conjunction_span=$turn.span.13 member=$alder member=$birch member=$cedar member=$elm member=$fir member=$holly member=$maple member=$oak
@port7 sem.directive_relation turn=$turn directive=$local passage=$passage edge=$edge from=$request to=$oak policy=$directive.relation.with marker_span=$turn.span.4 target_span=$turn.span.12 group=$group conjunction_span=$turn.span.13 member=$alder member=$birch member=$cedar member=$elm member=$fir member=$holly member=$maple member=$oak
```
