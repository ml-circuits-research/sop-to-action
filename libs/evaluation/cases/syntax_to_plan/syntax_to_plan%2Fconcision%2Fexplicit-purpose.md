---
id: "syntax_to_plan/concision/explicit-purpose"
stage: "syntax_to_plan"
family: "concision"
origin: "eval/stages/concision-cases.mjs#syntax_to_plan/concision/explicit-purpose"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Edit this memo for concision: In order to reach the ferry, leave at dawn. Arrange the manifests in order to meet the filing requirement."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=28 start=30 end=136 text="In order to reach the ferry, leave at dawn. Arrange the manifests in order to meet the filing requirement."
@directive syntax.clause form=imperative verb="Edit" complement=$memo
@memo syntax.nominal head="memo" dependent="this"
@purpose syntax.nominal head="concision"
@for syntax.relation from=$directive to=$purpose marker="for"
@nlu.envelope.edit nlu.source_envelope purpose=edit directive_role=affirmative_operation verb="edit" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$directive field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=4 text="Edit"
@turn.span.2 turn.lexical_span turn=$turn source=$memo field=head occurrence=1 first=2 last=2 start=10 last_start=10 end=14 text="memo"
@turn.span.3 turn.lexical_span turn=$turn source=$memo field=dependent occurrence=1 first=1 last=1 start=5 last_start=5 end=9 text="this"
@turn.span.4 turn.lexical_span turn=$turn source=$purpose field=head occurrence=1 first=4 last=4 start=19 last_start=19 end=28 text="concision"
@turn.span.5 turn.lexical_span turn=$turn source=$for field=marker occurrence=1 first=3 last=3 start=15 last_start=15 end=18 text="for"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.edit clause=$directive verb="edit" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
@goal plan.edit_goal source=$directive passage=$passage requirement=concision
```
