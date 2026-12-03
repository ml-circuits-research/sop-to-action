---
id: "plan_refinement/extract-required-content/collects-requirements-from-selected-artifact"
stage: "plan_refinement"
family: "extract-required-content"
origin: "eval/stages/extract-cases.mjs#plan_refinement/extract-required-content/collects-requirements-from-selected-artifact"
inputOrder: ["passage","header","action","clause","goal"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@passage session.artifact kind=email turn=1 reply_id="delivered" evidence_id="rendered" required_count=2 text="To: Mira\n\nThe committee met. Please send the agenda. Thanks again."
@header session.required_unit artifact=$passage role=content predicate=preserve argument="example" origin_id="header" origin_turn=1 budget=structural start=0 end=10 text="To: Mira\n\n"
@action session.required_unit artifact=$passage role=content predicate=preserve argument="example" origin_id="action" origin_turn=1 budget=sentence start=29 end=52 text="Please send the agenda."
```

## Request

```sop
@clause syntax.clause form=imperative verb="Shorten"
@goal plan.extract_goal source=$clause passage=$passage mode=exact limit=1 strict_reduction=true
```

## Result

### Variant 1

```sop
@step plan.extract_step goal=$goal passage=$passage method=$method.extract mode=exact limit=1 strict_reduction=true required_unit=$action required_unit=$header
```
