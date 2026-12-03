---
id: "syntax_to_plan/description-frames/direct-nominal-preserves-article-and-case"
stage: "syntax_to_plan"
family: "description-frames"
origin: "eval/stages/description-cases.mjs#syntax_to_plan/description-frames/direct-nominal-preserves-article-and-case"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Describe the Great Barrier Reef."
@request syntax.clause form=imperative verb="Describe" complement=$subject
@subject syntax.nominal head="Reef" dependent="the" dependent="Great" dependent="Barrier"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$request relation=description label="the Great Barrier Reef"
```
