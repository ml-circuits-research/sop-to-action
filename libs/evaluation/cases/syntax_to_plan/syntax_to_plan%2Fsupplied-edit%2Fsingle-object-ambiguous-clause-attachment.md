---
id: "syntax_to_plan/supplied-edit/single-object-ambiguous-clause-attachment"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/single-object-ambiguous-clause-attachment"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Expand contractions in this text: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=32 start=34 end=86 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="Expand" complement=$contractions
@contractions syntax.nominal head="contractions"
@source syntax.nominal head="text" dependent="this"
@in syntax.relation from=$directive to=$source marker="in" attachment=ambiguous
@nlu.envelope.edit nlu.source_envelope purpose=edit directive_role=affirmative_operation verb="expand" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$directive field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=6 text="Expand"
@turn.span.2 turn.lexical_span turn=$turn source=$contractions field=head occurrence=1 first=1 last=1 start=7 last_start=7 end=19 text="contractions"
@turn.span.3 turn.lexical_span turn=$turn source=$source field=head occurrence=1 first=4 last=4 start=28 last_start=28 end=32 text="text"
@turn.span.4 turn.lexical_span turn=$turn source=$source field=dependent occurrence=1 first=3 last=3 start=23 last_start=23 end=27 text="this"
@turn.span.5 turn.lexical_span turn=$turn source=$in field=marker occurrence=1 first=2 last=2 start=20 last_start=20 end=22 text="in"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.edit clause=$directive verb="expand" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
@goal plan.edit_goal source=$directive passage=$passage requirement=expand_contractions
```
