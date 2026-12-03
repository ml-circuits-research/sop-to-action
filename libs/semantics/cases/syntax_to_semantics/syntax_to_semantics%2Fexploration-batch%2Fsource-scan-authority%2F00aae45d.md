---
id: "syntax_to_semantics/exploration-batch/source-scan-authority/00aae45d"
stage: "syntax_to_semantics"
family: "source-scan-authority"
origin: "eval/stages/source-form-cases.mjs#syntax_to_semantics/source-forms/reply-fragment-reuses-the-outside-tape; intervention removes source.scan_result with its dependent input closure"
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Repeat “clover”. Answer in one word."
@formatted_original tool.scan_source turn=$turn.input policy=$source.delimiters.default input=$turn.input input=$source.delimiters.default
@receipt.formatted_original exec.receipt activation=formatted_original scope=source_analysis operation=tool.scan_source writes=formatted_original.result writes=formatted_original.region.0 writes=formatted_original.item.0 writes=formatted_original.item.1 writes=formatted_original.item.2 writes=formatted_original.item.3 writes=formatted_original.item.4 writes=formatted_original.item.5 writes=formatted_original.item.6 writes=formatted_original.item.7
```

## Checks

### Forbidden

```sop
@unlicensed sem.source_application
```
