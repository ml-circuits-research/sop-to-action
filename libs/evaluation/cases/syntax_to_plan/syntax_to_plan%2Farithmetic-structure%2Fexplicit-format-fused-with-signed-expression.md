---
id: "syntax_to_plan/arithmetic-structure/explicit-format-fused-with-signed-expression"
stage: "syntax_to_plan"
family: "arithmetic-structure"
origin: "eval/stages/computation-cases.mjs#syntax_to_plan/arithmetic-structure/explicit-format-fused-with-signed-expression"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="What is 34 + −15? Answer with only the number."
@q syntax.clause form=interrogative verb="is" subject=$what complement=$expression
@what syntax.nominal head="What"
@expression syntax.nominal head="34 + −15? Answer"
@with syntax.relation marker="with" from=$expression to=$number attachment=ambiguous
@number syntax.nominal head="number" dependent="only" dependent="the"
@turn.input.span.1 turn.lexical_span turn=$turn.input source=$q field=verb occurrence=1 first=1 last=1 start=5 last_start=5 end=7 text="is"
@turn.input.span.2 turn.lexical_span turn=$turn.input source=$what field=head occurrence=1 first=0 last=0 start=0 last_start=0 end=4 text="What"
@turn.input.span.3 turn.lexical_span turn=$turn.input source=$expression field=head occurrence=1 first=2 last=6 start=8 last_start=18 penultimate_end=16 end=24 text="34 + −15? Answer"
@turn.input.span.4 turn.lexical_span turn=$turn.input source=$with field=marker occurrence=1 first=7 last=7 start=25 last_start=25 end=29 text="with"
@turn.input.span.5 turn.lexical_span turn=$turn.input source=$number field=head occurrence=1 first=10 last=10 start=39 last_start=39 end=45 text="number"
@turn.input.span.6 turn.lexical_span turn=$turn.input source=$number field=dependent occurrence=1 first=8 last=8 start=30 last_start=30 end=34 text="only"
@turn.input.span.7 turn.lexical_span turn=$turn.input source=$number field=dependent occurrence=2 first=9 last=9 start=35 last_start=35 end=38 text="the"
@surface sem.surface_relation turn=$turn.input edge=$with parser_owner=$expression surface_owner=$expression target=$number owner_span=$turn.input.span.3 marker_span=$turn.input.span.4 target_span=$turn.input.span.6 policy=$surface.answer mode=written
@obligation sem.answer_obligation turn=$turn.input owner=$expression nominal=$number boundary=$turn.input.span.3 split=18 token="Answer" relation=$with surface_relation=$surface kind=$answer.kind.number policy=$answer.policy span=$turn.input.span.3 span=$turn.input.span.4 span=$turn.input.span.6 span=$turn.input.span.7 span=$turn.input.span.5
@request tool.request_region turn=$turn.input owner=$expression boundary=$turn.input.span.3 split=18 boundary_token="Answer" side=before policy=$answer.region.punctuation tail=$turn.input.span.3 tail=$turn.input.span.4 tail=$turn.input.span.6 tail=$turn.input.span.7 tail=$turn.input.span.5 input=$turn.input input=$turn.input.span.3 input=$expression input=$answer.region.punctuation input=$turn.input.span.4 input=$turn.input.span.6 input=$turn.input.span.7 input=$turn.input.span.5
@receipt.request exec.receipt scope=syntax_to_semantics operation=tool.request_region activation=request writes=region
@region tool.request_region_result query=$request turn=$turn.input owner=$expression boundary=$turn.input.span.3 status=verified start=0 end=18 text="What is 34 + −15? "
@expr ground.expression source=$q input=$expression.english presentation=plain turn=$turn.input start=8 end=16 text="34 + −15"
@query tool.parse_expression_ir grammar=$expression.english turn=$turn.input start=8 end=16 text="34 + −15" input=$turn.input input=$expression.english input=$expr.operator.plus input=$expr.operator.minus input=$expr.operator.times input=$expr.operator.divide input=$expr.operator.pct input=$expr.operator.positive input=$expr.operator.negative input=$expr.lexeme.plus input=$expr.lexeme.minus input=$expr.lexeme.uminus input=$expr.lexeme.times input=$expr.lexeme.divide input=$expr.lexeme.utimes input=$expr.lexeme.udivide input=$expr.lexeme.plus_word input=$expr.lexeme.minus_word input=$expr.lexeme.times_word input=$expr.lexeme.multiply_by input=$expr.lexeme.divide_by input=$expr.lexeme.percent_of input=$expr.lexeme.pct_of input=$expr.lexeme.zero input=$expr.lexeme.one input=$expr.lexeme.two input=$expr.lexeme.three input=$expr.lexeme.four input=$expr.lexeme.five input=$expr.lexeme.six input=$expr.lexeme.seven input=$expr.lexeme.eight input=$expr.lexeme.nine input=$expr.lexeme.ten input=$expr.lexeme.eleven input=$expr.lexeme.twelve
@query.token.0 expr.token turn=$turn.input query=$query index=0 start=8 end=10 text="34" kind=literal gap="" literal="34"
@query.token.1 expr.token turn=$turn.input query=$query index=1 start=11 end=12 text="+" kind=operator gap=" " lexeme=$expr.lexeme.plus operator=$expr.operator.plus operator=$expr.operator.positive
@query.token.2 expr.token turn=$turn.input query=$query index=2 start=13 end=14 text="−" kind=operator gap=" " lexeme=$expr.lexeme.uminus operator=$expr.operator.minus operator=$expr.operator.negative
@query.token.3 expr.token turn=$turn.input query=$query index=3 start=14 end=16 text="15" kind=literal gap="" literal="15"
@query.node.0 expr.node turn=$turn.input query=$query kind=literal token=$query.token.0 start=8 end=10 literal="34"
@query.node.1 expr.node turn=$turn.input query=$query kind=literal token=$query.token.3 start=14 end=16 literal="15"
@query.node.2 expr.node turn=$turn.input query=$query kind=prefix token=$query.token.2 start=13 end=16 operator=$expr.operator.negative child=$query.node.1
@query.node.3 expr.node turn=$turn.input query=$query kind=infix token=$query.token.1 start=8 end=16 operator=$expr.operator.plus left=$query.node.0 right=$query.node.2
@query.result expr.parse_result turn=$turn.input query=$query grammar=$expression.english status=parsed root=$query.node.3 token=$query.token.0 token=$query.token.1 token=$query.token.2 token=$query.token.3 node=$query.node.0 node=$query.node.1 node=$query.node.2 node=$query.node.3
@proof.query.token.0 ground.expression_token_proof turn=$turn.input query=$query index=0 start=8 end=10 text="34" kind=literal gap="" literal="34" result=$query.result origin=$query.token.0
@proof.query.token.1 ground.expression_token_proof turn=$turn.input query=$query index=1 start=11 end=12 text="+" kind=operator gap=" " lexeme=$expr.lexeme.plus operator=$expr.operator.plus operator=$expr.operator.positive result=$query.result origin=$query.token.1
@proof.query.token.2 ground.expression_token_proof turn=$turn.input query=$query index=2 start=13 end=14 text="−" kind=operator gap=" " lexeme=$expr.lexeme.uminus operator=$expr.operator.minus operator=$expr.operator.negative result=$query.result origin=$query.token.2
@proof.query.token.3 ground.expression_token_proof turn=$turn.input query=$query index=3 start=14 end=16 text="15" kind=literal gap="" literal="15" result=$query.result origin=$query.token.3
@proof.query.node.0 ground.expression_node_proof turn=$turn.input query=$query kind=literal token=$query.token.0 start=8 end=10 literal="34" result=$query.result origin=$query.node.0
@proof.query.node.1 ground.expression_node_proof turn=$turn.input query=$query kind=literal token=$query.token.3 start=14 end=16 literal="15" result=$query.result origin=$query.node.1
@proof.query.node.2 ground.expression_node_proof turn=$turn.input query=$query kind=prefix token=$query.token.2 start=13 end=16 operator=$expr.operator.negative child=$query.node.1 result=$query.result origin=$query.node.2
@proof.query.node.3 ground.expression_node_proof turn=$turn.input query=$query kind=infix token=$query.token.1 start=8 end=16 operator=$expr.operator.plus left=$query.node.0 right=$query.node.2 result=$query.result origin=$query.node.3
@receipt.query exec.receipt scope=expression_analysis operation=tool.parse_expression_ir activation=query writes=query.token.0 writes=query.token.1 writes=query.token.2 writes=query.token.3 writes=query.node.0 writes=query.node.1 writes=query.node.2 writes=query.node.3 writes=query.result
@verified ground.expression_verified request=$expr result=$query.result query=$query root=$query.node.3 source=$q grammar=$expression.english turn=$turn.input start=8 end=16 text="34 + −15" node=$query.node.0 node=$query.node.1 node=$query.node.2 node=$query.node.3 token=$query.token.0 token=$query.token.1 token=$query.token.2 token=$query.token.3
```

## Result

### Variant 1

```sop
@goal plan.arithmetic_goal root=$root presentation=plain
@left plan.arithmetic_node op=literal literal="34"
@zero plan.arithmetic_node op=literal literal="0"
@magnitude plan.arithmetic_node op=literal literal="15"
@negative plan.arithmetic_node op=subtract left=$zero right=$magnitude
@root plan.arithmetic_node op=add left=$left right=$negative
```
