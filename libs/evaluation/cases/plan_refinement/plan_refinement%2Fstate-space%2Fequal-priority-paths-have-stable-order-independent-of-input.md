---
id: "plan_refinement/state-space/equal-priority-paths-have-stable-order-independent-of-input"
stage: "plan_refinement"
family: "state-space"
origin: "eval/stages/state-space-cases.mjs#plan_refinement/state-space/equal-priority-paths-have-stable-order-independent-of-input"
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
@z_first state.action domain=fixture_repair event=replace priority=10 requires=broken adds=working
@a_second state.action domain=fixture_repair event=replace priority=10 requires=broken adds=working
```

## Result

### Variant 1

```sop
@only plan.state_step plan=$plan action=$a_second ordinal=1 before=broken before=parts after=broken after=parts after=working
@plan plan.state_plan goal=$goal binding=$actor problem=$problem status=ready step=$only
```
