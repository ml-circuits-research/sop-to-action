---
id: "syntax_to_semantics/standalone-discourse/gratitude-following-an-explanation"
stage: "syntax_to_semantics"
family: "standalone-discourse"
origin: "captured development input: fixed/social-not-facts/11"
resultPolicy: "exploration"
expectation: "positive"
---

## Context

```sop
# empty
```

## Request

```sop
@x0 syntax.nominal head="That"
@x1 syntax.clause form=declarative verb="is" discourse="thanks" subject=$x0 complement=$x2
@x2 syntax.nominal head="all"
@x3 syntax.nominal head="I"
@x5 syntax.clause form=declarative verb="needed" subject=$x3
@x4 syntax.relation from=$x2 to=$x5
@turn.input turn.input text="That is all I needed, thanks."
@turn.context turn.context number=11
@turn.input.span.1 turn.lexical_span turn=$turn.input source=$x0 field=head occurrence=1 first=0 last=0 start=0 last_start=0 end=4 text="That"
@turn.input.span.2 turn.lexical_span turn=$turn.input source=$x1 field=verb occurrence=1 first=1 last=1 start=5 last_start=5 end=7 text="is"
@turn.input.span.3 turn.lexical_span turn=$turn.input source=$x1 field=discourse occurrence=1 first=5 last=5 start=22 last_start=22 end=28 text="thanks"
@turn.input.span.4 turn.lexical_span turn=$turn.input source=$x2 field=head occurrence=1 first=2 last=2 start=8 last_start=8 end=11 text="all"
@turn.input.span.5 turn.lexical_span turn=$turn.input source=$x3 field=head occurrence=1 first=3 last=3 start=12 last_start=12 end=13 text="I"
@turn.input.span.6 turn.lexical_span turn=$turn.input source=$x5 field=verb occurrence=1 first=4 last=4 start=14 last_start=14 end=20 text="needed"
@stage.source_analysis.entry exec.graph stage=source_analysis rule_world=source-analysis/scan.sop interface=graph_rewrite input=$x0 input=$x1 input=$x2 input=$x3 input=$x5 input=$x4 input=$turn.input input=$turn.input.span.1 input=$turn.input.span.2 input=$turn.input.span.3 input=$turn.input.span.4 input=$turn.input.span.5 input=$turn.input.span.6 input=$source.delimiters.default
@gr.cf5e1dda412b63e9a96a829d tool.scan_source turn=$turn.input policy=$source.delimiters.default input=$turn.input input=$source.delimiters.default input=$x1 input=$x5 input=$x0 input=$x2 input=$x3 input=$x4 input=$turn.input.span.1 input=$turn.input.span.2 input=$turn.input.span.3 input=$turn.input.span.4 input=$turn.input.span.5 input=$turn.input.span.6
@receipt.stage.source_analysis.entry exec.receipt activation=stage.source_analysis.entry operation=exec.graph writes=gr.cf5e1dda412b63e9a96a829d scope=source_analysis
@gr.cf5e1dda412b63e9a96a829d.result source.scan_result query=$gr.cf5e1dda412b63e9a96a829d turn=$turn.input policy=$source.delimiters.default input_text="That is all I needed, thanks." status=plain
@receipt.gr.cf5e1dda412b63e9a96a829d exec.receipt activation=gr.cf5e1dda412b63e9a96a829d operation=tool.scan_source writes=gr.cf5e1dda412b63e9a96a829d.result scope=source_analysis
```
