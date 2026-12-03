---
id: "syntax_to_plan/supplied-edit/unresolved-degree-attached-to-deictic-adverb"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/unresolved-degree-attached-to-deictic-adverb"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Revise the below more formally: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=30 start=32 end=84 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="Revise" complement=$source
@source syntax.nominal head="formally" dependent="the" dependent="below" dependent="more"
@nlu.envelope.edit nlu.source_envelope purpose=edit directive_role=affirmative_operation verb="revise" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$directive field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=6 text="Revise"
@turn.span.2 turn.lexical_span turn=$turn source=$source field=head occurrence=1 first=4 last=4 start=22 last_start=22 end=30 text="formally"
@turn.span.3 turn.lexical_span turn=$turn source=$source field=dependent occurrence=1 first=1 last=1 start=7 last_start=7 end=10 text="the"
@turn.span.4 turn.lexical_span turn=$turn source=$source field=dependent occurrence=2 first=2 last=2 start=11 last_start=11 end=16 text="below"
@turn.span.5 turn.lexical_span turn=$turn source=$source field=dependent occurrence=3 first=3 last=3 start=17 last_start=17 end=21 text="more"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.edit clause=$directive verb="revise" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
# empty
```
