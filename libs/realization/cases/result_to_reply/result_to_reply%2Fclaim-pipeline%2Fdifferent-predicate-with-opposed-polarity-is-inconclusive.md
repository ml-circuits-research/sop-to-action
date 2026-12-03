---
id: "result_to_reply/claim-pipeline/different-predicate-with-opposed-polarity-is-inconclusive"
stage: "result_to_reply"
family: "claim-pipeline"
origin: "eval/stages/claim-pipeline-cases.mjs#result_to_reply/claim-pipeline/different-predicate-with-opposed-polarity-is-inconclusive"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="The lantern is a signal. The lantern is not a decoration. Do these statements contradict?"
@request syntax.clause form=interrogative verb="contradict"
@a syntax.clause form=declarative verb="is" subject=$a.subj complement=$a.pred
@a.subj syntax.nominal head="lantern" dependent="The"
@a.pred syntax.nominal head="signal" dependent="a"
@b syntax.clause form=declarative verb="is" subject=$b.subj complement=$b.pred negation="not"
@b.subj syntax.nominal head="lantern" dependent="The"
@b.pred syntax.nominal head="decoration" dependent="a"
@first plan.claim_assertion turn=$turn source=$a subject=$a.subj predicate=$a.pred ordinal=1 body="The lantern is a signal" subject_key="the lantern" predicate_key="signal" polarity=positive
@second plan.claim_assertion turn=$turn source=$b subject=$b.subj predicate=$b.pred ordinal=2 body="The lantern is not a decoration" subject_key="the lantern" predicate_key="decoration" polarity=negative
@claim.pair plan.claim_pair turn=$turn request=$request first=$first second=$second reading=shared_scope
@claims.same_scope plan.claim_method reading=shared_scope subject_field=subject_key predicate_field=predicate_key polarity_field=polarity
@claim.step plan.claim_step pair=$claim.pair method=$claims.same_scope first=$first second=$second
@comparison.0.call tool.field_compare left=$first right=$second field=subject_key input=$first input=$second
@comparison.0 tool.field_comparison activation=$comparison.0.call left=$first right=$second field=subject_key status=equal
@comparison.1.call tool.field_compare left=$first right=$second field=predicate_key input=$first input=$second
@comparison.1 tool.field_comparison activation=$comparison.1.call left=$first right=$second field=predicate_key status=different
@comparison.2.call tool.field_compare left=$first right=$second field=polarity input=$first input=$second
@comparison.2 tool.field_comparison activation=$comparison.2.call left=$first right=$second field=polarity status=different
```

## Result

### Variant 1

```sop
@assessment cnl.claim_assessment step=$claim.step pair=$claim.pair first=$first second=$second subject_test=$comparison.0 predicate_test=$comparison.1 polarity_test=$comparison.2 first_body="The lantern is a signal" second_body="The lantern is not a decoration" status=claim_inconclusive
@render cnl.render input=$assessment input=$claims.unknown
```
