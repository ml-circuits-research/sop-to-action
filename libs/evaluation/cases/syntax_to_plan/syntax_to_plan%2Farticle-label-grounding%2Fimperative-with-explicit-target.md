---
id: "syntax_to_plan/article-label-grounding/imperative-with-explicit-target"
stage: "syntax_to_plan"
family: "article-label-grounding"
origin: "eval/stages/label-cases.mjs#syntax_to_plan/article-label-grounding/imperative-with-explicit-target"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Describe the water cycle."
@question syntax.clause form=imperative verb="Describe" complement=$target
@target syntax.nominal dependent="the" dependent="water" head="cycle"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$question relation=description label="the water cycle"
@alternative plan.label_alternative goal=$goal nominal=$target article="the" label="water cycle"
```
