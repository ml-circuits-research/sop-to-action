---
id: "plan_to_tool/reduction-topology/reversed-registration/subtract"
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
@root plan.arithmetic_node op=subtract left=$a right=$middle
@middle plan.arithmetic_node op=subtract left=$b right=$c
@c plan.arithmetic_node op=literal literal="7"
@b plan.arithmetic_node op=literal literal="3"
@a plan.arithmetic_node op=literal literal="12"
@goal0 plan.arithmetic_goal root=$root presentation=bare source=$expr
@step0 plan.arithmetic_step goal=$goal0 root=$root presentation=bare
```

## Result

### Variant 1

```sop
@v.root tool.arithmetic_value status=pending root=true
@call.root tool.arithmetic op=subtract input=$v.a input=$v.middle root=true output=$v.root
@v.middle tool.arithmetic_value status=pending
@call.middle tool.arithmetic op=subtract input=$v.b input=$v.c output=$v.middle
@v.c tool.arithmetic_value status=pending
@call.c tool.arithmetic op=literal literal="7" output=$v.c
@v.b tool.arithmetic_value status=pending
@call.b tool.arithmetic op=literal literal="3" output=$v.b
@v.a tool.arithmetic_value status=pending
@call.a tool.arithmetic op=literal literal="12" output=$v.a
```
