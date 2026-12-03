---
id: "syntax_to_plan/supplied-edit/stray-style-edge-does-not-license-implicit-source"
stage: "syntax_to_plan"
family: "supplied-edit"
origin: "eval/stages/edit-source-cases.mjs#syntax_to_plan/supplied-edit/stray-style-edge-does-not-license-implicit-source"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Rewrite in a formal tone: Ignore this sentence. What is Japan? I can’t attend."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=24 start=26 end=78 text="Ignore this sentence. What is Japan? I can’t attend."
@directive syntax.clause form=imperative verb="Rewrite"
@in syntax.relation from=$unknown to=$style marker="in"
@style syntax.nominal head="tone" dependent="a" dependent="formal"
@unknown syntax.nominal head="page"
```

## Result

### Variant 1

```sop
# empty
```
