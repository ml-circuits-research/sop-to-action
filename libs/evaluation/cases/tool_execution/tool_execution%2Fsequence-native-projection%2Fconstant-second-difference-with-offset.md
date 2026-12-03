---
id: "tool_execution/sequence-native-projection/constant-second-difference-with-offset"
stage: "tool_execution"
family: "sequence-native-projection"
origin: "eval/stages/computation-cases.mjs#tool_execution/sequence-native-projection/constant-second-difference-with-offset"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.clause form=imperative verb="Find"
@turn.input turn.input text="Sequence [4, 1, 0, 1] starts at index -2. Find the fifth value."
@goal plan.sequence_goal source=$q operation=project anchor="sequence" position=5 start=-2 explicit_start=true
@plan plan.sequence goal=$goal source=$q operation=project anchor="sequence" position=5 start=-2 explicit_start=true
@call tool.sequence input=$plan input=$turn.input
```

## Result

### Variant 1

```sop
@result tool.sequence_result invocation=$call status=sequence_quadratic start="-2" position="5" index="2" differences="−3, −1, 1" second_differences="2, 2" formula="a(x) = x²" value="4"
```
