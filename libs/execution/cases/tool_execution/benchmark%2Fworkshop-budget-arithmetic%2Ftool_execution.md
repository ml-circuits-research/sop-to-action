---
id: "benchmark/workshop-budget-arithmetic/tool_execution"
stage: "tool_execution"
family: "benchmark-continuity"
origin: "eval/cases/math-utility/chat.md#turn-3; fixed benchmark"
scenario: "benchmark/workshop-budget-arithmetic"
step: 3
predecessor: "benchmark/workshop-budget-arithmetic/plan_to_tool"
variants: [{"name":"Authored handoff","mode":"exact"}]
---

## Context

```sop
# empty
```

## Request

```sop
# Syntax-only expression grammar. Arithmetic interpretations are declared separately.
@expression.english expr.grammar open="(" close=")" separator=","
  operator=$expr.operator.plus operator=$expr.operator.minus operator=$expr.operator.times operator=$expr.operator.divide operator=$expr.operator.pct operator=$expr.operator.positive operator=$expr.operator.negative
  lexeme=$expr.lexeme.plus lexeme=$expr.lexeme.minus lexeme=$expr.lexeme.uminus lexeme=$expr.lexeme.times lexeme=$expr.lexeme.divide lexeme=$expr.lexeme.utimes lexeme=$expr.lexeme.udivide lexeme=$expr.lexeme.plus_word lexeme=$expr.lexeme.minus_word lexeme=$expr.lexeme.times_word lexeme=$expr.lexeme.multiply_by lexeme=$expr.lexeme.divide_by lexeme=$expr.lexeme.percent_of lexeme=$expr.lexeme.pct_of
  lexeme=$expr.lexeme.zero lexeme=$expr.lexeme.one lexeme=$expr.lexeme.two lexeme=$expr.lexeme.three lexeme=$expr.lexeme.four lexeme=$expr.lexeme.five lexeme=$expr.lexeme.six lexeme=$expr.lexeme.seven lexeme=$expr.lexeme.eight lexeme=$expr.lexeme.nine lexeme=$expr.lexeme.ten lexeme=$expr.lexeme.eleven lexeme=$expr.lexeme.twelve

@expr.operator.plus expr.operator fixity=infix right_bp=2 left_bp=1 allow_separator=true
@expr.operator.minus expr.operator fixity=infix right_bp=2 left_bp=1 allow_separator=true
@expr.operator.times expr.operator fixity=infix right_bp=3 left_bp=2 allow_separator=true
@expr.operator.divide expr.operator fixity=infix right_bp=3 left_bp=2 allow_separator=true
@expr.operator.pct expr.operator fixity=infix right_bp=3 left_bp=2
@expr.operator.positive expr.operator fixity=prefix right_bp=3
@expr.operator.negative expr.operator fixity=prefix right_bp=3

@expr.lexeme.plus expr.lexeme surface="+" operator=$expr.operator.plus operator=$expr.operator.positive
@expr.lexeme.minus expr.lexeme surface="-" operator=$expr.operator.minus operator=$expr.operator.negative
@expr.lexeme.uminus expr.lexeme surface="−" operator=$expr.operator.minus operator=$expr.operator.negative
@expr.lexeme.times expr.lexeme surface="*" operator=$expr.operator.times
@expr.lexeme.divide expr.lexeme surface="/" operator=$expr.operator.divide
@expr.lexeme.utimes expr.lexeme surface="×" operator=$expr.operator.times
@expr.lexeme.udivide expr.lexeme surface="÷" operator=$expr.operator.divide
@expr.lexeme.plus_word expr.lexeme surface="plus" operator=$expr.operator.plus operator=$expr.operator.positive
@expr.lexeme.minus_word expr.lexeme surface="minus" operator=$expr.operator.minus operator=$expr.operator.negative
@expr.lexeme.times_word expr.lexeme surface="times" operator=$expr.operator.times
@expr.lexeme.multiply_by expr.lexeme surface="multiplied by" operator=$expr.operator.times
@expr.lexeme.divide_by expr.lexeme surface="divided by" operator=$expr.operator.divide
@expr.lexeme.percent_of expr.lexeme surface="percent of" operator=$expr.operator.pct
@expr.lexeme.pct_of expr.lexeme surface="% of" operator=$expr.operator.pct decimal_right_boundary=true
@expr.lexeme.zero expr.lexeme surface="zero" literal="0"
@expr.lexeme.one expr.lexeme surface="one" literal="1"
@expr.lexeme.two expr.lexeme surface="two" literal="2"
@expr.lexeme.three expr.lexeme surface="three" literal="3"
@expr.lexeme.four expr.lexeme surface="four" literal="4"
@expr.lexeme.five expr.lexeme surface="five" literal="5"
@expr.lexeme.six expr.lexeme surface="six" literal="6"
@expr.lexeme.seven expr.lexeme surface="seven" literal="7"
@expr.lexeme.eight expr.lexeme surface="eight" literal="8"
@expr.lexeme.nine expr.lexeme surface="nine" literal="9"
@expr.lexeme.ten expr.lexeme surface="ten" literal="10"
@expr.lexeme.eleven expr.lexeme surface="eleven" literal="11"
@expr.lexeme.twelve expr.lexeme surface="twelve" literal="12"
@turn turn.input text="Good, that goes in the budget. Now the equipment: what is (12+8)*3-4?"
@query syntax.clause form=interrogative verb="is"
@expression ground.expression turn=$turn source=$query input=$expression.english text="(12+8)*3-4" presentation=plain
@a plan.arithmetic_node op=literal literal="12"
@b plan.arithmetic_node op=literal literal="8"
@c plan.arithmetic_node op=literal literal="3"
@d plan.arithmetic_node op=literal literal="4"
@sum plan.arithmetic_node op=add left=$a right=$b
@product plan.arithmetic_node op=multiply left=$sum right=$c
@answer plan.arithmetic_node op=subtract left=$product right=$d
@goal plan.arithmetic_goal source=$expression root=$answer presentation=plain
@step plan.arithmetic_step goal=$goal root=$answer presentation=plain
@value.a tool.arithmetic_value status=pending
@value.b tool.arithmetic_value status=pending
@value.c tool.arithmetic_value status=pending
@value.d tool.arithmetic_value status=pending
@value.sum tool.arithmetic_value status=pending
@value.product tool.arithmetic_value status=pending
@value.answer tool.arithmetic_value status=pending root=true
@call.a tool.arithmetic op=literal literal="12" output=$value.a
@call.b tool.arithmetic op=literal literal="8" output=$value.b
@call.c tool.arithmetic op=literal literal="3" output=$value.c
@call.d tool.arithmetic op=literal literal="4" output=$value.d
@call.sum tool.arithmetic op=add input=$value.a input=$value.b output=$value.sum
@call.product tool.arithmetic op=multiply input=$value.sum input=$value.c output=$value.product
@call.answer tool.arithmetic op=subtract input=$value.product input=$value.d output=$value.answer root=true
```

## Result

### Variant 1

```sop
@value.a tool.arithmetic_value status=found source=$call.a value="12" numerator=12 denominator=1
@value.b tool.arithmetic_value status=found source=$call.b value="8" numerator=8 denominator=1
@value.c tool.arithmetic_value status=found source=$call.c value="3" numerator=3 denominator=1
@value.d tool.arithmetic_value status=found source=$call.d value="4" numerator=4 denominator=1
@value.sum tool.arithmetic_value status=found source=$call.sum value="20" numerator=20 denominator=1
@value.product tool.arithmetic_value status=found source=$call.product value="60" numerator=60 denominator=1
@value.answer tool.arithmetic_value status=found source=$call.answer value="56" numerator=56 denominator=1 root=true
```
