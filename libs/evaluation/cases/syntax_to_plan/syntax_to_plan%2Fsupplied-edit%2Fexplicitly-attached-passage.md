---
id: "syntax_to_plan/supplied-edit/explicitly-attached-passage"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/explicitly-attached-passage"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Please expand all the contractions in this text: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=47 start=49 end=101 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="expand" complement=$contractions discourse="Please"
@contractions syntax.nominal head="contractions" dependent="all" dependent="the"
@source syntax.nominal head="text" dependent="this"
@in syntax.relation from=$contractions to=$source marker="in"
@nlu.envelope.edit nlu.source_envelope purpose=edit directive_role=affirmative_operation verb="expand" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$directive field=verb occurrence=1 first=1 last=1 start=7 last_start=7 end=13 text="expand"
@turn.span.2 turn.lexical_span turn=$turn source=$directive field=discourse occurrence=1 first=0 last=0 start=0 last_start=0 end=6 text="Please"
@turn.span.3 turn.lexical_span turn=$turn source=$contractions field=head occurrence=1 first=4 last=4 start=22 last_start=22 end=34 text="contractions"
@turn.span.4 turn.lexical_span turn=$turn source=$contractions field=dependent occurrence=1 first=2 last=2 start=14 last_start=14 end=17 text="all"
@turn.span.5 turn.lexical_span turn=$turn source=$contractions field=dependent occurrence=2 first=3 last=3 start=18 last_start=18 end=21 text="the"
@turn.span.6 turn.lexical_span turn=$turn source=$source field=head occurrence=1 first=7 last=7 start=43 last_start=43 end=47 text="text"
@turn.span.7 turn.lexical_span turn=$turn source=$source field=dependent occurrence=1 first=6 last=6 start=38 last_start=38 end=42 text="this"
@turn.span.8 turn.lexical_span turn=$turn source=$in field=marker occurrence=1 first=5 last=5 start=35 last_start=35 end=37 text="in"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.edit clause=$directive verb="expand" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
@goal plan.edit_goal source=$directive passage=$passage requirement=expand_contractions
```
