---
id: "plan_refinement/text-transform-refinement/binary-distinguishes-source-and-search-term"
stage: "plan_refinement"
family: "text-transform-refinement"
origin: "eval/stages/computation-cases.mjs#plan_refinement/text-transform-refinement/binary-distinguishes-source-and-search-term"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@say syntax.clause form=imperative verb="Count"
@turn.input turn.input text="Count occurrences of \"aa\" in \"aaaaa\"."
@goal plan.text_goal source=$turn.input syntax=$say mode=count text="aaaaa" argument="aa"
```

## Result

### Variant 1

```sop
@step plan.text_step goal=$goal mode=count text="aaaaa" argument="aa"
```
