---
id: "plan_refinement/state-space/multiple-requested-artifacts-have-no-plan"
stage: "plan_refinement"
family: "state-space"
origin: "eval/stages/state-space-cases.mjs#plan_refinement/state-space/multiple-requested-artifacts-have-no-plan"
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
@goal plan.artifact_goal source=$clause object=$story artifact=story count=2
@actor plan.actor_binding goal=$goal domain=fixture_repair actor="Mara"
@problem state.problem domain=fixture_repair initial=broken initial=parts target=working entity="a radio"
@install state.action domain=fixture_repair event=install priority=1 requires=broken requires=parts adds=installed removes=broken
@test state.action domain=fixture_repair event=test priority=1 requires=installed adds=working
```

## Result

### Variant 1

```sop
# empty
```
