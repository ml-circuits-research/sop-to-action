---
id: "plan_refinement/state-space/depth-bound-does-not-claim-unreachability"
stage: "plan_refinement"
family: "state-space"
origin: "eval/stages/state-space-cases.mjs#plan_refinement/state-space/depth-bound-does-not-claim-unreachability"
withoutDefaults: ["state.policy.default"]
inputOrder: ["clause","story","goal","actor","problem","install","test","policy"]
variants: [{"name":"Expected output","mode":"pattern","absent":{"plan":["step"]}}]
---

## Context

```sop
@policy state.search_policy max_actions=8 max_states=12 max_steps=1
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
```

## Result

### Variant 1

```sop
@plan plan.state_plan goal=$goal binding=$actor problem=$problem status=state_limit
```
