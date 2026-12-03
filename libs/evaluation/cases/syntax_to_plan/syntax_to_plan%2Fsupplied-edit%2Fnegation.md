---
id: "syntax_to_plan/supplied-edit/negation"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/negation"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Expand contractions without changing their meaning: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=50 start=52 end=104 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="Expand" complement=$contractions
@contractions syntax.nominal head="contractions"
@meaning syntax.nominal head="meaning" dependent="their"
@without syntax.relation from=$directive to=$meaning marker="without"
```

## Result

### Variant 1

```sop
# empty
```
