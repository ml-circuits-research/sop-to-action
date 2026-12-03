---
id: "syntax_to_plan/supplied-edit/rewrite-by-expansion"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/rewrite-by-expansion"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Rewrite this text by expanding the contractions: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=47 start=49 end=101 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="Rewrite" complement=$source
@source syntax.nominal head="text" dependent="this"
@by syntax.relation from=$directive to=$action marker="by"
@action syntax.clause form=nonfinite verb="expanding" complement=$contractions
@contractions syntax.nominal head="contractions" dependent="the"
@nlu.envelope.edit nlu.source_envelope purpose=edit directive_role=affirmative_operation verb="rewrite" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$directive field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=7 text="Rewrite"
@turn.span.2 turn.lexical_span turn=$turn source=$source field=head occurrence=1 first=2 last=2 start=13 last_start=13 end=17 text="text"
@turn.span.3 turn.lexical_span turn=$turn source=$source field=dependent occurrence=1 first=1 last=1 start=8 last_start=8 end=12 text="this"
@turn.span.4 turn.lexical_span turn=$turn source=$by field=marker occurrence=1 first=3 last=3 start=18 last_start=18 end=20 text="by"
@turn.span.5 turn.lexical_span turn=$turn source=$action field=verb occurrence=1 first=4 last=4 start=21 last_start=21 end=30 text="expanding"
@turn.span.6 turn.lexical_span turn=$turn source=$contractions field=head occurrence=1 first=6 last=6 start=35 last_start=35 end=47 text="contractions"
@turn.span.7 turn.lexical_span turn=$turn source=$contractions field=dependent occurrence=1 first=5 last=5 start=31 last_start=31 end=34 text="the"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.edit clause=$directive verb="rewrite" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
@goal plan.edit_goal source=$directive passage=$passage requirement=expand_contractions
```
