---
id: "syntax_to_plan/supplied-edit/packed-result-noun-retains-format-requirement"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/packed-result-noun-retains-format-requirement"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Make this email sound more formal: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=33 start=35 end=87 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="Make" complement=$source modifier="more" modifier="formal"
@source syntax.nominal head="sound" dependent="this" dependent="email" dependent="as" dependent="bullet" dependent="points"
```

## Result

### Variant 1

```sop
# empty
```
