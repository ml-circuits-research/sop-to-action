---
id: "syntax_to_plan/supplied-edit/unresolved-split-deictic-adverb"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/unresolved-split-deictic-adverb"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Rephrase the below more professionally: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=38 start=40 end=92 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="Rephrase" complement=$article
@article syntax.nominal head="the"
@deictic syntax.relation from=$directive to=$adverb marker="below"
@adverb syntax.nominal head="professionally" dependent="more"
@nlu.envelope.edit nlu.source_envelope purpose=edit directive_role=affirmative_operation verb="rephrase" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$directive field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=8 text="Rephrase"
@turn.span.2 turn.lexical_span turn=$turn source=$article field=head occurrence=1 first=1 last=1 start=9 last_start=9 end=12 text="the"
@turn.span.3 turn.lexical_span turn=$turn source=$deictic field=marker occurrence=1 first=2 last=2 start=13 last_start=13 end=18 text="below"
@turn.span.4 turn.lexical_span turn=$turn source=$adverb field=head occurrence=1 first=4 last=4 start=24 last_start=24 end=38 text="professionally"
@turn.span.5 turn.lexical_span turn=$turn source=$adverb field=dependent occurrence=1 first=3 last=3 start=19 last_start=19 end=23 text="more"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.edit clause=$directive verb="rephrase" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
# empty
```
