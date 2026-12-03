---
id: "expression_analysis/expression-declared-grammar/symbol-and-identifier"
stage: "expression_analysis"
family: "expression-declared-grammar"
origin: "independent contract fixture: expression-declared-grammar"
withoutDefaults: ["expression.english"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@expression.english expr.grammar open="(" close=")" separator="," operator=$expr.operator.plus operator=$expr.operator.minus operator=$expr.operator.times operator=$expr.operator.divide operator=$expr.operator.pct operator=$expr.operator.positive operator=$expr.operator.negative lexeme=$expr.lexeme.plus lexeme=$expr.lexeme.minus lexeme=$expr.lexeme.uminus lexeme=$expr.lexeme.times lexeme=$expr.lexeme.divide lexeme=$expr.lexeme.utimes lexeme=$expr.lexeme.udivide lexeme=$expr.lexeme.plus_word lexeme=$expr.lexeme.minus_word lexeme=$expr.lexeme.times_word lexeme=$expr.lexeme.multiply_by lexeme=$expr.lexeme.divide_by lexeme=$expr.lexeme.percent_of lexeme=$expr.lexeme.pct_of lexeme=$expr.lexeme.zero lexeme=$expr.lexeme.one lexeme=$expr.lexeme.two lexeme=$expr.lexeme.three lexeme=$expr.lexeme.four lexeme=$expr.lexeme.five lexeme=$expr.lexeme.six lexeme=$expr.lexeme.seven lexeme=$expr.lexeme.eight lexeme=$expr.lexeme.nine lexeme=$expr.lexeme.ten lexeme=$expr.lexeme.eleven lexeme=$expr.lexeme.twelve lexeme=$fixture.symbol_join
@fixture.symbol_join expr.lexeme surface="@ join2" operator=$expr.operator.plus
```

## Request

```sop
@turn turn.input text="What is 13@join2 29?"
@q syntax.clause form=interrogative verb="is" subject=$what complement=$subject
@what syntax.nominal head="What"
@subject syntax.nominal head="expression"
```

## Result

### Variant 1

```sop
@query.result expr.parse_result turn=$turn grammar=$expression.english status=parsed root=$query.node.2 token=$query.token.0 token=$query.token.1 token=$query.token.2 node=$query.node.0 node=$query.node.1 node=$query.node.2
@query.token.0 expr.token turn=$turn index=0 kind=literal start=8 end=10 text="13" gap="" literal="13"
@query.token.1 expr.token turn=$turn index=1 kind=operator start=10 end=16 text="@join2" gap="" lexeme=$fixture.symbol_join operator=$expr.operator.plus
@query.token.2 expr.token turn=$turn index=2 kind=literal start=17 end=19 text="29" gap=" " literal="29"
@query.node.0 expr.node turn=$turn kind=literal token=$query.token.0 start=8 end=10 literal="13"
@query.node.1 expr.node turn=$turn kind=literal token=$query.token.2 start=17 end=19 literal="29"
@query.node.2 expr.node turn=$turn kind=infix token=$query.token.1 start=8 end=19 operator=$expr.operator.plus left=$query.node.0 right=$query.node.1
```
