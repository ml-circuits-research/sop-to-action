---
id: "syntax_to_semantics/exploration-batch/source-scan-authority/c4589c48"
stage: "syntax_to_semantics"
family: "source-scan-authority"
origin: "eval/stages/source-form-cases.mjs#syntax_to_semantics/source-forms/source-form-without-reader-syntax; intervention removes source.scan_result with its dependent input closure"
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Repeat “clover”."
@original tool.scan_source turn=$turn.input policy=$source.delimiters.default input=$turn.input input=$source.delimiters.default
@receipt.original exec.receipt activation=original scope=source_analysis operation=tool.scan_source writes=original.result writes=original.region.0 writes=original.item.0 writes=original.item.1 writes=original.item.2
```

## Checks

### Forbidden

```sop
@unlicensed sem.source_application
```
