---
id: "syntax_to_semantics/answer-obligation/new-surface-verb-from-policy"
stage: "syntax_to_semantics"
family: "answer-obligation"
origin: "eval/stages/answer-obligation-cases.mjs#syntax_to_semantics/answer-obligation/new-surface-verb-from-policy"
withoutDefaults: ["nominal.phrase.policy","answer.verbs"]
inputOrder: ["turn","what","question","referent","answer","relation","form","turn.span.1","turn.span.2","turn.span.3","turn.span.4","turn.span.5","turn.span.6","turn.span.7","answer.verbs"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@answer.verbs graph.value_class member="present"
```

## Request

```sop
@turn turn.input text="What is mycelium? Present in one sentence."
@what syntax.nominal head="What"
@question syntax.clause form=interrogative verb="is" complement=$what subject=$referent
@referent syntax.nominal head="mycelium"
@answer syntax.clause form=imperative verb="Present"
@relation syntax.relation from=$question to=$form marker="in"
@form syntax.nominal head="sentence" dependent="one"
@turn.span.1 turn.lexical_span turn=$turn source=$what field=head occurrence=1 first=0 last=0 start=0 last_start=0 end=4 text="What"
@turn.span.2 turn.lexical_span turn=$turn source=$question field=verb occurrence=1 first=1 last=1 start=5 last_start=5 end=7 text="is"
@turn.span.3 turn.lexical_span turn=$turn source=$referent field=head occurrence=1 first=2 last=2 start=8 last_start=8 end=16 text="mycelium"
@turn.span.4 turn.lexical_span turn=$turn source=$answer field=verb occurrence=1 first=3 last=3 start=18 last_start=18 end=25 text="Present"
@turn.span.5 turn.lexical_span turn=$turn source=$relation field=marker occurrence=1 first=4 last=4 start=26 last_start=26 end=28 text="in"
@turn.span.6 turn.lexical_span turn=$turn source=$form field=head occurrence=1 first=6 last=6 start=33 last_start=33 end=41 text="sentence"
@turn.span.7 turn.lexical_span turn=$turn source=$form field=dependent occurrence=1 first=5 last=5 start=29 last_start=29 end=32 text="one"
```

## Result

### Variant 1

```sop
@surface sem.surface_relation turn=$turn edge=$relation parser_owner=$question surface_owner=$answer target=$form mode=projected policy=$surface.answer root=$question path=$question path=$referent path=$what
@obligation sem.answer_obligation owner=$answer nominal=$form relation=$relation surface_relation=$surface kind=$answer.kind.sentence
@region tool.request_region_result turn=$turn owner=$answer status=verified start=0 end=18 text="What is mycelium? "
```
