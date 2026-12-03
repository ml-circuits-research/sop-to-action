---
id: "syntax_to_plan/supplied-edit/no-unattached-source-or-nominal"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/no-unattached-source-or-nominal"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Rewrite email professionally for interns: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=40 start=42 end=94 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="Rewrite" complement=$source modifier="professionally"
@source syntax.nominal head="email"
@audience syntax.nominal head="interns"
```

## Result

### Variant 1

```sop
# empty
```
