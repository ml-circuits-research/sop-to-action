---
id: "plan_to_tool/state-space/lower-ordered-plan-with-scoped-action-definitions"
stage: "plan_to_tool"
family: "state-space"
origin: "eval/stages/state-space-cases.mjs#plan_to_tool/state-space/lower-ordered-plan-with-scoped-action-definitions"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Write" complement=$story
@story syntax.nominal head="story"
@goal plan.artifact_goal source=$clause object=$story artifact=story
@actor plan.actor_binding goal=$goal domain=fixture_repair actor="Mara"
@problem state.problem domain=fixture_repair initial=broken initial=parts target=working entity="a radio"
@install state.action domain=fixture_repair event=install priority=1 requires=broken requires=parts adds=installed removes=broken
@test state.action domain=fixture_repair event=test priority=1 requires=installed adds=working
@inspect state.action domain=fixture_repair event=inspect priority=0 requires=broken adds=noted
@other state.action domain=unrelated event=ignore priority=0 requires=broken adds=working
@first plan.state_step plan=$plan action=$install ordinal=1 before=broken before=parts after=installed after=parts
@second plan.state_step plan=$plan action=$test ordinal=2 previous=$first before=installed before=parts after=installed after=parts after=working
@plan plan.state_plan goal=$goal binding=$actor problem=$problem status=ready step=$first step=$second
```

## Result

### Variant 1

```sop
@call tool.state_execute input=$plan input=$problem input=$actor input=$first input=$second input=$inspect input=$install input=$test
```
