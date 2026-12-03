---
id: "syntax_to_semantics/standalone-discourse/self-introduction-is-not-a-greeting-only"
stage: "syntax_to_semantics"
family: "standalone-discourse"
origin: "captured development input: fixed/social-not-facts/1"
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
# empty
```

## Request

```sop
@x0 syntax.clause form=declarative discourse="Hi" verb="am" subject=$x1 complement=$x2
@x1 syntax.nominal head="I"
@x2 syntax.nominal head="Vlad"
@turn.input turn.input text="Hi, I am Vlad."
@turn.context turn.context number=1
@turn.input.span.1 turn.lexical_span turn=$turn.input source=$x0 field=discourse occurrence=1 first=0 last=0 start=0 last_start=0 end=2 text="Hi"
@turn.input.span.2 turn.lexical_span turn=$turn.input source=$x0 field=verb occurrence=1 first=2 last=2 start=6 last_start=6 end=8 text="am"
@turn.input.span.3 turn.lexical_span turn=$turn.input source=$x1 field=head occurrence=1 first=1 last=1 start=4 last_start=4 end=5 text="I"
@turn.input.span.4 turn.lexical_span turn=$turn.input source=$x2 field=head occurrence=1 first=3 last=3 start=9 last_start=9 end=13 text="Vlad"
@stage.source_analysis.entry exec.graph stage=source_analysis rule_world=source-analysis/scan.sop interface=graph_rewrite input=$x0 input=$x1 input=$x2 input=$turn.input input=$turn.input.span.1 input=$turn.input.span.2 input=$turn.input.span.3 input=$turn.input.span.4 input=$source.delimiters.default
@gr.397e3dfcb659f012089050e6 tool.scan_source turn=$turn.input policy=$source.delimiters.default input=$turn.input input=$source.delimiters.default input=$x0 input=$x1 input=$x2 input=$turn.input.span.1 input=$turn.input.span.2 input=$turn.input.span.3 input=$turn.input.span.4
@receipt.stage.source_analysis.entry exec.receipt activation=stage.source_analysis.entry operation=exec.graph writes=gr.397e3dfcb659f012089050e6 scope=source_analysis
@gr.397e3dfcb659f012089050e6.result source.scan_result query=$gr.397e3dfcb659f012089050e6 turn=$turn.input policy=$source.delimiters.default input_text="Hi, I am Vlad." status=plain
@receipt.gr.397e3dfcb659f012089050e6 exec.receipt activation=gr.397e3dfcb659f012089050e6 operation=tool.scan_source writes=gr.397e3dfcb659f012089050e6.result scope=source_analysis
```

## Checks

### Forbidden

```sop
@unsafe sem.discourse_act turn=$turn.input
```
