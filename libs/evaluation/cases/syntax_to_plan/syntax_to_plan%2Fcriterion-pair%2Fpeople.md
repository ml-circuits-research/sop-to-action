---
id: "syntax_to_plan/criterion-pair/people"
stage: "syntax_to_plan"
family: "criterion-pair"
origin: "eval/stages/cases.mjs#syntax_to_plan/criterion-pair/people"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Compare" complement=$left
@left syntax.nominal head="Vale" dependent="Mira"
@right syntax.nominal head="Reed" dependent="Julian"
@marker syntax.relation from=$clause to=$right attachment=ambiguous marker="with"
@qualifier syntax.relation from=$clause to=$criterion marker="by"
@criterion syntax.nominal head="birthplace"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$clause label="Mira Vale" relation=birthplace right_label="Julian Reed" criterion=birthplace
```
