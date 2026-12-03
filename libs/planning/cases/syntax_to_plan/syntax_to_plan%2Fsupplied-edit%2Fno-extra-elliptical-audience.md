---
id: "syntax_to_plan/supplied-edit/no-extra-elliptical-audience"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/no-extra-elliptical-audience"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Rewrite professionally for children: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=35 start=37 end=89 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="Rewrite" modifier="professionally"
@for syntax.relation from=$directive to=$audience marker="for"
@audience syntax.nominal head="children"
@nlu.envelope.edit nlu.source_envelope purpose=edit directive_role=affirmative_operation verb="rewrite" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$directive field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=7 text="Rewrite"
@turn.span.2 turn.lexical_span turn=$turn source=$directive field=modifier occurrence=1 first=1 last=1 start=8 last_start=8 end=22 text="professionally"
@turn.span.3 turn.lexical_span turn=$turn source=$for field=marker occurrence=1 first=2 last=2 start=23 last_start=23 end=26 text="for"
@turn.span.4 turn.lexical_span turn=$turn source=$audience field=head occurrence=1 first=3 last=3 start=27 last_start=27 end=35 text="children"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.edit clause=$directive verb="rewrite" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
# empty
```
