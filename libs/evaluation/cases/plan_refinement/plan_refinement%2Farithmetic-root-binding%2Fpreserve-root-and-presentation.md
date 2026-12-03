---
id: "plan_refinement/arithmetic-root-binding/preserve-root-and-presentation"
stage: "plan_refinement"
family: "arithmetic-root-binding"
origin: "eval/stages/computation-cases.mjs#plan_refinement/arithmetic-root-binding/preserve-root-and-presentation"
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
```

## Result

### Variant 1

```sop
@step plan.arithmetic_step goal=$goal root=$root presentation=bare
```
