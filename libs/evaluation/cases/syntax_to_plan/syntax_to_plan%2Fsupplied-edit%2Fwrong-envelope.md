---
id: "syntax_to_plan/supplied-edit/wrong-envelope"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/wrong-envelope"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Expand contractions: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.extract" directive_end=19 start=21 end=73 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="Expand" complement=$contractions
@contractions syntax.nominal head="contractions"
```

## Result

### Variant 1

```sop
# empty
```
