---
id: "expression_validation/arithmetic-neutral-ir/a-declared-symbol-and-identifier-alias-can-be-adjacent"
stage: "expression_validation"
family: "arithmetic-neutral-ir"
origin: "eval/stages/computation-cases.mjs#expression_validation/arithmetic-neutral-ir/a-declared-symbol-and-identifier-alias-can-be-adjacent"
withoutDefaults: ["expression.english"]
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
@turn.input turn.input text="What is 13@join2 29?"
@expr ground.expression source=$q input=$expression.english presentation=plain turn=$turn.input start=8 end=19 text="13@join2 29"
@query tool.parse_expression_ir grammar=$expression.english turn=$turn.input start=8 end=19 text="13@join2 29" input=$turn.input input=$expression.english input=$expr.operator.plus input=$expr.operator.minus input=$expr.operator.times input=$expr.operator.divide input=$expr.operator.pct input=$expr.operator.positive input=$expr.operator.negative input=$expr.lexeme.plus input=$expr.lexeme.minus input=$expr.lexeme.uminus input=$expr.lexeme.times input=$expr.lexeme.divide input=$expr.lexeme.utimes input=$expr.lexeme.udivide input=$expr.lexeme.plus_word input=$expr.lexeme.minus_word input=$expr.lexeme.times_word input=$expr.lexeme.multiply_by input=$expr.lexeme.divide_by input=$expr.lexeme.percent_of input=$expr.lexeme.pct_of input=$expr.lexeme.zero input=$expr.lexeme.one input=$expr.lexeme.two input=$expr.lexeme.three input=$expr.lexeme.four input=$expr.lexeme.five input=$expr.lexeme.six input=$expr.lexeme.seven input=$expr.lexeme.eight input=$expr.lexeme.nine input=$expr.lexeme.ten input=$expr.lexeme.eleven input=$expr.lexeme.twelve input=$fixture.symbol_join
@query.token.0 expr.token turn=$turn.input query=$query index=0 start=8 end=10 text="13" kind=literal gap="" literal="13"
@query.token.1 expr.token turn=$turn.input query=$query index=1 start=10 end=16 text="@join2" kind=operator gap="" lexeme=$fixture.symbol_join operator=$expr.operator.plus
@query.token.2 expr.token turn=$turn.input query=$query index=2 start=17 end=19 text="29" kind=literal gap=" " literal="29"
@query.node.0 expr.node turn=$turn.input query=$query kind=literal token=$query.token.0 start=8 end=10 literal="13"
@query.node.1 expr.node turn=$turn.input query=$query kind=literal token=$query.token.2 start=17 end=19 literal="29"
@query.node.2 expr.node turn=$turn.input query=$query kind=infix token=$query.token.1 start=8 end=19 operator=$expr.operator.plus left=$query.node.0 right=$query.node.1
@query.result expr.parse_result turn=$turn.input query=$query grammar=$expression.english status=parsed root=$query.node.2 token=$query.token.0 token=$query.token.1 token=$query.token.2 node=$query.node.0 node=$query.node.1 node=$query.node.2
@receipt.query exec.receipt scope=expression_analysis operation=tool.parse_expression_ir activation=query writes=query.token.0 writes=query.token.1 writes=query.token.2 writes=query.node.0 writes=query.node.1 writes=query.node.2 writes=query.result
@expression.english expr.grammar open="(" close=")" separator="," operator=$expr.operator.plus operator=$expr.operator.minus operator=$expr.operator.times operator=$expr.operator.divide operator=$expr.operator.pct operator=$expr.operator.positive operator=$expr.operator.negative lexeme=$expr.lexeme.plus lexeme=$expr.lexeme.minus lexeme=$expr.lexeme.uminus lexeme=$expr.lexeme.times lexeme=$expr.lexeme.divide lexeme=$expr.lexeme.utimes lexeme=$expr.lexeme.udivide lexeme=$expr.lexeme.plus_word lexeme=$expr.lexeme.minus_word lexeme=$expr.lexeme.times_word lexeme=$expr.lexeme.multiply_by lexeme=$expr.lexeme.divide_by lexeme=$expr.lexeme.percent_of lexeme=$expr.lexeme.pct_of lexeme=$expr.lexeme.zero lexeme=$expr.lexeme.one lexeme=$expr.lexeme.two lexeme=$expr.lexeme.three lexeme=$expr.lexeme.four lexeme=$expr.lexeme.five lexeme=$expr.lexeme.six lexeme=$expr.lexeme.seven lexeme=$expr.lexeme.eight lexeme=$expr.lexeme.nine lexeme=$expr.lexeme.ten lexeme=$expr.lexeme.eleven lexeme=$expr.lexeme.twelve lexeme=$fixture.symbol_join
@fixture.symbol_join expr.lexeme surface="@ join2" operator=$expr.operator.plus
```

## Result

### Variant 1

```sop
@verified ground.expression_verified turn=$turn.input start=8 end=19 text="13@join2 29" request=$expr result=$query.result query=$query root=$query.node.2 source=$q grammar=$expression.english node=$query.node.0 node=$query.node.1 node=$query.node.2 token=$query.token.0 token=$query.token.1 token=$query.token.2
@proof.query.token.0 ground.expression_token_proof query=$query turn=$turn.input index=0 kind=literal start=8 end=10 text="13" gap="" literal="13" origin=$query.token.0 result=$query.result
@proof.query.token.1 ground.expression_token_proof query=$query turn=$turn.input index=1 kind=operator start=10 end=16 text="@join2" gap="" lexeme=$fixture.symbol_join operator=$expr.operator.plus origin=$query.token.1 result=$query.result
@proof.query.token.2 ground.expression_token_proof query=$query turn=$turn.input index=2 kind=literal start=17 end=19 text="29" gap=" " literal="29" origin=$query.token.2 result=$query.result
@proof.query.node.0 ground.expression_node_proof query=$query turn=$turn.input kind=literal token=$query.token.0 start=8 end=10 literal="13" origin=$query.node.0 result=$query.result
@proof.query.node.1 ground.expression_node_proof query=$query turn=$turn.input kind=literal token=$query.token.2 start=17 end=19 literal="29" origin=$query.node.1 result=$query.result
@proof.query.node.2 ground.expression_node_proof query=$query turn=$turn.input kind=infix token=$query.token.1 start=8 end=19 operator=$expr.operator.plus left=$query.node.0 right=$query.node.1 origin=$query.node.2 result=$query.result
```
