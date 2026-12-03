---
id: "syntax_to_plan/supplied-edit/modal-with-ambiguous-listener"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/modal-with-ambiguous-listener"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Would you two rewrite this text professionally: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=46 start=48 end=100 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=interrogative auxiliary="Would" verb="rewrite" subject=$listener complement=$source modifier="professionally"
@listener syntax.nominal head="you" dependent="two"
@source syntax.nominal head="text" dependent="this"
```

## Result

### Variant 1

```sop
# empty
```
