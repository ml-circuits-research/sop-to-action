---
id: "syntax_to_plan/supplied-edit/no-implicit-pronoun-antecedent"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/no-implicit-pronoun-antecedent"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Rewrite to make it more professional: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=36 start=38 end=90 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="Rewrite"
@to syntax.relation from=$directive to=$make marker="to"
@make syntax.clause form=nonfinite verb="make" complement=$it modifier="more" modifier="professional"
@it syntax.nominal head="it"
@nlu.envelope.edit nlu.source_envelope purpose=edit directive_role=affirmative_operation verb="rewrite" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$directive field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=7 text="Rewrite"
@turn.span.2 turn.lexical_span turn=$turn source=$to field=marker occurrence=1 first=1 last=1 start=8 last_start=8 end=10 text="to"
@turn.span.3 turn.lexical_span turn=$turn source=$make field=verb occurrence=1 first=2 last=2 start=11 last_start=11 end=15 text="make"
@turn.span.4 turn.lexical_span turn=$turn source=$make field=modifier occurrence=1 first=4 last=4 start=19 last_start=19 end=23 text="more"
@turn.span.5 turn.lexical_span turn=$turn source=$make field=modifier occurrence=2 first=5 last=5 start=24 last_start=24 end=36 text="professional"
@turn.span.6 turn.lexical_span turn=$turn source=$it field=head occurrence=1 first=3 last=3 start=16 last_start=16 end=18 text="it"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.edit clause=$directive verb="rewrite" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
# empty
```
