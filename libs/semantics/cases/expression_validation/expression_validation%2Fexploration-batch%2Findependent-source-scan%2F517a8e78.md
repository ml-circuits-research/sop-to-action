---
id: "expression_validation/exploration-batch/independent-source-scan/517a8e78"
stage: "expression_validation"
family: "independent-source-scan"
origin: "eval/stages/source-form-cases.mjs#expression_validation/source-forms/changed-input-before-sealing-keeps-no-authority; intervention removes source.scan_result with its dependent input closure"
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Repeat “clover”. Translate it."
@original tool.scan_source turn=$turn.input policy=$source.delimiters.default input=$turn.input input=$source.delimiters.default
@receipt.original exec.receipt activation=original scope=source_analysis operation=tool.scan_source writes=original.result writes=original.region.0 writes=original.item.0 writes=original.item.1 writes=original.item.2
@fresh tool.scan_source turn=$turn.input policy=$source.delimiters.default input=$turn.input input=$source.delimiters.default
@receipt.fresh exec.receipt activation=fresh scope=expression_analysis operation=tool.scan_source writes=fresh.result writes=fresh.region.0 writes=fresh.item.0 writes=fresh.item.1 writes=fresh.item.2
```

## Checks

### Forbidden

```sop
@unlicensed ground.source_tape_seal
```
