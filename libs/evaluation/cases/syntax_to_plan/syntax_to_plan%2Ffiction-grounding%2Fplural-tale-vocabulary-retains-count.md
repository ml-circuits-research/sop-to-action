---
id: "syntax_to_plan/fiction-grounding/plural-tale-vocabulary-retains-count"
stage: "syntax_to_plan"
family: "fiction-grounding"
origin: "eval/stages/fiction-grounding-cases.mjs#syntax_to_plan/fiction-grounding/plural-tale-vocabulary-retains-count"
variants: [{"name":"Expected output","mode":"pattern","absent":{"goal":["topic","topic_source","name_source","size"]}}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Prepare three tales."
@request syntax.clause form=imperative verb="Prepare" complement=$object
@object syntax.nominal head="tales" dependent="three"
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$object artifact=story count=3
```
