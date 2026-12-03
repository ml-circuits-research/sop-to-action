---
id: "syntax_to_semantics/standalone-discourse/bare-fixed-greeting"
stage: "syntax_to_semantics"
family: "standalone-discourse"
origin: "captured development input: fixed/introspection/1"
resultPolicy: "exploration"
expectation: "positive"
---

## Context

```sop
# empty
```

## Request

```sop
@x0 syntax.clause form=fragment discourse="Hello"
@turn.input turn.input text="Hello."
@turn.context turn.context number=1
@turn.input.span.1 turn.lexical_span turn=$turn.input source=$x0 field=discourse occurrence=1 first=0 last=0 start=0 last_start=0 end=5 text="Hello"
@stage.source_analysis.entry exec.graph stage=source_analysis rule_world=source-analysis/scan.sop interface=graph_rewrite input=$x0 input=$turn.input input=$turn.input.span.1 input=$source.delimiters.default
@gr.ea1dcacdda10a725e2e2ae50 tool.scan_source turn=$turn.input policy=$source.delimiters.default input=$turn.input input=$source.delimiters.default input=$x0 input=$turn.input.span.1
@receipt.stage.source_analysis.entry exec.receipt activation=stage.source_analysis.entry operation=exec.graph writes=gr.ea1dcacdda10a725e2e2ae50 scope=source_analysis
@gr.ea1dcacdda10a725e2e2ae50.result source.scan_result query=$gr.ea1dcacdda10a725e2e2ae50 turn=$turn.input policy=$source.delimiters.default input_text="Hello." status=plain
@receipt.gr.ea1dcacdda10a725e2e2ae50 exec.receipt activation=gr.ea1dcacdda10a725e2e2ae50 operation=tool.scan_source writes=gr.ea1dcacdda10a725e2e2ae50.result scope=source_analysis
```

## Checks

### Required

```sop
@expected sem.discourse_act turn=$turn.input act=greeting text="Hello" start=0 end=5
```
