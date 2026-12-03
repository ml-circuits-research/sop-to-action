---
id: "plan_refinement/indefinite-kind-probe/alternate-queries-kind-relation"
stage: "plan_refinement"
family: "indefinite-kind-probe"
origin: "eval/stages/label-cases.mjs#plan_refinement/indefinite-kind-probe/alternate-queries-kind-relation"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@question syntax.clause form=interrogative verb="is" subject=$target complement=$wh
@wh syntax.nominal head="What"
@target syntax.nominal dependent="an" head="isthmus"
@goal plan.goal source=$question relation=description label="an isthmus"
@alternative plan.label_alternative goal=$goal nominal=$target article="an" label="isthmus"
```

## Result

### Variant 1

```sop
@exact plan.step goal=$goal method=$method.lookup operation=lookup relation=description limit=8 label="an isthmus"
@candidate plan.step goal=$goal method=$method.lookup operation=lookup relation=kind_definition limit=8 label="isthmus"
@choice plan.label_choice alternative=$alternative exact=$exact fallback=$candidate
```
