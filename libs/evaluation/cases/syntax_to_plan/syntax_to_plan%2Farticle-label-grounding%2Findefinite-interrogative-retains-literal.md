---
id: "syntax_to_plan/article-label-grounding/indefinite-interrogative-retains-literal"
stage: "syntax_to_plan"
family: "article-label-grounding"
origin: "eval/stages/label-cases.mjs#syntax_to_plan/article-label-grounding/indefinite-interrogative-retains-literal"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is a moon"
@question syntax.clause form=interrogative verb="is" subject=$target complement=$wh
@wh syntax.nominal head="What"
@target syntax.nominal dependent="a" head="moon"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$question relation=description label="a moon"
@alternative plan.label_alternative goal=$goal nominal=$target article="a" label="moon"
```
