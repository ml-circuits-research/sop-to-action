---
id: "syntax_to_plan/article-label-grounding/indefinite-imperative-retains-literal"
stage: "syntax_to_plan"
family: "article-label-grounding"
origin: "eval/stages/label-cases.mjs#syntax_to_plan/article-label-grounding/indefinite-imperative-retains-literal"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Describe an atom"
@question syntax.clause form=imperative verb="Describe" complement=$target
@target syntax.nominal dependent="an" head="atom"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$question relation=description label="an atom"
@alternative plan.label_alternative goal=$goal nominal=$target article="an" label="atom"
```
