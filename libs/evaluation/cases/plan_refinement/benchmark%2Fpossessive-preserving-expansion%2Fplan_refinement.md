---
id: "benchmark/possessive-preserving-expansion/plan_refinement"
stage: "plan_refinement"
family: "benchmark-continuity"
origin: "eval/fixtures/register-edit/cases.json#expand-possessive; source case index 3, user turn 1"
scenario: "benchmark/possessive-preserving-expansion"
step: 1
variants: [{"name":"Authored handoff","mode":"exact"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Expand the contractions in the following text:\nI didn't borrow Amira's notebook, but I've seen it."
@clause syntax.clause form=imperative verb="Expand"
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=45 start=47 end=98 text="I didn't borrow Amira's notebook, but I've seen it."
@goal plan.edit_goal source=$clause passage=$passage requirement=expand_contractions
```

## Result

### Variant 1

```sop
@step plan.edit_step goal=$goal passage=$passage method=$edit.expansion policy=$edit.prose claim=literal_edit rule=$edit.rule.arent rule=$edit.rule.cant rule=$edit.rule.couldnt rule=$edit.rule.didnt rule=$edit.rule.doesnt rule=$edit.rule.dont rule=$edit.rule.hadnt rule=$edit.rule.hasnt rule=$edit.rule.havent rule=$edit.rule.he_had rule=$edit.rule.he_has rule=$edit.rule.he_is rule=$edit.rule.he_will rule=$edit.rule.he_would rule=$edit.rule.i_am rule=$edit.rule.i_had rule=$edit.rule.i_have rule=$edit.rule.i_will rule=$edit.rule.i_would rule=$edit.rule.isnt rule=$edit.rule.it_has rule=$edit.rule.it_is rule=$edit.rule.it_will rule=$edit.rule.lets rule=$edit.rule.mustnt rule=$edit.rule.neednt rule=$edit.rule.shant rule=$edit.rule.she_had rule=$edit.rule.she_has rule=$edit.rule.she_is rule=$edit.rule.she_will rule=$edit.rule.she_would rule=$edit.rule.shouldnt rule=$edit.rule.they_are rule=$edit.rule.they_had rule=$edit.rule.they_have rule=$edit.rule.they_will rule=$edit.rule.they_would rule=$edit.rule.wasnt rule=$edit.rule.we_are rule=$edit.rule.we_had rule=$edit.rule.we_have rule=$edit.rule.we_will rule=$edit.rule.we_would rule=$edit.rule.werent rule=$edit.rule.wont rule=$edit.rule.wouldnt rule=$edit.rule.you_are rule=$edit.rule.you_had rule=$edit.rule.you_have rule=$edit.rule.you_will rule=$edit.rule.you_would
```
