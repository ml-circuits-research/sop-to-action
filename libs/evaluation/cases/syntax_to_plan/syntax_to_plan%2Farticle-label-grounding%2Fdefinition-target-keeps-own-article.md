---
id: "syntax_to_plan/article-label-grounding/definition-target-keeps-own-article"
stage: "syntax_to_plan"
family: "article-label-grounding"
origin: "eval/stages/label-cases.mjs#syntax_to_plan/article-label-grounding/definition-target-keeps-own-article"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Give a definition of the water cycle."
@question syntax.clause form=imperative verb="Give" complement=$wrapper
@wrapper syntax.nominal head="definition" dependent="a"
@target syntax.nominal dependent="the" dependent="water" head="cycle"
@subject syntax.relation marker="of" from=$wrapper to=$target
```

## Result

### Variant 1

```sop
@goal plan.goal source=$question relation=kind_definition label="the water cycle"
@alternative plan.label_alternative goal=$goal nominal=$target article="the" label="water cycle"
```
