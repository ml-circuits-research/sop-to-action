---
id: "plan_to_tool/claim-pipeline/lower-exactly-three-ordered-scalar-comparisons"
stage: "plan_to_tool"
family: "claim-pipeline"
origin: "eval/stages/claim-pipeline-cases.mjs#plan_to_tool/claim-pipeline/lower-exactly-three-ordered-scalar-comparisons"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="The lantern is a signal. The lantern is not a signal. Do these statements contradict?"
@request syntax.clause form=interrogative verb="contradict"
@a syntax.clause form=declarative verb="is" subject=$a.subj complement=$a.pred
@a.subj syntax.nominal head="lantern" dependent="The"
@a.pred syntax.nominal head="signal" dependent="a"
@b syntax.clause form=declarative verb="is" subject=$b.subj complement=$b.pred negation="not"
@b.subj syntax.nominal head="lantern" dependent="The"
@b.pred syntax.nominal head="signal" dependent="a"
@first plan.claim_assertion turn=$turn source=$a subject=$a.subj predicate=$a.pred ordinal=1 body="The lantern is a signal" subject_key="the lantern" predicate_key="signal" polarity=positive
@second plan.claim_assertion turn=$turn source=$b subject=$b.subj predicate=$b.pred ordinal=2 body="The lantern is not a signal" subject_key="the lantern" predicate_key="signal" polarity=negative
@claim.pair plan.claim_pair turn=$turn request=$request first=$first second=$second reading=shared_scope
@claims.same_scope plan.claim_method reading=shared_scope subject_field=subject_key predicate_field=predicate_key polarity_field=polarity
@claim.step plan.claim_step pair=$claim.pair method=$claims.same_scope first=$first second=$second
```

## Result

### Variant 1

```sop
@compare.subject_key tool.field_compare left=$first right=$second field=subject_key input=$first input=$second
@compare.predicate_key tool.field_compare left=$first right=$second field=predicate_key input=$first input=$second
@compare.polarity tool.field_compare left=$first right=$second field=polarity input=$first input=$second
```
