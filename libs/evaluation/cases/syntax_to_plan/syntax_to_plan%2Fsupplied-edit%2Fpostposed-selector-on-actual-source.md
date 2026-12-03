---
id: "syntax_to_plan/supplied-edit/postposed-selector-on-actual-source"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/postposed-selector-on-actual-source"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Expand the contractions in the note below: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=41 start=43 end=95 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="Expand" complement=$contractions modifier="below"
@contractions syntax.nominal head="contractions" dependent="the"
@source syntax.nominal head="note" dependent="the"
@in syntax.relation from=$contractions to=$source marker="in"
@nlu.envelope.edit nlu.source_envelope purpose=edit directive_role=affirmative_operation verb="expand" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$directive field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=6 text="Expand"
@turn.span.2 turn.lexical_span turn=$turn source=$directive field=modifier occurrence=1 first=6 last=6 start=36 last_start=36 end=41 text="below"
@turn.span.3 turn.lexical_span turn=$turn source=$contractions field=head occurrence=1 first=2 last=2 start=11 last_start=11 end=23 text="contractions"
@turn.span.4 turn.lexical_span turn=$turn source=$contractions field=dependent occurrence=1 first=1 last=1 start=7 last_start=7 end=10 text="the"
@turn.span.5 turn.lexical_span turn=$turn source=$source field=head occurrence=1 first=5 last=5 start=31 last_start=31 end=35 text="note"
@turn.span.6 turn.lexical_span turn=$turn source=$source field=dependent occurrence=1 first=4 last=4 start=27 last_start=27 end=30 text="the"
@turn.span.7 turn.lexical_span turn=$turn source=$in field=marker occurrence=1 first=3 last=3 start=24 last_start=24 end=26 text="in"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.edit clause=$directive verb="expand" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
@goal plan.edit_goal source=$directive passage=$passage requirement=expand_contractions
```
