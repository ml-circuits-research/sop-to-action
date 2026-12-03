---
id: "expression_validation/expression-custody-positive/single-spelled-number"
stage: "expression_validation"
family: "expression-custody-positive"
origin: "independent contract fixture: expression-custody-positive"
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
@request ground.expression turn=$turn start=8 end=14 text="Eleven" source=$q input=$expression.english presentation=plain
@query tool.parse_expression_ir turn=$turn start=8 end=14 text="Eleven" grammar=$expression.english input=$turn input=$expression.english input=$expr.operator.plus input=$expr.operator.minus input=$expr.operator.times input=$expr.operator.divide input=$expr.operator.pct input=$expr.operator.positive input=$expr.operator.negative input=$expr.lexeme.plus input=$expr.lexeme.minus input=$expr.lexeme.uminus input=$expr.lexeme.times input=$expr.lexeme.divide input=$expr.lexeme.utimes input=$expr.lexeme.udivide input=$expr.lexeme.plus_word input=$expr.lexeme.minus_word input=$expr.lexeme.times_word input=$expr.lexeme.multiply_by input=$expr.lexeme.divide_by input=$expr.lexeme.percent_of input=$expr.lexeme.pct_of input=$expr.lexeme.zero input=$expr.lexeme.one input=$expr.lexeme.two input=$expr.lexeme.three input=$expr.lexeme.four input=$expr.lexeme.five input=$expr.lexeme.six input=$expr.lexeme.seven input=$expr.lexeme.eight input=$expr.lexeme.nine input=$expr.lexeme.ten input=$expr.lexeme.eleven input=$expr.lexeme.twelve
@query.result expr.parse_result query=$query turn=$turn grammar=$expression.english status=parsed root=$query.node.0 token=$query.token.0 node=$query.node.0
@query.token.0 expr.token query=$query turn=$turn index=0 kind=literal start=8 end=14 text="Eleven" gap="" literal="11" lexeme=$expr.lexeme.eleven
@query.node.0 expr.node query=$query turn=$turn kind=literal token=$query.token.0 start=8 end=14 literal="11"
@receipt.query exec.receipt scope=expression_analysis operation=tool.parse_expression_ir activation=query writes=query.result writes=query.token.0 writes=query.node.0
```

## Request

```sop
@turn turn.input text="What is Eleven?"
@q syntax.clause form=interrogative verb="is" subject=$what complement=$subject
@what syntax.nominal head="What"
@subject syntax.nominal head="expression"
```

## Result

### Variant 1

```sop
@verified ground.expression_verified turn=$turn start=8 end=14 text="Eleven" request=$request result=$query.result query=$query root=$query.node.0 source=$q grammar=$expression.english node=$query.node.0 token=$query.token.0
@proof.query.token.0 ground.expression_token_proof query=$query turn=$turn index=0 kind=literal start=8 end=14 text="Eleven" gap="" literal="11" lexeme=$expr.lexeme.eleven origin=$query.token.0 result=$query.result
@proof.query.node.0 ground.expression_node_proof query=$query turn=$turn kind=literal token=$query.token.0 start=8 end=14 literal="11" origin=$query.node.0 result=$query.result
```
