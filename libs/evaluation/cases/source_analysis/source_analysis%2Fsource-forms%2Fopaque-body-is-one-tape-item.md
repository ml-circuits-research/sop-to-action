---
id: "source_analysis/source-forms/opaque-body-is-one-tape-item"
stage: "source_analysis"
family: "source-forms"
origin: "eval/stages/source-form-cases.mjs#source_analysis/source-forms/opaque-body-is-one-tape-item"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Repeat “clover”."
```

## Result

### Variant 1

```sop
@scan source.scan_result turn=$turn.input status=verified region=$body item=$command item=$literal item=$terminal
@body source.literal_region turn=$turn.input text="clover" start=8 end=14 container_start=7 container_end=15
@command source.item index=0 kind=word text="Repeat"
@literal source.item index=1 kind=literal region=$body
@terminal source.item index=2 kind=punct text="."
```
