---
id: "syntax_to_plan/artifact-scope/ambiguous-marker-on-object-is-not-clause-evidence"
stage: "syntax_to_plan"
family: "artifact-scope"
origin: "eval/stages/artifact-cases.mjs#syntax_to_plan/artifact-scope/ambiguous-marker-on-object-is-not-clause-evidence"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Create an outline about bird migration."
@request syntax.clause form=imperative verb="Create" complement=$object
@object syntax.nominal head="outline" dependent="an"
@link syntax.relation from=$object to=$topic marker="about" attachment=ambiguous
@topic syntax.nominal head="migration" dependent="bird"
```

## Result

### Variant 1

```sop
# empty
```
