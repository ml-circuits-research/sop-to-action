---
id: "result_to_reply/indefinite-kind-identity/equal-glosses-are-ambiguous"
stage: "result_to_reply"
family: "indefinite-kind-identity"
origin: "eval/stages/label-cases.mjs#result_to_reply/indefinite-kind-identity/equal-glosses-are-ambiguous"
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
@method.lookup plan.method operation=lookup limit=8
@exact plan.step goal=$goal method=$method.lookup operation=lookup relation=description limit=8 label="an isthmus"
@candidate plan.step goal=$goal method=$method.lookup operation=lookup relation=kind_definition limit=8 label="isthmus"
@choice plan.label_choice alternative=$alternative exact=$exact fallback=$candidate
@exact.result tool.result step=$exact status=missing label="an isthmus" relation=description
@candidate.result tool.result step=$candidate status=found label="isthmus" relation=kind_definition evidence=$kind.first evidence=$kind.second value="A narrow strip of land connecting two larger land areas."
@kind.first kb.record label="isthmus" relation=kind_definition source=fixture source_id="row:kind.first" value="A narrow strip of land connecting two larger land areas."
@kind.second kb.record label="isthmus" relation=kind_definition source=fixture source_id="row:kind.second" value="A narrow strip of land connecting two larger land areas."
```

## Result

### Variant 1

```sop
@render cnl.render input=$candidate.result input=$template.ambiguity
```
