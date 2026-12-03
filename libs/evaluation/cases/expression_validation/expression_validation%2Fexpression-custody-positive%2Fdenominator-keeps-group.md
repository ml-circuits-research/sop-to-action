---
id: "expression_validation/expression-custody-positive/denominator-keeps-group"
stage: "expression_validation"
family: "expression-custody-positive"
origin: "independent contract fixture: expression-custody-positive"
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
@request ground.expression turn=$turn start=8 end=20 text="12 / (3 - 2)" source=$q input=$expression.english presentation=plain
@query tool.parse_expression_ir turn=$turn start=8 end=20 text="12 / (3 - 2)" grammar=$expression.english input=$turn input=$expression.english input=$expr.operator.plus input=$expr.operator.minus input=$expr.operator.times input=$expr.operator.divide input=$expr.operator.pct input=$expr.operator.positive input=$expr.operator.negative input=$expr.lexeme.plus input=$expr.lexeme.minus input=$expr.lexeme.uminus input=$expr.lexeme.times input=$expr.lexeme.divide input=$expr.lexeme.utimes input=$expr.lexeme.udivide input=$expr.lexeme.plus_word input=$expr.lexeme.minus_word input=$expr.lexeme.times_word input=$expr.lexeme.multiply_by input=$expr.lexeme.divide_by input=$expr.lexeme.percent_of input=$expr.lexeme.pct_of input=$expr.lexeme.zero input=$expr.lexeme.one input=$expr.lexeme.two input=$expr.lexeme.three input=$expr.lexeme.four input=$expr.lexeme.five input=$expr.lexeme.six input=$expr.lexeme.seven input=$expr.lexeme.eight input=$expr.lexeme.nine input=$expr.lexeme.ten input=$expr.lexeme.eleven input=$expr.lexeme.twelve
@query.result expr.parse_result query=$query turn=$turn grammar=$expression.english status=parsed root=$query.node.5 token=$query.token.0 token=$query.token.1 token=$query.token.2 token=$query.token.3 token=$query.token.4 token=$query.token.5 token=$query.token.6 node=$query.node.0 node=$query.node.1 node=$query.node.2 node=$query.node.3 node=$query.node.4 node=$query.node.5
@query.token.0 expr.token query=$query turn=$turn index=0 kind=literal start=8 end=10 text="12" gap="" literal="12"
@query.token.1 expr.token query=$query turn=$turn index=1 kind=operator start=11 end=12 text="/" gap=" " lexeme=$expr.lexeme.divide operator=$expr.operator.divide
@query.token.2 expr.token query=$query turn=$turn index=2 kind=open start=13 end=14 text="(" gap=" "
@query.token.3 expr.token query=$query turn=$turn index=3 kind=literal start=14 end=15 text="3" gap="" literal="3"
@query.token.4 expr.token query=$query turn=$turn index=4 kind=operator start=16 end=17 text="-" gap=" " lexeme=$expr.lexeme.minus operator=$expr.operator.minus operator=$expr.operator.negative
@query.token.5 expr.token query=$query turn=$turn index=5 kind=literal start=18 end=19 text="2" gap=" " literal="2"
@query.token.6 expr.token query=$query turn=$turn index=6 kind=close start=19 end=20 text=")" gap=""
@query.node.0 expr.node query=$query turn=$turn kind=literal token=$query.token.0 start=8 end=10 literal="12"
@query.node.1 expr.node query=$query turn=$turn kind=literal token=$query.token.3 start=14 end=15 literal="3"
@query.node.2 expr.node query=$query turn=$turn kind=literal token=$query.token.5 start=18 end=19 literal="2"
@query.node.3 expr.node query=$query turn=$turn kind=infix token=$query.token.4 start=14 end=19 operator=$expr.operator.minus left=$query.node.1 right=$query.node.2
@query.node.4 expr.node query=$query turn=$turn kind=group token=$query.token.2 start=13 end=20 child=$query.node.3 close=$query.token.6
@query.node.5 expr.node query=$query turn=$turn kind=infix token=$query.token.1 start=8 end=20 operator=$expr.operator.divide left=$query.node.0 right=$query.node.4
@receipt.query exec.receipt scope=expression_analysis operation=tool.parse_expression_ir activation=query writes=query.result writes=query.token.0 writes=query.token.1 writes=query.token.2 writes=query.token.3 writes=query.token.4 writes=query.token.5 writes=query.token.6 writes=query.node.0 writes=query.node.1 writes=query.node.2 writes=query.node.3 writes=query.node.4 writes=query.node.5
```

## Request

```sop
@turn turn.input text="What is 12 / (3 - 2)?"
@q syntax.clause form=interrogative verb="is" subject=$what complement=$subject
@what syntax.nominal head="What"
@subject syntax.nominal head="expression"
```

## Result

### Variant 1

```sop
@verified ground.expression_verified turn=$turn start=8 end=20 text="12 / (3 - 2)" request=$request result=$query.result query=$query root=$query.node.5 source=$q grammar=$expression.english node=$query.node.0 node=$query.node.1 node=$query.node.2 node=$query.node.3 node=$query.node.4 node=$query.node.5 token=$query.token.0 token=$query.token.1 token=$query.token.2 token=$query.token.3 token=$query.token.4 token=$query.token.5 token=$query.token.6
@proof.query.token.0 ground.expression_token_proof query=$query turn=$turn index=0 kind=literal start=8 end=10 text="12" gap="" literal="12" origin=$query.token.0 result=$query.result
@proof.query.token.1 ground.expression_token_proof query=$query turn=$turn index=1 kind=operator start=11 end=12 text="/" gap=" " lexeme=$expr.lexeme.divide operator=$expr.operator.divide origin=$query.token.1 result=$query.result
@proof.query.token.2 ground.expression_token_proof query=$query turn=$turn index=2 kind=open start=13 end=14 text="(" gap=" " origin=$query.token.2 result=$query.result
@proof.query.token.3 ground.expression_token_proof query=$query turn=$turn index=3 kind=literal start=14 end=15 text="3" gap="" literal="3" origin=$query.token.3 result=$query.result
@proof.query.token.4 ground.expression_token_proof query=$query turn=$turn index=4 kind=operator start=16 end=17 text="-" gap=" " lexeme=$expr.lexeme.minus operator=$expr.operator.minus operator=$expr.operator.negative origin=$query.token.4 result=$query.result
@proof.query.token.5 ground.expression_token_proof query=$query turn=$turn index=5 kind=literal start=18 end=19 text="2" gap=" " literal="2" origin=$query.token.5 result=$query.result
@proof.query.token.6 ground.expression_token_proof query=$query turn=$turn index=6 kind=close start=19 end=20 text=")" gap="" origin=$query.token.6 result=$query.result
@proof.query.node.0 ground.expression_node_proof query=$query turn=$turn kind=literal token=$query.token.0 start=8 end=10 literal="12" origin=$query.node.0 result=$query.result
@proof.query.node.1 ground.expression_node_proof query=$query turn=$turn kind=literal token=$query.token.3 start=14 end=15 literal="3" origin=$query.node.1 result=$query.result
@proof.query.node.2 ground.expression_node_proof query=$query turn=$turn kind=literal token=$query.token.5 start=18 end=19 literal="2" origin=$query.node.2 result=$query.result
@proof.query.node.3 ground.expression_node_proof query=$query turn=$turn kind=infix token=$query.token.4 start=14 end=19 operator=$expr.operator.minus left=$query.node.1 right=$query.node.2 origin=$query.node.3 result=$query.result
@proof.query.node.4 ground.expression_node_proof query=$query turn=$turn kind=group token=$query.token.2 start=13 end=20 child=$query.node.3 close=$query.token.6 origin=$query.node.4 result=$query.result
@proof.query.node.5 ground.expression_node_proof query=$query turn=$turn kind=infix token=$query.token.1 start=8 end=20 operator=$expr.operator.divide left=$query.node.0 right=$query.node.4 origin=$query.node.5 result=$query.result
```
