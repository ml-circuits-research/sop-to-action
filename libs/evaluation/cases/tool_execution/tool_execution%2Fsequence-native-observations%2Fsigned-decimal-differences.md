---
id: "tool_execution/sequence-native-observations/signed-decimal-differences"
stage: "tool_execution"
family: "sequence-native-observations"
origin: "eval/stages/computation-cases.mjs#tool_execution/sequence-native-observations/signed-decimal-differences"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.clause form=fragment complement=$rate
@rate syntax.nominal head="rate"
@of syntax.relation from=$rate to=$change marker="of"
@change syntax.nominal head="change"
@turn.input turn.input text="Rate of change [-3, 1, 2.5]"
@goal plan.sequence_goal source=$q operation=differences anchor="change" extended_anchor="change of"
@plan plan.sequence goal=$goal source=$q operation=differences anchor="change" extended_anchor="change of"
@call tool.sequence input=$plan input=$turn.input
```

## Result

### Variant 1

```sop
@result tool.sequence_result invocation=$call status=sequence_difference span_start=15 span_end=27 values="4, 1.5"
```
