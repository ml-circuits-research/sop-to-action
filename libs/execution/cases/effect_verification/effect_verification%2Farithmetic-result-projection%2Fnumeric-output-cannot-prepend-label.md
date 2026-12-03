---
id: "effect_verification/arithmetic-result-projection/numeric-output-cannot-prepend-label"
stage: "effect_verification"
family: "arithmetic-result-projection"
origin: "independent contract fixture: arithmetic-result-projection"
variants: [{"name":"Expected output","mode":"pattern","absent":{"projection":["value"]}}]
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

@left plan.arithmetic_node op=literal literal="3"
@right plan.arithmetic_node op=literal literal="7"
@root plan.arithmetic_node op=add left=$left right=$right
@turn turn.input text="Compute 3 + 7. Answer with one number."
@q syntax.clause form=imperative verb="Compute"
@answer syntax.clause form=imperative verb="Answer"
@edge syntax.relation from=$answer to=$form marker="with"
@form syntax.nominal head="number" dependent="one"
@content.verb turn.lexical_span turn=$turn source=$q field=verb occurrence=1 first=0 last=0 start=0 end=7 text="Compute"
@answer.verb turn.lexical_span turn=$turn source=$answer field=verb occurrence=1 first=3 last=3 start=15 end=21 text="Answer"
@obligation sem.answer_obligation turn=$turn owner=$answer nominal=$form relation=$edge boundary=$answer.verb split=15 token="Answer" kind=$answer.kind.number policy=$answer.policy span=$answer.verb
@request tool.request_region turn=$turn owner=$answer boundary=$answer.verb split=15 side=before policy=$answer.region.punctuation input=$turn input=$answer input=$answer.verb input=$answer.region.punctuation
@region tool.request_region_result query=$request turn=$turn owner=$answer boundary=$answer.verb status=verified start=0 end=15 text="Compute 3 + 7. "
@scope ground.answer_scope turn=$turn obligation=$obligation kind=$answer.kind.number region=$region clause=$q content_span=$content.verb nominal=$form presentation_clause=$answer presentation_relation=$edge
@expression ground.expression source=$q turn=$turn input=$expression.english text="3 + 7" start=8 end=13 presentation=plain
@goal plan.arithmetic_goal root=$root source=$expression presentation=bare
@step plan.arithmetic_step root=$root goal=$goal presentation=bare
@mapping plan.arithmetic_mapping node=$root value=$source
@source tool.arithmetic_value root=true status=found value="Result: 10"
```

## Result

### Variant 1

```sop
@projection tool.answer_projection_result source=$source status=mismatch
```
