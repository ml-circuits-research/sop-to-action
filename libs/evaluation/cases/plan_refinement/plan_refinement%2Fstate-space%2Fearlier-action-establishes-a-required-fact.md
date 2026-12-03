---
id: "plan_refinement/state-space/earlier-action-establishes-a-required-fact"
stage: "plan_refinement"
family: "state-space"
origin: "eval/stages/state-space-cases.mjs#plan_refinement/state-space/earlier-action-establishes-a-required-fact"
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
@test state.action domain=fixture_repair event=test priority=1 requires=installed adds=working
@inspect state.action domain=fixture_repair event=inspect priority=0 requires=broken adds=noted
@install state.action domain=fixture_repair event=install priority=1 requires=broken requires=parts adds=installed removes=broken
@other state.action domain=unrelated event=ignore priority=0 requires=broken adds=working
```

## Result

### Variant 1

```sop
@first plan.state_step plan=$plan action=$install ordinal=1 before=broken before=parts after=installed after=parts
@second plan.state_step plan=$plan action=$test ordinal=2 previous=$first before=installed before=parts after=installed after=parts after=working
@plan plan.state_plan goal=$goal binding=$actor problem=$problem status=ready step=$first step=$second
```
