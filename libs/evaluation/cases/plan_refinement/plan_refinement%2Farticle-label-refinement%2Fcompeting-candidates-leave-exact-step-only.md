---
id: "plan_refinement/article-label-refinement/competing-candidates-leave-exact-step-only"
stage: "plan_refinement"
family: "article-label-refinement"
origin: "eval/stages/label-cases.mjs#plan_refinement/article-label-refinement/competing-candidates-leave-exact-step-only"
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
@target syntax.nominal dependent="the" dependent="water" head="cycle"
@goal plan.goal source=$question relation=description label="the water cycle"
@alternative plan.label_alternative goal=$goal nominal=$target article="the" label="water cycle"
@other plan.label_alternative goal=$goal nominal=$target article="the" label="cycle"
```

## Result

### Variant 1

```sop
@exact plan.step goal=$goal method=$method.lookup operation=lookup relation=description limit=8 label="the water cycle"
```
