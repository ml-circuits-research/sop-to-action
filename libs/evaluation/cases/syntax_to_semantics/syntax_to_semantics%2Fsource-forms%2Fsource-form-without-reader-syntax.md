---
id: "syntax_to_semantics/source-forms/source-form-without-reader-syntax"
stage: "syntax_to_semantics"
family: "source-forms"
origin: "eval/stages/source-form-cases.mjs#syntax_to_semantics/source-forms/source-form-without-reader-syntax"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Repeat “clover”."
@original tool.scan_source turn=$turn.input policy=$source.delimiters.default input=$turn.input input=$source.delimiters.default
@original.result source.scan_result query=$original turn=$turn.input policy=$source.delimiters.default input_text="Repeat “clover”." status=verified trailing_gap="" region=$original.region.0 item=$original.item.0 item=$original.item.1 item=$original.item.2
@original.region.0 source.literal_region query=$original turn=$turn.input policy=$source.delimiters.default result=$original.result index=0 container_start=7 start=8 end=14 container_end=15 text="clover"
@original.item.0 source.item query=$original turn=$turn.input result=$original.result index=0 kind=word start=0 end=6 text="Repeat" gap=""
@original.item.1 source.item query=$original turn=$turn.input result=$original.result index=1 kind=literal start=7 end=15 gap=" " region=$original.region.0
@original.item.2 source.item query=$original turn=$turn.input result=$original.result index=2 kind=punct start=15 end=16 text="." gap=""
@receipt.original exec.receipt activation=original scope=source_analysis operation=tool.scan_source writes=original.result writes=original.region.0 writes=original.item.0 writes=original.item.1 writes=original.item.2
```

## Result

### Variant 1

```sop
@application sem.source_application turn=$turn.input result=$original.result form=$source.form.unary frame=$action.repeat mapping=$action.repeat.ports operation=repeat first=$original.region.0
```
