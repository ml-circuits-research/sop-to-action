---
id: "realization/exploration-batch/evidenced-realization/two-independent-facts"
stage: "realization"
family: "evidenced-realization"
origin: "Independently authored input and boundary constraint"
resultPolicy: "exploration"
expectation: "positive"
---

## Context

```sop
@format cnl.template status=found pattern="{text}"
```

## Request

```sop
@request turn.input text="Give both facts about the map."
@evidence turn.input text="The map has six panels. The last panel shows the river."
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
