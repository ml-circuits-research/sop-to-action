---
id: "syntax_to_plan/description-frames/explicit-meaning-preserves-term-article"
stage: "syntax_to_plan"
family: "description-frames"
origin: "eval/stages/description-cases.mjs#syntax_to_plan/description-frames/explicit-meaning-preserves-term-article"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Explain the meaning of the greenhouse effect."
@request syntax.clause form=imperative verb="Explain" complement=$wrapper
@wrapper syntax.nominal head="meaning" dependent="the"
@subject syntax.nominal head="effect" dependent="the" dependent="greenhouse"
@of syntax.relation marker="of" from=$wrapper to=$subject
```

## Result

### Variant 1

```sop
@goal plan.goal source=$request relation=kind_definition label="the greenhouse effect"
@alt plan.label_alternative goal=$goal nominal=$subject article="the" label="greenhouse effect"
```
