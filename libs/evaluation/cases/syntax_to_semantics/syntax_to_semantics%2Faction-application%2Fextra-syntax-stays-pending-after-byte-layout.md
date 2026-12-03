---
id: "syntax_to_semantics/action-application/extra-syntax-stays-pending-after-byte-layout"
stage: "syntax_to_semantics"
family: "action-application"
origin: "eval/stages/action-application-cases.mjs#syntax_to_semantics/action-application/extra-syntax-stays-pending-after-byte-layout"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@act syntax.clause form=imperative verb="Count" complement=$object
@object syntax.nominal head="ab"
@edge syntax.relation marker="in" from=$act to=$target
@target syntax.nominal head="abab"
@turn.input turn.input text="Count \"ab\" in \"abab\"."
@turn.input.span.1 turn.lexical_span turn=$turn.input source=$act field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=5 text="Count"
@turn.input.span.2 turn.lexical_span turn=$turn.input source=$object field=head occurrence=1 first=1 last=1 start=7 last_start=7 end=9 text="ab"
@turn.input.span.3 turn.lexical_span turn=$turn.input source=$edge field=marker occurrence=1 first=2 last=2 start=11 last_start=11 end=13 text="in"
@turn.input.span.4 turn.lexical_span turn=$turn.input source=$target field=head occurrence=1 first=3 last=3 start=15 last_start=15 end=19 text="abab"
@other syntax.clause form=imperative verb="Translate"
```

## Result

### Variant 1

```sop
@arg.1 tool.action_argument_source role=$action.count.needle owner=$object anchor=$turn.input.span.2 codec=quoted
@arg.2 tool.action_argument_source role=$action.count.haystack owner=$target anchor=$turn.input.span.4 codec=quoted
@needle.phrase sem.nominal_phrase turn=$turn.input root=$object governor=$act role=complement text="ab"
@source.phrase sem.nominal_phrase turn=$turn.input root=$target governor=$edge role=relation_target text="abab"
@layout tool.action_layout_result turn=$turn.input status=verified value=$needle value=$haystack
@needle tool.action_source_value role=$action.count.needle owner=$object text="ab" argument=$arg.1
@haystack tool.action_source_value role=$action.count.haystack owner=$target text="abab" argument=$arg.2
```
