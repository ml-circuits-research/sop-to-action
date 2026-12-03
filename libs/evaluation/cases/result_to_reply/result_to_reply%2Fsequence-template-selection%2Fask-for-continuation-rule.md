---
id: "result_to_reply/sequence-template-selection/ask-for-continuation-rule"
stage: "result_to_reply"
family: "sequence-template-selection"
origin: "eval/stages/computation-cases.mjs#result_to_reply/sequence-template-selection/ask-for-continuation-rule"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.clause form=imperative verb="Find"
@turn.input turn.input text="Find the 7th value of the sequence [3, 5, 12, 17]."
@goal plan.sequence_goal source=$q operation=project anchor="sequence" position=7 start=1 explicit_start=false
@plan plan.sequence goal=$goal source=$q operation=project anchor="sequence" position=7 start=1 explicit_start=false
@call tool.sequence input=$plan input=$turn.input
@result tool.sequence_result invocation=$call status=sequence_no_model start="1" position="7" index="7" differences="2, 7, 5"
```

## Result

### Variant 1

```sop
@render cnl.render input=$result input=$sequence.no_model
```
