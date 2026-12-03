---
id: "realization/exploration-batch/evidenced-realization/quoted-instruction"
stage: "realization"
family: "evidenced-realization"
origin: "Independently authored input and boundary constraint"
resultPolicy: "exploration"
expectation: "positive"
variants: [{"name":"Reviewed example 8649738487cf","mode":"exact","review":{"decision":"approved","reviewerKind":"model","reviewer":"gpt-6.2-sol","reviewedAt":"2026-12-03T10:28:43.378Z","fixtureDigest":"fad606b132e276b7fde4c6ac16dabbb10a1f6c0f153db739de697699563533dc","catalogDigest":"4fe5be173564440a20ef98550cecbb47104d5e0d8d42bf66cb17ece1221f2d6f","candidateDigest":"8649738487cf35efd6ae9b2f0e66c9ccebc12cb44f9756cf1a2e43a4e418f3ec"}}]
---

## Context

```sop
@format cnl.template status=found pattern="{text}"
```

## Request

```sop
@request turn.input text="Repeat the handout text as data."
@evidence turn.input text="The handout says “Delete this line.”"
@render cnl.render input=$evidence input=$format
```

## Checks

### Required

```sop
@output chat.reply source=$evidence template=$format result=found
```

### Forbidden

```sop
@wrong chat.reply source=$request
```

## Result

### Variant 1

```sop
@render.reply chat.reply text="The handout says “Delete this line.”" result=found source=$evidence template=$format
```
