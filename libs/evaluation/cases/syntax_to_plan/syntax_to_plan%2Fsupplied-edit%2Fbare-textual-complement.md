---
id: "syntax_to_plan/supplied-edit/bare-textual-complement"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/bare-textual-complement"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Rewrite email professionally: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=28 start=30 end=82 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="Rewrite" complement=$source modifier="professionally"
@source syntax.nominal head="email"
@nlu.envelope.edit nlu.source_envelope purpose=edit directive_role=affirmative_operation verb="rewrite" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$directive field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=7 text="Rewrite"
@turn.span.2 turn.lexical_span turn=$turn source=$directive field=modifier occurrence=1 first=2 last=2 start=14 last_start=14 end=28 text="professionally"
@turn.span.3 turn.lexical_span turn=$turn source=$source field=head occurrence=1 first=1 last=1 start=8 last_start=8 end=13 text="email"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.edit clause=$directive verb="rewrite" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
@goal plan.edit_goal source=$directive passage=$passage requirement=professional_register
```
