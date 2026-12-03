---
id: "session_export/export-requires-published-reply/story-with-named-role-foreign-result"
stage: "session_export"
family: "export-requires-published-reply"
origin: "independent contract fixture: export-requires-published-reply"
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
@now turn.context number=11
@clause syntax.clause form=imperative verb="Write" complement=$noun
@noun syntax.nominal head="story"
@goal plan.artifact_goal source=$clause object=$noun artifact=story
@scene state.problem domain=named_character entity="a fox cub" initial=lost target=safe
@action.1 state.action domain=named_character event=locate priority=0 requires=lost adds=found
@action.2 state.action domain=named_character event=guide priority=0 requires=found adds=safe
@plan plan.state_plan goal=$goal binding=$actor problem=$scene status=ready step=$step.1 step=$step.2
@step.1 plan.state_step plan=$plan action=$action.1 ordinal=1 before=lost after=lost after=found
@step.2 plan.state_step plan=$plan action=$action.2 ordinal=2 previous=$step.1 before=lost before=found after=lost after=found after=safe
@actor plan.actor_binding goal=$goal domain=named_character actor="Noor" role="a guide"
```

## Request

```sop
@result tool.state_result plan=$plan problem=$scene binding=$actor status=state_found step=$step.1 step=$step.2
@reply.template cnl.template scope=story_role status=state_found pattern="{text}"
@reply chat.reply template=$reply.template result=state_found text="Noor was a guide. Noor led the cub to shelter." source=$unknown.result
@unknown.result tool.arithmetic_value root=true status=found value="7"
```

## Result

### Variant 1

```sop
# empty
```
