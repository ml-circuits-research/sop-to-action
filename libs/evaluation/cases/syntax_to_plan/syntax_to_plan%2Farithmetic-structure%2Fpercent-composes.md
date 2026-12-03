---
id: "syntax_to_plan/arithmetic-structure/percent-composes"
stage: "syntax_to_plan"
family: "arithmetic-structure"
origin: "eval/stages/computation-cases.mjs#syntax_to_plan/arithmetic-structure/percent-composes"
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
@turn.input turn.input text="What is 12.5% of 60?"
@expr ground.expression source=$q input=$expression.english presentation=plain turn=$turn.input start=8 end=19 text="12.5% of 60"
@query tool.parse_expression_ir grammar=$expression.english turn=$turn.input start=8 end=19 text="12.5% of 60" input=$turn.input input=$expression.english input=$expr.operator.plus input=$expr.operator.minus input=$expr.operator.times input=$expr.operator.divide input=$expr.operator.pct input=$expr.operator.positive input=$expr.operator.negative input=$expr.lexeme.plus input=$expr.lexeme.minus input=$expr.lexeme.uminus input=$expr.lexeme.times input=$expr.lexeme.divide input=$expr.lexeme.utimes input=$expr.lexeme.udivide input=$expr.lexeme.plus_word input=$expr.lexeme.minus_word input=$expr.lexeme.times_word input=$expr.lexeme.multiply_by input=$expr.lexeme.divide_by input=$expr.lexeme.percent_of input=$expr.lexeme.pct_of input=$expr.lexeme.zero input=$expr.lexeme.one input=$expr.lexeme.two input=$expr.lexeme.three input=$expr.lexeme.four input=$expr.lexeme.five input=$expr.lexeme.six input=$expr.lexeme.seven input=$expr.lexeme.eight input=$expr.lexeme.nine input=$expr.lexeme.ten input=$expr.lexeme.eleven input=$expr.lexeme.twelve
@query.token.0 expr.token turn=$turn.input query=$query index=0 start=8 end=12 text="12.5" kind=literal gap="" literal="12.5"
@query.token.1 expr.token turn=$turn.input query=$query index=1 start=12 end=16 text="% of" kind=operator gap="" lexeme=$expr.lexeme.pct_of operator=$expr.operator.pct
@query.token.2 expr.token turn=$turn.input query=$query index=2 start=17 end=19 text="60" kind=literal gap=" " literal="60"
@query.node.0 expr.node turn=$turn.input query=$query kind=literal token=$query.token.0 start=8 end=12 literal="12.5"
@query.node.1 expr.node turn=$turn.input query=$query kind=literal token=$query.token.2 start=17 end=19 literal="60"
@query.node.2 expr.node turn=$turn.input query=$query kind=infix token=$query.token.1 start=8 end=19 operator=$expr.operator.pct left=$query.node.0 right=$query.node.1
@query.result expr.parse_result turn=$turn.input query=$query grammar=$expression.english status=parsed root=$query.node.2 token=$query.token.0 token=$query.token.1 token=$query.token.2 node=$query.node.0 node=$query.node.1 node=$query.node.2
@proof.query.token.0 ground.expression_token_proof turn=$turn.input query=$query index=0 start=8 end=12 text="12.5" kind=literal gap="" literal="12.5" result=$query.result origin=$query.token.0
@proof.query.token.1 ground.expression_token_proof turn=$turn.input query=$query index=1 start=12 end=16 text="% of" kind=operator gap="" lexeme=$expr.lexeme.pct_of operator=$expr.operator.pct result=$query.result origin=$query.token.1
@proof.query.token.2 ground.expression_token_proof turn=$turn.input query=$query index=2 start=17 end=19 text="60" kind=literal gap=" " literal="60" result=$query.result origin=$query.token.2
@proof.query.node.0 ground.expression_node_proof turn=$turn.input query=$query kind=literal token=$query.token.0 start=8 end=12 literal="12.5" result=$query.result origin=$query.node.0
@proof.query.node.1 ground.expression_node_proof turn=$turn.input query=$query kind=literal token=$query.token.2 start=17 end=19 literal="60" result=$query.result origin=$query.node.1
@proof.query.node.2 ground.expression_node_proof turn=$turn.input query=$query kind=infix token=$query.token.1 start=8 end=19 operator=$expr.operator.pct left=$query.node.0 right=$query.node.1 result=$query.result origin=$query.node.2
@receipt.query exec.receipt scope=expression_analysis operation=tool.parse_expression_ir activation=query writes=query.token.0 writes=query.token.1 writes=query.token.2 writes=query.node.0 writes=query.node.1 writes=query.node.2 writes=query.result
@verified ground.expression_verified request=$expr result=$query.result query=$query root=$query.node.2 source=$q grammar=$expression.english turn=$turn.input start=8 end=19 text="12.5% of 60" node=$query.node.0 node=$query.node.1 node=$query.node.2 token=$query.token.0 token=$query.token.1 token=$query.token.2
```

## Result

### Variant 1

```sop
@goal plan.arithmetic_goal root=$root presentation=plain
@rate plan.arithmetic_node op=literal literal="12.5"
@hundred plan.arithmetic_node op=literal literal="100"
@base plan.arithmetic_node op=literal literal="60"
@ratio plan.arithmetic_node op=divide left=$rate right=$hundred
@root plan.arithmetic_node op=multiply left=$ratio right=$base
```
