---
id: "syntax_to_plan/supplied-edit/compound-directive"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/compound-directive"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Expand the contractions and explain the changes: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=47 start=49 end=101 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="Expand" complement=$contractions
@contractions syntax.nominal head="contractions"
@other syntax.clause form=imperative verb="explain" complement=$changes
@and syntax.coordination conjunction="and" conjunct=$directive conjunct=$other
@changes syntax.nominal head="changes" dependent="the"
```

## Result

### Variant 1

```sop
# empty
```
