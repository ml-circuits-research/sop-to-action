---
id: "expression_validation/expression-custody-positive/spaced-lexeme"
stage: "expression_validation"
family: "expression-custody-positive"
origin: "independent contract fixture: expression-custody-positive"
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
@request ground.expression turn=$turn start=8 end=31 text="three multiplied\tby ten" source=$q input=$expression.english presentation=plain
@query tool.parse_expression_ir turn=$turn start=8 end=31 text="three multiplied\tby ten" grammar=$expression.english input=$turn input=$expression.english input=$expr.operator.plus input=$expr.operator.minus input=$expr.operator.times input=$expr.operator.divide input=$expr.operator.pct input=$expr.operator.positive input=$expr.operator.negative input=$expr.lexeme.plus input=$expr.lexeme.minus input=$expr.lexeme.uminus input=$expr.lexeme.times input=$expr.lexeme.divide input=$expr.lexeme.utimes input=$expr.lexeme.udivide input=$expr.lexeme.plus_word input=$expr.lexeme.minus_word input=$expr.lexeme.times_word input=$expr.lexeme.multiply_by input=$expr.lexeme.divide_by input=$expr.lexeme.percent_of input=$expr.lexeme.pct_of input=$expr.lexeme.zero input=$expr.lexeme.one input=$expr.lexeme.two input=$expr.lexeme.three input=$expr.lexeme.four input=$expr.lexeme.five input=$expr.lexeme.six input=$expr.lexeme.seven input=$expr.lexeme.eight input=$expr.lexeme.nine input=$expr.lexeme.ten input=$expr.lexeme.eleven input=$expr.lexeme.twelve
@query.result expr.parse_result query=$query turn=$turn grammar=$expression.english status=parsed root=$query.node.2 token=$query.token.0 token=$query.token.1 token=$query.token.2 node=$query.node.0 node=$query.node.1 node=$query.node.2
@query.token.0 expr.token query=$query turn=$turn index=0 kind=literal start=8 end=13 text="three" gap="" literal="3" lexeme=$expr.lexeme.three
@query.token.1 expr.token query=$query turn=$turn index=1 kind=operator start=14 end=27 text="multiplied\tby" gap=" " lexeme=$expr.lexeme.multiply_by operator=$expr.operator.times
@query.token.2 expr.token query=$query turn=$turn index=2 kind=literal start=28 end=31 text="ten" gap=" " literal="10" lexeme=$expr.lexeme.ten
@query.node.0 expr.node query=$query turn=$turn kind=literal token=$query.token.0 start=8 end=13 literal="3"
@query.node.1 expr.node query=$query turn=$turn kind=literal token=$query.token.2 start=28 end=31 literal="10"
@query.node.2 expr.node query=$query turn=$turn kind=infix token=$query.token.1 start=8 end=31 operator=$expr.operator.times left=$query.node.0 right=$query.node.1
@receipt.query exec.receipt scope=expression_analysis operation=tool.parse_expression_ir activation=query writes=query.result writes=query.token.0 writes=query.token.1 writes=query.token.2 writes=query.node.0 writes=query.node.1 writes=query.node.2
```

## Request

```sop
@turn turn.input text="What is three multiplied\tby ten?"
@q syntax.clause form=interrogative verb="is" subject=$what complement=$subject
@what syntax.nominal head="What"
@subject syntax.nominal head="expression"
```

## Result

### Variant 1

```sop
@verified ground.expression_verified turn=$turn start=8 end=31 text="three multiplied\tby ten" request=$request result=$query.result query=$query root=$query.node.2 source=$q grammar=$expression.english node=$query.node.0 node=$query.node.1 node=$query.node.2 token=$query.token.0 token=$query.token.1 token=$query.token.2
@proof.query.token.0 ground.expression_token_proof query=$query turn=$turn index=0 kind=literal start=8 end=13 text="three" gap="" literal="3" lexeme=$expr.lexeme.three origin=$query.token.0 result=$query.result
@proof.query.token.1 ground.expression_token_proof query=$query turn=$turn index=1 kind=operator start=14 end=27 text="multiplied\tby" gap=" " lexeme=$expr.lexeme.multiply_by operator=$expr.operator.times origin=$query.token.1 result=$query.result
@proof.query.token.2 ground.expression_token_proof query=$query turn=$turn index=2 kind=literal start=28 end=31 text="ten" gap=" " literal="10" lexeme=$expr.lexeme.ten origin=$query.token.2 result=$query.result
@proof.query.node.0 ground.expression_node_proof query=$query turn=$turn kind=literal token=$query.token.0 start=8 end=13 literal="3" origin=$query.node.0 result=$query.result
@proof.query.node.1 ground.expression_node_proof query=$query turn=$turn kind=literal token=$query.token.2 start=28 end=31 literal="10" origin=$query.node.1 result=$query.result
@proof.query.node.2 ground.expression_node_proof query=$query turn=$turn kind=infix token=$query.token.1 start=8 end=31 operator=$expr.operator.times left=$query.node.0 right=$query.node.1 origin=$query.node.2 result=$query.result
```
