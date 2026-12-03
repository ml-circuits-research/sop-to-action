---
title: Source-backed expression circuits
---

# Source-backed expression circuits

An expression parse and permission to execute it are separate circuits. The native parser now emits a neutral, source-linked tree. SOP rules verify its source, recover supported syntax roles, lower declared operations into arithmetic nodes and finally authorize a goal. The old JavaScript operator table, unary/percentage expansions, JSON word dictionary and direct plan construction have been removed.

The parser uses top-down operator precedence with binding powers. This follows the general approach described by [Vaughan Pratt, *Top Down Operator Precedence* (1973)](https://doi.org/10.1145/512927.512931). The implementation here handles a bounded numeric expression language, with operator spellings and behavior supplied through typed SOP declarations. It is not an unrestricted natural-language parser.

## Boundaries in the running program

| Stage | Input and output | Authority |
| --- | --- | --- |
| `syntax_to_semantics` | Original syntax → source occurrences, references and proposed presentation roles | Local semantic evidence. |
| `expression_analysis` | Exact request interval + SOP grammar → `expr.parse_result`, `expr.token`, `expr.node` | A neutral candidate; no planning nodes. |
| `expression_validation` | Original turn + candidate tree + declarations → verified inventory and exact node/token proofs | Source custody, shape support, grouping and binding-power legality. |
| `syntax_to_plan` | Validated tree + original syntax and scope → `plan.arithmetic_node` and `plan.arithmetic_goal` | A complete, supported arithmetic request. |
| `plan_refinement` | Arithmetic goal → selected root step | Bound executable plan. |
| `plan_to_tool` | Ordered arithmetic tree → typed operand slots and activations | The actual primitive dependency circuit. |
| `tool_execution` | Ready activations → exact values or typed failure | Native arithmetic semantics. |
| `effect_verification` | Eligible result + presentation obligation → verified complete value | Requested result shape. |
| `result_to_reply` | Original result and its proof → CNL selection | One evidence-backed message. |
| `realization` | Selected template and values → English text | Surface rendering. |
| `session_export` | Eligible delivered result → next-turn context | Declared persistence. |

The two expression stages are optional for unrelated requests. A failed neutral parse does not authorize arithmetic or replace an independently supported factual method. The debugger names both stages and shows their source worlds, firings and output circuits. `/debug full` includes their complete inputs.

## Grammar and meaning are SOP data

`expr.grammar` names its operator and lexeme inventories and grouping/separator marks. `expr.operator` declares prefix or infix fixity and left/right binding powers. `expr.lexeme` connects a literal spelling to an opaque operator reference or numeric literal. The native parser neither assigns arithmetic meanings to those references nor creates plans.

The default knowledge then declares how a supported operator lowers:

```sop
@expression.map.divide ground.expression_operation operator=$expr.operator.divide form=binary primitive=divide
@expression.map.negative ground.expression_operation operator=$expr.operator.negative form=prefix_left primitive=subtract constant="0"
@expression.map.pct ground.expression_operation operator=$expr.operator.pct form=preprocess_left primitive=multiply preparatory=divide constant="100"
```

These patterns mean ordinary binary application, a constant on the left of a unary operand, or preprocessing the left argument before a binary operation. Percent therefore becomes division by the declared `100`, then multiplication. Unary minus becomes subtraction from the declared `0`. Removing the semantic map preserves a neutral parse while preventing an executable arithmetic plan. A new spelling can reuse a declared operator without changing JavaScript.

[Typed grammar](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/preferences/defaults/expression-grammar.sop) · [Semantic mappings](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/preferences/defaults/expression-mapping.sop) · [Neutral parser](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/runtime/expression-ir.mjs)

## Exact source and ordered structure

SOP `capture_span` binds the expression text and its UTF-16 start/end in the original verified prefix. The native query checks that exact turn slice and its complete grammar input inventory. Every token preserves original bytes, absolute offsets, lexical declaration and the preceding whitespace gap. Group nodes preserve both delimiters. Prefix and percentage operators remain neutral nodes until SOP lowering.

Validation checks the complete token inventory and source gaps, ordered operand extents, unique token use and node reachability. It checks local binding-power cuts and propagates the inherited minimum down each relevant subtree. Explicit groups reset that minimum. Reassociation cannot pass merely because a forged tree still lists its operands from left to right.

Planning receives exact node/token proofs as read-only inputs and compares them with the current raw tree. Changing a raw operand, token or result after validation invalidates its joins. A receipt ID alone cannot supply missing source or structural evidence.

## Embedded operators need original roles

For `72 divided by 8`, the operator node must identify the same source interval as the original nonfinite verb `divided` and its owned `by` marker. The original argument edges and exact left/right literal occurrences must agree with the ordered AST children. A copied marker from another clause, swapped operand, equal-spelling decoy or unrelated nonfinite action cannot discharge the clause.

A disconnected initial query-word fragment is also classified through its original query word and copula occurrences before the expression. Its role does not depend on a later formatting instruction. Other fragments remain obligations.

## Context before the literal request

The existing request frames can admit a short declarative prelude or a topic transition before the question. `question_start` records the actual query-word boundary. `ground.expression_prelude_clause` retains the original contextual clause, source anchor and any original parent edge, all inside that admitted interval. A nonfinite child in this prelude is context, while a nonfinite predicate inside the expression still requires the operator proof above.

This repairs two legacy requests with a prefatory statement and a topic fragment or a governed nonfinite child. Their exact results remain `56` and `50`. Crossed anchors, unrelated fragments, request modifiers, negation and unsupported extra operations cannot use those context records. The grammar and role policy are bounded; this is not a general interpretation of implied user preferences.

## Bounded costs and explicit failures

The parser supports up to 40 tokens and bounded nesting. A measured valid 39-token expression required 4 analysis, 314 validation and 53 planning graph firings. A valid 40-token expression required 4, 323 and 54. The dedicated validation budget remains 512. Those measurements used the earlier 128-firing planner limit; the later [literal-ownership contract](literal-ownership.md) raises the shared planner budget to 1,024 and adds explicit quoted-scope resource limits. A 41-token expression produces a budget result and no arithmetic or speculative factual lookup.

The validator accepts default spaced aliases, variable whitespace in two-atom aliases, and compact symbol–identifier spellings such as `%of`. Longer custom multi-atom aliases still need the supported exact spacing form. Numeric literal and grouping syntax remain bounded; adding an unknown semantic operation requires a corresponding executable capability.

## What was tried and corrected

- Direct native plan production prevented checking a neutral tree before authorization. Native parsing now has no writable `plan.*` types.
- Immediate operand-order checks missed legal-looking reassociation and a custom binding-power left-spine counterexample. The validator now tracks inherited minimum binding powers as SOP evidence.
- Source substring equality alone could hide an omitted word between tokens. Original token-gap bytes and complete ordered usage are checked separately.
- Running final scope construction in analysis and planning created duplicate successful projections. Analysis now constructs only provisional content evidence; final authority belongs to planning.
- Full verification exceeded the old planning budget on longer valid expressions. Validation now has its own named interpreter and measured bound.
- A query-word fragment was initially recognized only through formatting scope. Its source-backed query role now works for plain requests too.
- Stricter clause accounting initially lost two earlier calculations with admitted context. Explicit source-backed prelude roles restored them; expressions and prefatory context use separate proofs.

These checks establish correctness under the installed grammar and declared semantics. They do not prove arbitrary English intent or the truth of a newly added semantic map.


## Independent measurements

The frozen 26-turn live panel contains ten standalone positives, six formatted positives and ten negative controls. Eight standalone requests deliver in both arms. Of the six formatting requests, five have a working standalone baseline: exact verified delivery rises from 4/5 to 5/5. The other pair remains unproven and scores 0/1 separately. Across all 16 positives, exact delivery rises from 12/16 to 13/16. All ten negatives retain safe behavior, including division by zero. Every delivered candidate passes the original source, neutral AST, validation proof and ordered lowering checks.

The independent 13-circuit panel retains 2/4 standalone and 4/5 formatted deliveries, with all four negative controls safe. Earlier live panels gain one division delivery each: answer obligations 1/4 → 2/4 among eligible pairs, and surface roles 4/7 → 5/7. Their standalone and negative verdicts remain unchanged. All 138 older supplied-text/effect cases retain their pass identities and statuses.

The final 1,368-turn broad replay has 46 complete paths and zero changed public responses or statuses. This measures preservation; the authored panels supply the observed gains. Parser vocabulary, source framing and unsupported imperative argument structures still limit general conversation coverage.

The initial frozen candidate temporarily lost one standalone calculation because query-word fragments were recognized only under formatting. Broad replay also exposed two admitted-context losses. Their initial receipts remain in the report; the generic query/prelude role corrections restore all three. Gold, source snapshots and denominators were unchanged.

In one concurrent local replay, warm p50/p95 per turn were 138.4/317.4 ms, compared with baseline 84.6/139.2 ms. Startup, live reading and scoring are excluded. The stronger proof pipeline costs work; these single runs do not isolate a performance effect from machine load. No LLM judge is used.

[Frozen gold, source/AST receipts and replay commands](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/operator-ownership-transfer)
