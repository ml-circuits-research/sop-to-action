---
id: "syntax_to_plan/sequence-shape/origin-marker-unbound"
stage: "syntax_to_plan"
family: "sequence-shape"
origin: "eval/stages/transfer-cases.mjs#syntax_to_plan/sequence-shape/origin-marker-unbound"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.clause form=interrogative verb="is" subject=$sequence complement=$question complement=$ordinal
@question syntax.nominal head="What"
@sequence syntax.nominal head="sequence"
@ordinal syntax.nominal dependent="the" dependent="6th" head="value"
@start syntax.clause form=declarative verb="starts" subject=$sequence
@at syntax.relation marker="before" from=$start to=$index
@index syntax.nominal head="index"
@initial syntax.relation from=$index to=$signed
@signed syntax.nominal head="-3"
@turn.input turn.input text="The sequence [9, 4, 1, 0] starts before index -3. What is the 6th value?"
```

## Result

### Variant 1

```sop
# empty
```
