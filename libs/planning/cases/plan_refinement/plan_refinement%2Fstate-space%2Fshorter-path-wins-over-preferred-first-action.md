---
id: "plan_refinement/state-space/shorter-path-wins-over-preferred-first-action"
stage: "plan_refinement"
family: "state-space"
origin: "eval/stages/state-space-cases.mjs#plan_refinement/state-space/shorter-path-wins-over-preferred-first-action"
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
@shortcut state.action domain=fixture_repair event=replace priority=99 requires=broken requires=parts adds=working
```

## Result

### Variant 1

```sop
@only plan.state_step plan=$plan action=$shortcut ordinal=1 before=broken before=parts after=broken after=parts after=working
@plan plan.state_plan goal=$goal binding=$actor problem=$problem status=ready step=$only
```
