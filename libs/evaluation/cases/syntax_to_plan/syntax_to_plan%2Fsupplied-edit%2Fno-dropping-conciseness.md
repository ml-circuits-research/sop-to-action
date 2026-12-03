---
id: "syntax_to_plan/supplied-edit/no-dropping-conciseness"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/no-dropping-conciseness"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Make this text more formal and concise: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=38 start=40 end=92 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="Make" complement=$source modifier="more" modifier="formal" modifier="concise"
@source syntax.nominal head="text" dependent="this"
```

## Result

### Variant 1

```sop
# empty
```
