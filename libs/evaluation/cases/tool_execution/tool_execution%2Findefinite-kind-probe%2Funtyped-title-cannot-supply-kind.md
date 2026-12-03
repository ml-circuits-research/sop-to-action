---
id: "tool_execution/indefinite-kind-probe/untyped-title-cannot-supply-kind"
stage: "tool_execution"
family: "indefinite-kind-probe"
origin: "eval/stages/label-cases.mjs#tool_execution/indefinite-kind-probe/untyped-title-cannot-supply-kind"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@wiki.instance kb.record label="Isthmus" relation=description source=fixture source_id="row:wiki.instance" value="An encyclopedia title."
@kind.first kb.record label="isthmus" relation=kind_definition source=fixture source_id="row:kind.first" value="A narrow strip of land connecting two larger land areas."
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
@call.exact tool.lookup input=$exact
@call.candidate tool.lookup input=$candidate
```

## Result

### Variant 1

```sop
@exact.result tool.result step=$exact status=missing label="an isthmus" relation=description
@candidate.result tool.result step=$candidate status=found label="isthmus" relation=kind_definition evidence=$kind.first value="A narrow strip of land connecting two larger land areas."
@kind.first kb.record label="isthmus" relation=kind_definition source=fixture source_id="row:kind.first" value="A narrow strip of land connecting two larger land areas."
```
