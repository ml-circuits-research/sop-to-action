---
id: "syntax_to_plan/lexical-path/unavailable-source-stays-explicit"
stage: "syntax_to_plan"
family: "lexical-path"
origin: "eval/stages/graph-path-cases.mjs#syntax_to_plan/lexical-path/unavailable-source-stays-explicit"
storage: "unavailable"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Write a story about an archivist."
@clause syntax.clause form=imperative verb="Write" complement=$story
@story syntax.nominal dependent="a" head="story"
@about syntax.relation marker="about" from=$story to=$topic
@topic syntax.nominal dependent="an" head="archivist"
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$clause object=$story artifact=story topic_source=$topic topic="an archivist"
@proof ground.path_result status=path_unavailable
```
