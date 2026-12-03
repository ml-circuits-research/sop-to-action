---
id: "plan_refinement/extract-method-selection/exact-requested-budget"
stage: "plan_refinement"
family: "extract-method-selection"
origin: "eval/stages/extract-cases.mjs#plan_refinement/extract-method-selection/exact-requested-budget"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Summarize"
@turn.input turn.input text="Summarize the passage.\n\nBoxes are stacked. River sensors record nitrate levels. The florist delivered roses. River nitrate levels fell. Paint dried."
@passage turn.passage turn=$turn.input boundary="paragraph" directive_end=22 start=24 end=148 text="Boxes are stacked. River sensors record nitrate levels. The florist delivered roses. River nitrate levels fell. Paint dried."
@goal plan.extract_goal source=$clause passage=$passage mode=exact limit=3
```

## Result

### Variant 1

```sop
@step plan.extract_step goal=$goal passage=$passage method=$method.extract mode=exact limit=3
```
