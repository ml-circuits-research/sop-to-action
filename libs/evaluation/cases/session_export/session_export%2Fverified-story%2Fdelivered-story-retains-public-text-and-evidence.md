---
id: "session_export/verified-story/delivered-story-retains-public-text-and-evidence"
stage: "session_export"
family: "verified-story"
origin: "eval/stages/story-realization-cases.mjs#session_export/verified-story/delivered-story-retains-public-text-and-evidence"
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
@actor plan.actor_binding goal=$goal domain=named_character actor="Mira" role="a hero"
@scene state.problem domain=named_character entity="the fox cub" initial=cub_trapped target=cub_safe
@action.one state.action domain=named_character event=locate_cub priority=0 requires=cub_trapped adds=opening_clear
@action.two state.action domain=named_character event=guide_cub_out priority=0 requires=opening_clear adds=cub_safe
@plan plan.state_plan goal=$goal binding=$actor problem=$scene status=ready step=$part.one step=$part.two
@part.one plan.state_step plan=$plan action=$action.one ordinal=1 before=cub_trapped after=cub_trapped after=opening_clear
@part.two plan.state_step plan=$plan action=$action.two ordinal=2 previous=$part.one before=cub_trapped before=opening_clear after=cub_trapped after=cub_safe after=opening_clear
@result tool.state_result plan=$plan binding=$actor problem=$scene status=state_found step=$part.one step=$part.two
@fragment.one cnl.fragment group=$result source=$part.one template=$wording.one position=1 field.actor="Mira" field.entity="the fox cub"
@fragment.two cnl.fragment group=$result source=$part.two template=$wording.two position=2 field.actor="Mira" field.entity="the fox cub"
@wording.one cnl.fragment_template event=locate_cub pattern="{actor} found {entity}."
@wording.two cnl.fragment_template event=guide_cub_out pattern="{actor} led {entity} out."
@outer cnl.template scope=story_role status=state_found pattern="{actor} was {role}. {content}"
@compose cnl.compose group=$result template=$outer part=$part.one part=$part.two separator=" " field.actor="Mira" field.role="a hero" input=$result input=$outer input=$part.one input=$part.two input=$fragment.two input=$fragment.one input=$wording.two input=$wording.one
@reply chat.reply source=$result template=$outer result=state_found text="Mira was a hero. Mira found the fox cub. Mira led the fox cub out."
@turn turn.context number=3
```

## Result

### Variant 1

```sop
@artifact session.artifact kind=story text="Mira was a hero. Mira found the fox cub. Mira led the fox cub out." turn=3 reply_id="reply" evidence_id="result"
```
