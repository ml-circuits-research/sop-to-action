---
id: "syntax_to_plan/article-label-grounding/definition-wrapper-cannot-supply-article"
stage: "syntax_to_plan"
family: "article-label-grounding"
origin: "eval/stages/label-cases.mjs#syntax_to_plan/article-label-grounding/definition-wrapper-cannot-supply-article"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Give a definition of water cycle."
@question syntax.clause form=imperative verb="Give" complement=$wrapper
@wrapper syntax.nominal head="definition" dependent="a"
@target syntax.nominal dependent="water" head="cycle"
@subject syntax.relation marker="of" from=$wrapper to=$target
```

## Result

### Variant 1

```sop
@goal plan.goal source=$question relation=kind_definition label="water cycle"
```
