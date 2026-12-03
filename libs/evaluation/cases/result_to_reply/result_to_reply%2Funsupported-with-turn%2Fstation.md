---
id: "result_to_reply/unsupported-with-turn/station"
stage: "result_to_reply"
family: "unsupported-with-turn"
origin: "eval/stages/cases.mjs#result_to_reply/unsupported-with-turn/station"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is Alder Research Station?"
```

## Result

### Variant 1

```sop
@expected cnl.render input=$turn input=$template.unsupported
```
