---
id: "expression_validation/expression-custody-positive/wide-operator-chain"
stage: "expression_validation"
family: "expression-custody-positive"
origin: "independent contract fixture: expression-custody-positive"
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
@request ground.expression turn=$turn start=8 end=17 text="2+2+2+2+2" source=$q input=$expression.english presentation=plain
@query tool.parse_expression_ir turn=$turn start=8 end=17 text="2+2+2+2+2" grammar=$expression.english input=$turn input=$expression.english input=$expr.operator.plus input=$expr.operator.minus input=$expr.operator.times input=$expr.operator.divide input=$expr.operator.pct input=$expr.operator.positive input=$expr.operator.negative input=$expr.lexeme.plus input=$expr.lexeme.minus input=$expr.lexeme.uminus input=$expr.lexeme.times input=$expr.lexeme.divide input=$expr.lexeme.utimes input=$expr.lexeme.udivide input=$expr.lexeme.plus_word input=$expr.lexeme.minus_word input=$expr.lexeme.times_word input=$expr.lexeme.multiply_by input=$expr.lexeme.divide_by input=$expr.lexeme.percent_of input=$expr.lexeme.pct_of input=$expr.lexeme.zero input=$expr.lexeme.one input=$expr.lexeme.two input=$expr.lexeme.three input=$expr.lexeme.four input=$expr.lexeme.five input=$expr.lexeme.six input=$expr.lexeme.seven input=$expr.lexeme.eight input=$expr.lexeme.nine input=$expr.lexeme.ten input=$expr.lexeme.eleven input=$expr.lexeme.twelve
@query.result expr.parse_result query=$query turn=$turn grammar=$expression.english status=parsed root=$query.node.8 token=$query.token.0 token=$query.token.1 token=$query.token.2 token=$query.token.3 token=$query.token.4 token=$query.token.5 token=$query.token.6 token=$query.token.7 token=$query.token.8 node=$query.node.0 node=$query.node.1 node=$query.node.2 node=$query.node.3 node=$query.node.4 node=$query.node.5 node=$query.node.6 node=$query.node.7 node=$query.node.8
@query.token.0 expr.token query=$query turn=$turn index=0 kind=literal start=8 end=9 text="2" gap="" literal="2"
@query.token.1 expr.token query=$query turn=$turn index=1 kind=operator start=9 end=10 text="+" gap="" lexeme=$expr.lexeme.plus operator=$expr.operator.plus operator=$expr.operator.positive
@query.token.2 expr.token query=$query turn=$turn index=2 kind=literal start=10 end=11 text="2" gap="" literal="2"
@query.token.3 expr.token query=$query turn=$turn index=3 kind=operator start=11 end=12 text="+" gap="" lexeme=$expr.lexeme.plus operator=$expr.operator.plus operator=$expr.operator.positive
@query.token.4 expr.token query=$query turn=$turn index=4 kind=literal start=12 end=13 text="2" gap="" literal="2"
@query.token.5 expr.token query=$query turn=$turn index=5 kind=operator start=13 end=14 text="+" gap="" lexeme=$expr.lexeme.plus operator=$expr.operator.plus operator=$expr.operator.positive
@query.token.6 expr.token query=$query turn=$turn index=6 kind=literal start=14 end=15 text="2" gap="" literal="2"
@query.token.7 expr.token query=$query turn=$turn index=7 kind=operator start=15 end=16 text="+" gap="" lexeme=$expr.lexeme.plus operator=$expr.operator.plus operator=$expr.operator.positive
@query.token.8 expr.token query=$query turn=$turn index=8 kind=literal start=16 end=17 text="2" gap="" literal="2"
@query.node.0 expr.node query=$query turn=$turn kind=literal token=$query.token.0 start=8 end=9 literal="2"
@query.node.1 expr.node query=$query turn=$turn kind=literal token=$query.token.2 start=10 end=11 literal="2"
@query.node.2 expr.node query=$query turn=$turn kind=infix token=$query.token.1 start=8 end=11 operator=$expr.operator.plus left=$query.node.0 right=$query.node.1
@query.node.3 expr.node query=$query turn=$turn kind=literal token=$query.token.4 start=12 end=13 literal="2"
@query.node.4 expr.node query=$query turn=$turn kind=infix token=$query.token.3 start=8 end=13 operator=$expr.operator.plus left=$query.node.2 right=$query.node.3
@query.node.5 expr.node query=$query turn=$turn kind=literal token=$query.token.6 start=14 end=15 literal="2"
@query.node.6 expr.node query=$query turn=$turn kind=infix token=$query.token.5 start=8 end=15 operator=$expr.operator.plus left=$query.node.4 right=$query.node.5
@query.node.7 expr.node query=$query turn=$turn kind=literal token=$query.token.8 start=16 end=17 literal="2"
@query.node.8 expr.node query=$query turn=$turn kind=infix token=$query.token.7 start=8 end=17 operator=$expr.operator.plus left=$query.node.6 right=$query.node.7
@receipt.query exec.receipt scope=expression_analysis operation=tool.parse_expression_ir activation=query writes=query.result writes=query.token.0 writes=query.token.1 writes=query.token.2 writes=query.token.3 writes=query.token.4 writes=query.token.5 writes=query.token.6 writes=query.token.7 writes=query.token.8 writes=query.node.0 writes=query.node.1 writes=query.node.2 writes=query.node.3 writes=query.node.4 writes=query.node.5 writes=query.node.6 writes=query.node.7 writes=query.node.8
```

## Request

```sop
@turn turn.input text="What is 2+2+2+2+2?"
@q syntax.clause form=interrogative verb="is" subject=$what complement=$subject
@what syntax.nominal head="What"
@subject syntax.nominal head="expression"
```

## Result

### Variant 1

```sop
@verified ground.expression_verified turn=$turn start=8 end=17 text="2+2+2+2+2" request=$request result=$query.result query=$query root=$query.node.8 source=$q grammar=$expression.english node=$query.node.0 node=$query.node.1 node=$query.node.2 node=$query.node.3 node=$query.node.4 node=$query.node.5 node=$query.node.6 node=$query.node.7 node=$query.node.8 token=$query.token.0 token=$query.token.1 token=$query.token.2 token=$query.token.3 token=$query.token.4 token=$query.token.5 token=$query.token.6 token=$query.token.7 token=$query.token.8
@proof.query.token.0 ground.expression_token_proof query=$query turn=$turn index=0 kind=literal start=8 end=9 text="2" gap="" literal="2" origin=$query.token.0 result=$query.result
@proof.query.token.1 ground.expression_token_proof query=$query turn=$turn index=1 kind=operator start=9 end=10 text="+" gap="" lexeme=$expr.lexeme.plus operator=$expr.operator.plus operator=$expr.operator.positive origin=$query.token.1 result=$query.result
@proof.query.token.2 ground.expression_token_proof query=$query turn=$turn index=2 kind=literal start=10 end=11 text="2" gap="" literal="2" origin=$query.token.2 result=$query.result
@proof.query.token.3 ground.expression_token_proof query=$query turn=$turn index=3 kind=operator start=11 end=12 text="+" gap="" lexeme=$expr.lexeme.plus operator=$expr.operator.plus operator=$expr.operator.positive origin=$query.token.3 result=$query.result
@proof.query.token.4 ground.expression_token_proof query=$query turn=$turn index=4 kind=literal start=12 end=13 text="2" gap="" literal="2" origin=$query.token.4 result=$query.result
@proof.query.token.5 ground.expression_token_proof query=$query turn=$turn index=5 kind=operator start=13 end=14 text="+" gap="" lexeme=$expr.lexeme.plus operator=$expr.operator.plus operator=$expr.operator.positive origin=$query.token.5 result=$query.result
@proof.query.token.6 ground.expression_token_proof query=$query turn=$turn index=6 kind=literal start=14 end=15 text="2" gap="" literal="2" origin=$query.token.6 result=$query.result
@proof.query.token.7 ground.expression_token_proof query=$query turn=$turn index=7 kind=operator start=15 end=16 text="+" gap="" lexeme=$expr.lexeme.plus operator=$expr.operator.plus operator=$expr.operator.positive origin=$query.token.7 result=$query.result
@proof.query.token.8 ground.expression_token_proof query=$query turn=$turn index=8 kind=literal start=16 end=17 text="2" gap="" literal="2" origin=$query.token.8 result=$query.result
@proof.query.node.0 ground.expression_node_proof query=$query turn=$turn kind=literal token=$query.token.0 start=8 end=9 literal="2" origin=$query.node.0 result=$query.result
@proof.query.node.1 ground.expression_node_proof query=$query turn=$turn kind=literal token=$query.token.2 start=10 end=11 literal="2" origin=$query.node.1 result=$query.result
@proof.query.node.2 ground.expression_node_proof query=$query turn=$turn kind=infix token=$query.token.1 start=8 end=11 operator=$expr.operator.plus left=$query.node.0 right=$query.node.1 origin=$query.node.2 result=$query.result
@proof.query.node.3 ground.expression_node_proof query=$query turn=$turn kind=literal token=$query.token.4 start=12 end=13 literal="2" origin=$query.node.3 result=$query.result
@proof.query.node.4 ground.expression_node_proof query=$query turn=$turn kind=infix token=$query.token.3 start=8 end=13 operator=$expr.operator.plus left=$query.node.2 right=$query.node.3 origin=$query.node.4 result=$query.result
@proof.query.node.5 ground.expression_node_proof query=$query turn=$turn kind=literal token=$query.token.6 start=14 end=15 literal="2" origin=$query.node.5 result=$query.result
@proof.query.node.6 ground.expression_node_proof query=$query turn=$turn kind=infix token=$query.token.5 start=8 end=15 operator=$expr.operator.plus left=$query.node.4 right=$query.node.5 origin=$query.node.6 result=$query.result
@proof.query.node.7 ground.expression_node_proof query=$query turn=$turn kind=literal token=$query.token.8 start=16 end=17 literal="2" origin=$query.node.7 result=$query.result
@proof.query.node.8 ground.expression_node_proof query=$query turn=$turn kind=infix token=$query.token.7 start=8 end=17 operator=$expr.operator.plus left=$query.node.6 right=$query.node.7 origin=$query.node.8 result=$query.result
```
