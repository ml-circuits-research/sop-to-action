---
id: "plan_refinement/state-space/reachable-goal-uses-the-last-available-state-slot"
stage: "plan_refinement"
family: "state-space"
origin: "eval/stages/state-space-cases.mjs#plan_refinement/state-space/reachable-goal-uses-the-last-available-state-slot"
withoutDefaults: ["state.policy.default"]
inputOrder: ["clause","story","goal","actor","problem","inspect","shortcut","policy"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@policy state.search_policy max_actions=8 max_states=2 max_steps=8
```

## Request

```sop
@clause syntax.clause form=imperative verb="Write" complement=$story
@story syntax.nominal head="story"
@goal plan.artifact_goal source=$clause object=$story artifact=story
@actor plan.actor_binding goal=$goal domain=fixture_repair actor="Mara"
@problem state.problem domain=fixture_repair initial=broken initial=parts target=working entity="a radio"
@inspect state.action domain=fixture_repair event=inspect priority=1 requires=broken adds=noted
@shortcut state.action domain=fixture_repair event=replace priority=0 requires=broken adds=working
```

## Result

### Variant 1

```sop
@only plan.state_step plan=$plan action=$shortcut ordinal=1 before=broken before=parts after=broken after=parts after=working
@plan plan.state_plan goal=$goal binding=$actor problem=$problem status=ready step=$only
```
