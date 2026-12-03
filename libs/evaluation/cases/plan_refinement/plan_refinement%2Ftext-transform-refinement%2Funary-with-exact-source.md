---
id: "plan_refinement/text-transform-refinement/unary-with-exact-source"
stage: "plan_refinement"
family: "text-transform-refinement"
origin: "eval/stages/computation-cases.mjs#plan_refinement/text-transform-refinement/unary-with-exact-source"
variants: [{"name":"Expected output","mode":"pattern","absent":{"step":["argument"]}}]
---

## Context

```sop
# empty
```

## Request

```sop
@say syntax.clause form=imperative verb="Repeat" complement=$body
@body syntax.nominal head="literal"
@turn.input turn.input text="Repeat: “Quiet, please!”"
@goal plan.text_goal source=$turn.input syntax=$say mode=repeat text="Quiet, please!"
```

## Result

### Variant 1

```sop
@step plan.text_step goal=$goal mode=repeat text="Quiet, please!"
```
