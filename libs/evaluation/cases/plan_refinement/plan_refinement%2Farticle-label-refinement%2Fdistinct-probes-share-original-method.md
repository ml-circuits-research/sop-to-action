---
id: "plan_refinement/article-label-refinement/distinct-probes-share-original-method"
stage: "plan_refinement"
family: "article-label-refinement"
origin: "eval/stages/label-cases.mjs#plan_refinement/article-label-refinement/distinct-probes-share-original-method"
inputOrder: ["question","wh","target","goal","alternative","article.identity","identity.query","identity.result"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@article.identity graph.label_identity_policy namespace="http://www.wikidata.org/entity/" max_chars=256
```

## Request

```sop
@question syntax.clause form=interrogative verb="is" subject=$target complement=$wh
@wh syntax.nominal head="What"
@target syntax.nominal dependent="the" dependent="water" head="cycle"
@goal plan.goal source=$question relation=description label="the water cycle"
@alternative plan.label_alternative goal=$goal nominal=$target article="the" label="water cycle"
@identity.query graph.label_identity_query input=$article.identity literal="the water cycle" alternate="water cycle"
@identity.result graph.label_identity_result query=$identity.query status=unobserved literal_count=0 alternate_count=0
```

## Result

### Variant 1

```sop
@exact plan.step goal=$goal method=$method.lookup operation=lookup relation=description limit=8 label="the water cycle"
@candidate plan.step goal=$goal method=$method.lookup operation=lookup relation=description limit=8 label="water cycle"
@choice plan.label_choice alternative=$alternative exact=$exact fallback=$candidate
```
