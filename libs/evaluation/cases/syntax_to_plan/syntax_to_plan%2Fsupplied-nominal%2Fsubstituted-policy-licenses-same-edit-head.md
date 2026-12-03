---
id: "syntax_to_plan/supplied-nominal/substituted-policy-licenses-same-edit-head"
stage: "syntax_to_plan"
family: "supplied-nominal"
origin: "eval/stages/extract-cases.mjs#syntax_to_plan/supplied-nominal/substituted-policy-licenses-same-edit-head"
withoutDefaults: ["supplied.nominal.source_nouns"]
inputOrder: ["turn","passage","clause","object","nlu.envelope.edit","turn.span.1","turn.span.2","turn.span.3","turn.span.4","witness","supplied.nominal.source_nouns"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@supplied.nominal.source_nouns graph.value_class member="briefing"
```

## Request

```sop
@turn turn.input text="Rewrite this briefing formally: Compare the two cities. What is their population?"
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=30 start=32 end=81 text="Compare the two cities. What is their population?"
@clause syntax.clause form=imperative verb="Rewrite" complement=$object modifier="formally"
@object syntax.nominal head="briefing" dependent="this"
@nlu.envelope.edit nlu.source_envelope purpose=edit directive_role=affirmative_operation verb="rewrite" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$clause field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=7 text="Rewrite"
@turn.span.2 turn.lexical_span turn=$turn source=$clause field=modifier occurrence=1 first=3 last=3 start=22 last_start=22 end=30 text="formally"
@turn.span.3 turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=2 last=2 start=13 last_start=13 end=21 text="briefing"
@turn.span.4 turn.lexical_span turn=$turn source=$object field=dependent occurrence=1 first=1 last=1 start=8 last_start=8 end=12 text="this"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.edit clause=$clause verb="rewrite" verb_span=$turn.span.1 form=imperative
```

## Result

### Variant 1

```sop
@goal plan.edit_goal source=$clause passage=$passage requirement=formal_register
```
