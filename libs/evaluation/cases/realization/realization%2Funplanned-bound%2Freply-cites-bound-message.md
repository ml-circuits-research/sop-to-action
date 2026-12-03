---
id: "realization/unplanned-bound/reply-cites-bound-message"
stage: "realization"
family: "unplanned-bound"
origin: "eval/stages/unplanned-bound-cases.mjs#realization/unplanned-bound/reply-cites-bound-message"
inputOrder: ["turn","clause","obj","goal","bound","message","answer","template.unplanned_bound"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@template.unplanned_bound cnl.template status=unplanned_bound scope=output_bound pattern="You requested a sentence count of {count}. I could not build a plan for the requested {artifact}."
```

## Request

```sop
@turn turn.input text="Create a four-sentence outline."
@clause syntax.clause form=imperative verb="Create" complement=$obj
@obj syntax.nominal head="outline" dependent="a" dependent="four" dependent="sentence"
@goal plan.artifact_goal source=$clause object=$obj artifact=outline
@bound plan.output_bound goal=$goal source=$obj unit=sentence min=4 max=4
@message cnl.unplanned_bound goal=$goal bound=$bound artifact=outline count=4
@answer cnl.render input=$message input=$template.unplanned_bound
```

## Result

### Variant 1

```sop
@reply chat.reply result=unplanned_bound source=$message template=$template.unplanned_bound text="You requested a sentence count of 4. I could not build a plan for the requested outline."
```
