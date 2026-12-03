---
id: "result_to_reply/verified-story/unreachable-uses-scoped-refusal"
stage: "result_to_reply"
family: "verified-story"
origin: "eval/stages/story-realization-cases.mjs#result_to_reply/verified-story/unreachable-uses-scoped-refusal"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@request syntax.clause form=imperative verb="Write" complement=$noun
@noun syntax.nominal dependent="a" head="story"
@goal plan.artifact_goal source=$request object=$noun artifact=story
@actor plan.actor_binding goal=$goal domain=named_character actor="Mira"
@scene state.problem domain=named_character entity="the fox cub" initial=cub_trapped target=cub_safe
@action.one state.action domain=named_character event=locate_cub priority=0 requires=cub_trapped adds=opening_clear
@action.two state.action domain=named_character event=guide_cub_out priority=0 requires=opening_clear adds=cub_safe
@plan plan.state_plan goal=$goal binding=$actor problem=$scene status=state_unreachable
@result tool.state_result plan=$plan binding=$actor problem=$scene status=state_unreachable
```

## Result

### Variant 1

```sop
@render cnl.render input=$result input=$story.unreachable
```
