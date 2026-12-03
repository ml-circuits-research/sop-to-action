---
id: "syntax_to_plan/arithmetic-structure/imperative-subtraction-order"
stage: "syntax_to_plan"
family: "arithmetic-structure"
origin: "eval/stages/transfer-cases.mjs#syntax_to_plan/arithmetic-structure/imperative-subtraction-order"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.clause form=imperative verb="Evaluate" complement=$body
@body syntax.nominal head="source"
@turn.input turn.input text="Evaluate 34 - (9 + 2)."
@expr ground.expression source=$q input=$expression.english presentation=plain turn=$turn.input start=9 end=21 text="34 - (9 + 2)"
@query tool.parse_expression_ir grammar=$expression.english turn=$turn.input start=9 end=21 text="34 - (9 + 2)" input=$turn.input input=$expression.english input=$expr.operator.plus input=$expr.operator.minus input=$expr.operator.times input=$expr.operator.divide input=$expr.operator.pct input=$expr.operator.positive input=$expr.operator.negative input=$expr.lexeme.plus input=$expr.lexeme.minus input=$expr.lexeme.uminus input=$expr.lexeme.times input=$expr.lexeme.divide input=$expr.lexeme.utimes input=$expr.lexeme.udivide input=$expr.lexeme.plus_word input=$expr.lexeme.minus_word input=$expr.lexeme.times_word input=$expr.lexeme.multiply_by input=$expr.lexeme.divide_by input=$expr.lexeme.percent_of input=$expr.lexeme.pct_of input=$expr.lexeme.zero input=$expr.lexeme.one input=$expr.lexeme.two input=$expr.lexeme.three input=$expr.lexeme.four input=$expr.lexeme.five input=$expr.lexeme.six input=$expr.lexeme.seven input=$expr.lexeme.eight input=$expr.lexeme.nine input=$expr.lexeme.ten input=$expr.lexeme.eleven input=$expr.lexeme.twelve
@query.token.0 expr.token turn=$turn.input query=$query index=0 start=9 end=11 text="34" kind=literal gap="" literal="34"
@query.token.1 expr.token turn=$turn.input query=$query index=1 start=12 end=13 text="-" kind=operator gap=" " lexeme=$expr.lexeme.minus operator=$expr.operator.minus operator=$expr.operator.negative
@query.token.2 expr.token turn=$turn.input query=$query index=2 start=14 end=15 text="(" kind=open gap=" "
@query.token.3 expr.token turn=$turn.input query=$query index=3 start=15 end=16 text="9" kind=literal gap="" literal="9"
@query.token.4 expr.token turn=$turn.input query=$query index=4 start=17 end=18 text="+" kind=operator gap=" " lexeme=$expr.lexeme.plus operator=$expr.operator.plus operator=$expr.operator.positive
@query.token.5 expr.token turn=$turn.input query=$query index=5 start=19 end=20 text="2" kind=literal gap=" " literal="2"
@query.token.6 expr.token turn=$turn.input query=$query index=6 start=20 end=21 text=")" kind=close gap=""
@query.node.0 expr.node turn=$turn.input query=$query kind=literal token=$query.token.0 start=9 end=11 literal="34"
@query.node.1 expr.node turn=$turn.input query=$query kind=literal token=$query.token.3 start=15 end=16 literal="9"
@query.node.2 expr.node turn=$turn.input query=$query kind=literal token=$query.token.5 start=19 end=20 literal="2"
@query.node.3 expr.node turn=$turn.input query=$query kind=infix token=$query.token.4 start=15 end=20 operator=$expr.operator.plus left=$query.node.1 right=$query.node.2
@query.node.4 expr.node turn=$turn.input query=$query kind=group token=$query.token.2 start=14 end=21 child=$query.node.3 close=$query.token.6
@query.node.5 expr.node turn=$turn.input query=$query kind=infix token=$query.token.1 start=9 end=21 operator=$expr.operator.minus left=$query.node.0 right=$query.node.4
@query.result expr.parse_result turn=$turn.input query=$query grammar=$expression.english status=parsed root=$query.node.5 token=$query.token.0 token=$query.token.1 token=$query.token.2 token=$query.token.3 token=$query.token.4 token=$query.token.5 token=$query.token.6 node=$query.node.0 node=$query.node.1 node=$query.node.2 node=$query.node.3 node=$query.node.4 node=$query.node.5
@proof.query.token.0 ground.expression_token_proof turn=$turn.input query=$query index=0 start=9 end=11 text="34" kind=literal gap="" literal="34" result=$query.result origin=$query.token.0
@proof.query.token.1 ground.expression_token_proof turn=$turn.input query=$query index=1 start=12 end=13 text="-" kind=operator gap=" " lexeme=$expr.lexeme.minus operator=$expr.operator.minus operator=$expr.operator.negative result=$query.result origin=$query.token.1
@proof.query.token.2 ground.expression_token_proof turn=$turn.input query=$query index=2 start=14 end=15 text="(" kind=open gap=" " result=$query.result origin=$query.token.2
@proof.query.token.3 ground.expression_token_proof turn=$turn.input query=$query index=3 start=15 end=16 text="9" kind=literal gap="" literal="9" result=$query.result origin=$query.token.3
@proof.query.token.4 ground.expression_token_proof turn=$turn.input query=$query index=4 start=17 end=18 text="+" kind=operator gap=" " lexeme=$expr.lexeme.plus operator=$expr.operator.plus operator=$expr.operator.positive result=$query.result origin=$query.token.4
@proof.query.token.5 ground.expression_token_proof turn=$turn.input query=$query index=5 start=19 end=20 text="2" kind=literal gap=" " literal="2" result=$query.result origin=$query.token.5
@proof.query.token.6 ground.expression_token_proof turn=$turn.input query=$query index=6 start=20 end=21 text=")" kind=close gap="" result=$query.result origin=$query.token.6
@proof.query.node.0 ground.expression_node_proof turn=$turn.input query=$query kind=literal token=$query.token.0 start=9 end=11 literal="34" result=$query.result origin=$query.node.0
@proof.query.node.1 ground.expression_node_proof turn=$turn.input query=$query kind=literal token=$query.token.3 start=15 end=16 literal="9" result=$query.result origin=$query.node.1
@proof.query.node.2 ground.expression_node_proof turn=$turn.input query=$query kind=literal token=$query.token.5 start=19 end=20 literal="2" result=$query.result origin=$query.node.2
@proof.query.node.3 ground.expression_node_proof turn=$turn.input query=$query kind=infix token=$query.token.4 start=15 end=20 operator=$expr.operator.plus left=$query.node.1 right=$query.node.2 result=$query.result origin=$query.node.3
@proof.query.node.4 ground.expression_node_proof turn=$turn.input query=$query kind=group token=$query.token.2 start=14 end=21 child=$query.node.3 close=$query.token.6 result=$query.result origin=$query.node.4
@proof.query.node.5 ground.expression_node_proof turn=$turn.input query=$query kind=infix token=$query.token.1 start=9 end=21 operator=$expr.operator.minus left=$query.node.0 right=$query.node.4 result=$query.result origin=$query.node.5
@receipt.query exec.receipt scope=expression_analysis operation=tool.parse_expression_ir activation=query writes=query.token.0 writes=query.token.1 writes=query.token.2 writes=query.token.3 writes=query.token.4 writes=query.token.5 writes=query.token.6 writes=query.node.0 writes=query.node.1 writes=query.node.2 writes=query.node.3 writes=query.node.4 writes=query.node.5 writes=query.result
@verified ground.expression_verified request=$expr result=$query.result query=$query root=$query.node.5 source=$q grammar=$expression.english turn=$turn.input start=9 end=21 text="34 - (9 + 2)" node=$query.node.0 node=$query.node.1 node=$query.node.2 node=$query.node.3 node=$query.node.4 node=$query.node.5 token=$query.token.0 token=$query.token.1 token=$query.token.2 token=$query.token.3 token=$query.token.4 token=$query.token.5 token=$query.token.6
```

## Result

### Variant 1

```sop
@goal plan.arithmetic_goal root=$root presentation=plain
@left plan.arithmetic_node op=literal literal="34"
@subtrahend.left plan.arithmetic_node op=literal literal="9"
@subtrahend.right plan.arithmetic_node op=literal literal="2"
@subtrahend plan.arithmetic_node op=add left=$subtrahend.left right=$subtrahend.right
@root plan.arithmetic_node op=subtract left=$left right=$subtrahend
```
