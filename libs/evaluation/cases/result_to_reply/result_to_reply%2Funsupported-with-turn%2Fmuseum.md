---
id: "result_to_reply/unsupported-with-turn/museum"
stage: "result_to_reply"
family: "unsupported-with-turn"
origin: "eval/stages/cases.mjs#result_to_reply/unsupported-with-turn/museum"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is River History Museum?"
```

## Result

### Variant 1

```sop
@expected cnl.render input=$turn input=$template.unsupported
```
