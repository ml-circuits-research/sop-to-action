---
id: "expression_validation/exploration-batch/argument-layout/6752fd90"
stage: "expression_validation"
family: "argument-layout"
origin: "eval/stages/action-application-cases.mjs#expression_validation/action-application/changed-needle-cannot-seal; intervention removes tool.action_layout_result with its dependent input closure"
resultPolicy: "exploration"
expectation: "negative"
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
@arg.1 tool.action_argument_source role=$action.count.needle owner=$object anchor=$turn.input.span.2 codec=quoted
@arg.2 tool.action_argument_source role=$action.count.haystack owner=$target anchor=$turn.input.span.4 codec=quoted
@layout.initial tool.verify_action_layout turn=$turn.input action=$act policy=$action.layout.default header=$turn.input.span.1 header=$turn.input.span.3 argument=$arg.1 argument=$arg.2 input=$turn.input input=$action.layout.default input=$act input=$arg.1 input=$arg.2 input=$turn.input.span.1 input=$turn.input.span.3 input=$action.count.needle input=$action.count.haystack input=$object input=$target input=$turn.input.span.2 input=$turn.input.span.4 input=$edge
@receipt.layout.initial exec.receipt scope=syntax_to_semantics operation=tool.verify_action_layout activation=layout.initial writes=layout.initial.result writes=layout.initial.value.0 writes=layout.initial.value.1 writes=layout.initial.anchor.0 writes=layout.initial.anchor.1 writes=layout.initial.anchor.2 writes=layout.initial.anchor.3
@layout.rechecked tool.verify_action_layout turn=$turn.input action=$act policy=$action.layout.default header=$turn.input.span.1 header=$turn.input.span.3 argument=$arg.1 argument=$arg.2 input=$turn.input input=$action.layout.default input=$act input=$arg.1 input=$arg.2 input=$turn.input.span.1 input=$turn.input.span.3 input=$action.count.needle input=$action.count.haystack input=$object input=$target input=$turn.input.span.2 input=$turn.input.span.4 input=$edge
@receipt.layout.rechecked exec.receipt scope=expression_analysis operation=tool.verify_action_layout activation=layout.rechecked writes=layout.rechecked.result writes=layout.rechecked.value.0 writes=layout.rechecked.value.1 writes=layout.rechecked.anchor.0 writes=layout.rechecked.anchor.1 writes=layout.rechecked.anchor.2 writes=layout.rechecked.anchor.3
```

## Checks

### Forbidden

```sop
@unlicensed ground.application_verified
```
