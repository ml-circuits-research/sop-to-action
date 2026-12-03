---
id: "plan_to_tool/reduction-topology/balanced/subtract"
stage: "plan_to_tool"
family: "reduction-topology"
origin: "synthetic:ordered arithmetic dependency graph"
variants: [{"name":"Dependency-preserving lowering","mode":"exact"}]
---

## Context

```sop
@q syntax.clause form=interrogative verb="is" subject=$what complement=$expression
@what syntax.nominal head="What"
@expression syntax.nominal head="expression"
@expr ground.expression source=$q input=$grammar text="12 / (3 - 2)" presentation=bare
@grammar expr.grammar
```

## Request

```sop
@a plan.arithmetic_node op=literal literal="12"
@b plan.arithmetic_node op=literal literal="3"
@c plan.arithmetic_node op=literal literal="7"
@d plan.arithmetic_node op=literal literal="2"
@left plan.arithmetic_node op=subtract left=$a right=$b
@right plan.arithmetic_node op=subtract left=$c right=$d
@root plan.arithmetic_node op=subtract left=$left right=$right
@goal0 plan.arithmetic_goal root=$root presentation=bare source=$expr
@step0 plan.arithmetic_step goal=$goal0 root=$root presentation=bare
```

## Result

### Variant 1

```sop
@v.a tool.arithmetic_value status=pending
@call.a tool.arithmetic op=literal literal="12" output=$v.a
@v.b tool.arithmetic_value status=pending
@call.b tool.arithmetic op=literal literal="3" output=$v.b
@v.c tool.arithmetic_value status=pending
@call.c tool.arithmetic op=literal literal="7" output=$v.c
@v.d tool.arithmetic_value status=pending
@call.d tool.arithmetic op=literal literal="2" output=$v.d
@v.left tool.arithmetic_value status=pending
@call.left tool.arithmetic op=subtract input=$v.a input=$v.b output=$v.left
@v.right tool.arithmetic_value status=pending
@call.right tool.arithmetic op=subtract input=$v.c input=$v.d output=$v.right
@v.root tool.arithmetic_value status=pending root=true
@call.root tool.arithmetic op=subtract input=$v.left input=$v.right root=true output=$v.root
```
