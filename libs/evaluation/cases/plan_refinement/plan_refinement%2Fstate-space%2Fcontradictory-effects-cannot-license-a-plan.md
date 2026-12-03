---
id: "plan_refinement/state-space/contradictory-effects-cannot-license-a-plan"
stage: "plan_refinement"
family: "state-space"
origin: "eval/stages/state-space-cases.mjs#plan_refinement/state-space/contradictory-effects-cannot-license-a-plan"
variants: [{"name":"Expected output","mode":"pattern","absent":{"plan":["step"]}}]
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
@install state.action domain=fixture_repair event=install priority=1 requires=broken requires=parts adds=installed removes=broken adds=broken
@test state.action domain=fixture_repair event=test priority=1 requires=installed adds=working
```

## Result

### Variant 1

```sop
@plan plan.state_plan goal=$goal binding=$actor problem=$problem status=state_invalid
```
