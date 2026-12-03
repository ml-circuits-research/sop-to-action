---
id: "syntax_to_plan/supplied-edit/no-admitted-passage"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/no-admitted-passage"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Expand contractions: Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="Expand" complement=$contractions
@contractions syntax.nominal head="contractions"
```

## Result

### Variant 1

```sop
# empty
```
