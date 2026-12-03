---
id: "result_to_reply/unplanned-bound/recognized-count-and-artifact"
stage: "result_to_reply"
family: "unplanned-bound"
origin: "eval/stages/unplanned-bound-cases.mjs#result_to_reply/unplanned-bound/recognized-count-and-artifact"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Create a four-sentence outline."
@clause syntax.clause form=imperative verb="Create" complement=$obj
@obj syntax.nominal head="outline" dependent="a" dependent="four" dependent="sentence"
@goal plan.artifact_goal source=$clause object=$obj artifact=outline
@bound plan.output_bound goal=$goal source=$obj unit=sentence min=4 max=4
```

## Result

### Variant 1

```sop
@message cnl.unplanned_bound goal=$goal bound=$bound artifact=outline count=4
@answer cnl.render input=$message input=$template.unplanned_bound
```
