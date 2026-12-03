---
id: "syntax_to_semantics/answer-obligation/leading-command-cannot-split-empty-content"
stage: "syntax_to_semantics"
family: "answer-obligation"
origin: "eval/stages/answer-obligation-cases.mjs#syntax_to_semantics/answer-obligation/leading-command-cannot-split-empty-content"
withoutDefaults: ["nominal.phrase.policy"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Answer in one sentence: What is mycelium?"
@answer syntax.clause form=imperative verb="Answer"
@relation syntax.relation from=$answer to=$form marker="in"
@form syntax.nominal head="sentence" dependent="one"
@what syntax.nominal head="What"
@question syntax.clause form=interrogative verb="is" complement=$what subject=$referent
@referent syntax.nominal head="mycelium"
@turn.span.1 turn.lexical_span turn=$turn source=$answer field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=6 text="Answer"
@turn.span.2 turn.lexical_span turn=$turn source=$relation field=marker occurrence=1 first=1 last=1 start=7 last_start=7 end=9 text="in"
@turn.span.3 turn.lexical_span turn=$turn source=$form field=head occurrence=1 first=3 last=3 start=14 last_start=14 end=22 text="sentence"
@turn.span.4 turn.lexical_span turn=$turn source=$form field=dependent occurrence=1 first=2 last=2 start=10 last_start=10 end=13 text="one"
@turn.span.5 turn.lexical_span turn=$turn source=$what field=head occurrence=1 first=4 last=4 start=24 last_start=24 end=28 text="What"
@turn.span.6 turn.lexical_span turn=$turn source=$question field=verb occurrence=1 first=5 last=5 start=29 last_start=29 end=31 text="is"
@turn.span.7 turn.lexical_span turn=$turn source=$referent field=head occurrence=1 first=6 last=6 start=32 last_start=32 end=40 text="mycelium"
```

## Result

### Variant 1

```sop
# empty
```
