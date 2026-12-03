---
id: "syntax_to_plan/supplied-edit/compound-result-modifiers-are-obligations"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/compound-result-modifiers-are-obligations"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Rewrite to be pithier and more professional: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=43 start=45 end=97 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="Rewrite"
@to syntax.relation from=$directive to=$effect marker="to"
@effect syntax.clause form=nonfinite verb="be" discourse="and" modifier="pithier" modifier="more" modifier="professional"
@nlu.envelope.edit nlu.source_envelope purpose=edit directive_role=affirmative_operation verb="rewrite" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$directive field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=7 text="Rewrite"
@turn.span.2 turn.lexical_span turn=$turn source=$to field=marker occurrence=1 first=1 last=1 start=8 last_start=8 end=10 text="to"
@turn.span.3 turn.lexical_span turn=$turn source=$effect field=verb occurrence=1 first=2 last=2 start=11 last_start=11 end=13 text="be"
@turn.span.4 turn.lexical_span turn=$turn source=$effect field=discourse occurrence=1 first=4 last=4 start=22 last_start=22 end=25 text="and"
@turn.span.5 turn.lexical_span turn=$turn source=$effect field=modifier occurrence=1 first=3 last=3 start=14 last_start=14 end=21 text="pithier"
@turn.span.6 turn.lexical_span turn=$turn source=$effect field=modifier occurrence=2 first=5 last=5 start=26 last_start=26 end=30 text="more"
@turn.span.7 turn.lexical_span turn=$turn source=$effect field=modifier occurrence=3 first=6 last=6 start=31 last_start=31 end=43 text="professional"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.edit clause=$directive verb="rewrite" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
# empty
```
