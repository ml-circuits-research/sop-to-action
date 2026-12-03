---
id: "plan_to_tool/arithmetic-dependency-lowering/ordered-producers-and-single-root"
stage: "plan_to_tool"
family: "arithmetic-dependency-lowering"
origin: "eval/stages/computation-cases.mjs#plan_to_tool/arithmetic-dependency-lowering/ordered-producers-and-single-root"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.clause form=interrogative verb="is" subject=$what complement=$expression
@what syntax.nominal head="What"
@expression syntax.nominal head="expression"
@expr ground.expression source=$q input=$grammar text="12 / (3 - 2)" presentation=bare
@grammar expr.grammar
@goal plan.arithmetic_goal root=$root presentation=bare source=$expr
@a plan.arithmetic_node op=literal literal="12"
@b plan.arithmetic_node op=literal literal="3"
@c plan.arithmetic_node op=literal literal="2"
@denom plan.arithmetic_node op=subtract left=$b right=$c
@root plan.arithmetic_node op=divide left=$a right=$denom
@step plan.arithmetic_step goal=$goal root=$root presentation=bare
```

## Result

### Variant 1

```sop
@va tool.arithmetic_value status=pending
@vb tool.arithmetic_value status=pending
@vc tool.arithmetic_value status=pending
@vd tool.arithmetic_value status=pending
@vr tool.arithmetic_value status=pending root=true
@oa tool.arithmetic op=literal output=$va literal="12"
@ob tool.arithmetic op=literal output=$vb literal="3"
@oc tool.arithmetic op=literal output=$vc literal="2"
@od tool.arithmetic op=subtract output=$vd input=$vb input=$vc
@or tool.arithmetic op=divide output=$vr input=$va input=$vd root=true
```
