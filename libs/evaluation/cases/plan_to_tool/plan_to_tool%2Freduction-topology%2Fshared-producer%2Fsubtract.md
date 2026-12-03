---
id: "plan_to_tool/reduction-topology/shared-producer/subtract"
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
@leaf plan.arithmetic_node op=subtract left=$a right=$b
@left plan.arithmetic_node op=subtract left=$leaf right=$c
@root plan.arithmetic_node op=subtract left=$left right=$leaf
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
@v.leaf tool.arithmetic_value status=pending
@call.leaf tool.arithmetic op=subtract input=$v.a input=$v.b output=$v.leaf
@v.left tool.arithmetic_value status=pending
@call.left tool.arithmetic op=subtract input=$v.leaf input=$v.c output=$v.left
@v.root tool.arithmetic_value status=pending root=true
@call.root tool.arithmetic op=subtract input=$v.left input=$v.leaf root=true output=$v.root
```
