---
id: "realization/verified-story/bound-preserves-ordered-contents"
stage: "realization"
family: "verified-story"
origin: "eval/stages/story-realization-cases.mjs#realization/verified-story/bound-preserves-ordered-contents"
inputOrder: ["request","noun","goal","actor","scene","action.one","action.two","plan","part.one","part.two","result","bound","fragment.one","fragment.two","wording.one","wording.two","policy","success","failed","invalid","compose"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@policy cnl.sentence_policy separator="; " terminator="." joiner=" " max_clauses_per_sentence=2
@success cnl.template status=state_found pattern="{content}"
@failed cnl.template status=count_infeasible pattern="The number of sentences cannot be met."
@invalid cnl.template status=state_invalid pattern="The composition is invalid."
```

## Request

```sop
@request syntax.clause form=imperative verb="Write" complement=$noun
@noun syntax.nominal dependent="a" head="story"
@goal plan.artifact_goal source=$request object=$noun artifact=story
@actor plan.actor_binding goal=$goal domain=named_character actor="Mira"
@scene state.problem domain=named_character entity="the fox cub" initial=cub_trapped target=cub_safe
@action.one state.action domain=named_character event=locate_cub priority=0 requires=cub_trapped adds=opening_clear
@action.two state.action domain=named_character event=guide_cub_out priority=0 requires=opening_clear adds=cub_safe
@plan plan.state_plan goal=$goal binding=$actor problem=$scene status=ready step=$part.one step=$part.two
@part.one plan.state_step plan=$plan action=$action.one ordinal=1 before=cub_trapped after=cub_trapped after=opening_clear
@part.two plan.state_step plan=$plan action=$action.two ordinal=2 previous=$part.one before=cub_trapped before=opening_clear after=cub_trapped after=cub_safe after=opening_clear
@result tool.state_result plan=$plan binding=$actor problem=$scene status=state_found step=$part.one step=$part.two
@bound plan.output_bound goal=$goal source=$noun unit=sentence min=2 max=2
@fragment.one cnl.fragment group=$result source=$part.one template=$wording.one position=1 field.actor="Mira" field.entity="the fox cub"
@fragment.two cnl.fragment group=$result source=$part.two template=$wording.two position=2 field.actor="Mira" field.entity="the fox cub"
@wording.one cnl.fragment_template event=locate_cub pattern="{actor} found {entity}."
@wording.two cnl.fragment_template event=guide_cub_out pattern="{actor} led {entity} out."
@compose cnl.bounded_compose group=$result part=$part.one part=$part.two bound=$bound template=$success policy=$policy failure=$failed invalid=$invalid input=$result input=$bound input=$policy input=$success input=$failed input=$invalid input=$part.one input=$part.two input=$fragment.one input=$fragment.two input=$wording.one input=$wording.two
```

## Result

### Variant 1

```sop
@reply chat.reply source=$result template=$success result=state_found text="Mira found the fox cub. Mira led the fox cub out."
```
