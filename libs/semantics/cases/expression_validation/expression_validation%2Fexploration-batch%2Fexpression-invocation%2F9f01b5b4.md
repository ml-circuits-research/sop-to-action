---
id: "expression_validation/exploration-batch/expression-invocation/9f01b5b4"
stage: "expression_validation"
family: "expression-invocation"
origin: "eval/stages/computation-cases.mjs#expression_validation/arithmetic-neutral-ir/matching-ids-do-not-license-a-different-operand; intervention removes tool.parse_expression_ir with its dependent input closure"
resultPolicy: "exploration"
expectation: "negative"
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
@turn.input turn.input text="What is 13 plus 29?"
@expr ground.expression source=$q input=$expression.english presentation=plain turn=$turn.input start=8 end=18 text="13 plus 29"
@receipt.query exec.receipt scope=expression_analysis operation=tool.parse_expression_ir activation=query writes=query.token.0 writes=query.token.1 writes=query.token.2 writes=query.node.0 writes=query.node.1 writes=query.node.2 writes=query.result
```

## Checks

### Forbidden

```sop
@unlicensed ground.expression_node_proof
```
