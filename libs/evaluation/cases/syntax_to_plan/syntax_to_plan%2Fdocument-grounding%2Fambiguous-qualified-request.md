---
id: "syntax_to_plan/document-grounding/ambiguous-qualified-request"
stage: "syntax_to_plan"
family: "document-grounding"
origin: "eval/stages/document-grounding-cases.mjs#syntax_to_plan/document-grounding/ambiguous-qualified-request"
inputOrder: ["turn","write","document","to","recipient","purpose","ask","requested","of","invoice","turn.span.1","turn.span.2","turn.span.3","turn.span.4","turn.span.5","turn.span.6","turn.span.7","turn.span.8","turn.span.9","turn.span.10","turn.span.11","turn.span.12","phrase-policy","phrase","candidate"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@phrase-policy sem.nominal_phrase_policy marker="of" gap="^ *$"
```

## Request

```sop
@turn turn.input text="Write an email to Aleks to request a copy of the invoice."
@write syntax.clause form=imperative verb="Write" complement=$document
@document syntax.nominal head="email" dependent="an"
@to syntax.relation marker="to" from=$document to=$recipient
@recipient syntax.nominal head="Aleks"
@purpose syntax.relation marker="to" from=$write to=$ask
@ask syntax.clause form=nonfinite verb="request" complement=$requested
@requested syntax.nominal head="copy" dependent="a"
@of syntax.relation marker="of" from=$requested to=$invoice
@invoice syntax.nominal head="invoice" dependent="the"
@turn.span.1 turn.lexical_span turn=$turn source=$write field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=5 text="Write"
@turn.span.2 turn.lexical_span turn=$turn source=$document field=head occurrence=1 first=2 last=2 start=9 last_start=9 end=14 text="email"
@turn.span.3 turn.lexical_span turn=$turn source=$document field=dependent occurrence=1 first=1 last=1 start=6 last_start=6 end=8 text="an"
@turn.span.4 turn.lexical_span turn=$turn source=$to field=marker occurrence=1 first=3 last=3 start=15 last_start=15 end=17 text="to"
@turn.span.5 turn.lexical_span turn=$turn source=$recipient field=head occurrence=1 first=4 last=4 start=18 last_start=18 end=23 text="Aleks"
@turn.span.6 turn.lexical_span turn=$turn source=$purpose field=marker occurrence=1 first=5 last=5 start=24 last_start=24 end=26 text="to"
@turn.span.7 turn.lexical_span turn=$turn source=$ask field=verb occurrence=1 first=6 last=6 start=27 last_start=27 end=34 text="request"
@turn.span.8 turn.lexical_span turn=$turn source=$requested field=head occurrence=1 first=8 last=8 start=37 last_start=37 end=41 text="copy"
@turn.span.9 turn.lexical_span turn=$turn source=$requested field=dependent occurrence=1 first=7 last=7 start=35 last_start=35 end=36 text="a"
@turn.span.10 turn.lexical_span turn=$turn source=$of field=marker occurrence=1 first=9 last=9 start=42 last_start=42 end=44 text="of"
@turn.span.11 turn.lexical_span turn=$turn source=$invoice field=head occurrence=1 first=11 last=11 start=49 last_start=49 end=56 text="invoice"
@turn.span.12 turn.lexical_span turn=$turn source=$invoice field=dependent occurrence=1 first=10 last=10 start=45 last_start=45 end=48 text="the"
@phrase sem.nominal_phrase turn=$turn root=$requested governor=$ask role=complement policy=$phrase-policy nominal=$requested nominal=$invoice relation=$of span=$turn.span.8 span=$turn.span.9 span=$turn.span.10 span=$turn.span.11 span=$turn.span.12 start=35 end=56 text="a copy of the invoice"
@candidate sem.nominal_phrase turn=$turn root=$requested governor=$ask role=complement policy=$phrase-policy nominal=$requested nominal=$invoice relation=$of span=$turn.span.8 span=$turn.span.9 span=$turn.span.10 span=$turn.span.11 span=$turn.span.12 start=35 end=56 text="a copy of the invoice"
```

## Result

### Variant 1

```sop
@goal plan.document_goal request=$turn clause=$write artifact=$document format=email
@audience plan.document_role goal=$goal role=audience value="Aleks" evidence=$to target=$recipient
@missing plan.document_hole goal=$goal reason=missing_content
@uncovered-act plan.document_hole goal=$goal reason=unbound_scope evidence=$ask
@uncovered-object plan.document_hole goal=$goal reason=unbound_scope evidence=$requested
@uncovered-target plan.document_hole goal=$goal reason=unbound_scope evidence=$invoice
@uncovered-purpose plan.document_hole goal=$goal reason=unbound_scope evidence=$purpose
@uncovered-qualifier plan.document_hole goal=$goal reason=unbound_scope evidence=$of
```
