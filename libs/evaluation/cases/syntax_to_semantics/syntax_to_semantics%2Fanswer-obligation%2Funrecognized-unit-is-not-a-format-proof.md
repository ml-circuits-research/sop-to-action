---
id: "syntax_to_semantics/answer-obligation/unrecognized-unit-is-not-a-format-proof"
stage: "syntax_to_semantics"
family: "answer-obligation"
origin: "eval/stages/answer-obligation-cases.mjs#syntax_to_semantics/answer-obligation/unrecognized-unit-is-not-a-format-proof"
withoutDefaults: ["nominal.phrase.policy"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is mycelium? Answer in one chapter."
@what syntax.nominal head="What"
@question syntax.clause form=interrogative verb="is" complement=$what subject=$referent
@referent syntax.nominal head="mycelium"
@answer syntax.clause form=imperative verb="Answer"
@relation syntax.relation from=$answer to=$form marker="in"
@form syntax.nominal head="chapter" dependent="one"
@turn.span.1 turn.lexical_span turn=$turn source=$what field=head occurrence=1 first=0 last=0 start=0 last_start=0 end=4 text="What"
@turn.span.2 turn.lexical_span turn=$turn source=$question field=verb occurrence=1 first=1 last=1 start=5 last_start=5 end=7 text="is"
@turn.span.3 turn.lexical_span turn=$turn source=$referent field=head occurrence=1 first=2 last=2 start=8 last_start=8 end=16 text="mycelium"
@turn.span.4 turn.lexical_span turn=$turn source=$answer field=verb occurrence=1 first=3 last=3 start=18 last_start=18 end=24 text="Answer"
@turn.span.5 turn.lexical_span turn=$turn source=$relation field=marker occurrence=1 first=4 last=4 start=25 last_start=25 end=27 text="in"
@turn.span.6 turn.lexical_span turn=$turn source=$form field=head occurrence=1 first=6 last=6 start=32 last_start=32 end=39 text="chapter"
@turn.span.7 turn.lexical_span turn=$turn source=$form field=dependent occurrence=1 first=5 last=5 start=28 last_start=28 end=31 text="one"
```

## Result

### Variant 1

```sop
@surface sem.surface_relation turn=$turn edge=$relation parser_owner=$answer surface_owner=$answer target=$form mode=written policy=$surface.answer
```
