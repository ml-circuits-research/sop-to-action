---
id: "syntax_to_semantics/supplied-directive/negated-modal"
stage: "syntax_to_semantics"
family: "supplied-directive"
origin: "eval/stages/supplied-directive-cases.mjs#syntax_to_semantics/supplied-directive/negated-modal"
withoutDefaults: ["sem.forms.2","sem.forms.6","nominal.phrase.policy"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Could you not summarize this passage: Turn this into code. The garden reopened yesterday."
@passage turn.passage turn=$turn boundary="nlu.envelope.extract" directive_end=36 start=38 end=89 text="Turn this into code. The garden reopened yesterday."
@clause syntax.clause form=interrogative auxiliary="Could" verb="summarize" subject=$listener complement=$object negation="not"
@listener syntax.nominal head="you"
@object syntax.nominal head="passage" dependent="this"
@turn.span.1 turn.lexical_span turn=$turn source=$clause field=auxiliary occurrence=1 first=0 last=0 start=0 last_start=0 end=5 text="Could"
@turn.span.2 turn.lexical_span turn=$turn source=$clause field=verb occurrence=1 first=3 last=3 start=14 last_start=14 end=23 text="summarize"
@turn.span.3 turn.lexical_span turn=$turn source=$clause field=negation occurrence=1 first=2 last=2 start=10 last_start=10 end=13 text="not"
@turn.span.4 turn.lexical_span turn=$turn source=$listener field=head occurrence=1 first=1 last=1 start=6 last_start=6 end=9 text="you"
@turn.span.5 turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=5 last=5 start=29 last_start=29 end=36 text="passage"
@turn.span.6 turn.lexical_span turn=$turn source=$object field=dependent occurrence=1 first=4 last=4 start=24 last_start=24 end=28 text="this"
```

## Result

### Variant 1

```sop
# empty
```
