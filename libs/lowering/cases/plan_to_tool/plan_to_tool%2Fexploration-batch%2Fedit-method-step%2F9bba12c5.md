---
id: "plan_to_tool/exploration-batch/edit-method-step/9bba12c5"
stage: "plan_to_tool"
family: "edit-method-step"
origin: "eval/stages/concision-cases.mjs#plan_to_tool/concision/retains-installed-position-rule; intervention removes plan.edit_step with its dependent input closure"
inputOrder: ["turn","passage","directive","target","goal","edit.prose","edit.concision","edit.concision.purpose"]
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
@edit.prose tool.edit_policy boundary=word quotes=opaque case=initial equivalent="’'" max_chars=16000 max_candidates=128 protect=url protect=email word_joiner="'" word_joiner="’" quote_open="\"" quote_open="“" quote_open="'" quote_open="‘" quote_open="`" quote_close="\"" quote_close="”" quote_close="'" quote_close="’" quote_close="`"
```

## Request

```sop
@turn turn.input text="Polish this more concise: In order to reach the ferry, leave at dawn. Arrange the manifests in order to meet the filing requirement."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=24 start=26 end=132 text="In order to reach the ferry, leave at dawn. Arrange the manifests in order to meet the filing requirement."
@directive syntax.clause form=imperative verb="Polish" complement=$target modifier="concise"
@target syntax.nominal head="more" dependent="this"
@goal plan.edit_goal source=$directive passage=$passage requirement=concision
@edit.concision plan.edit_method requirement=concision family=concision policy=$edit.prose claim=partial_edit
@edit.concision.purpose tool.edit_rule family=concision from="in order to" to="to" position=sentence_start
```

## Checks

### Forbidden

```sop
@unlicensed tool.edit_scan
```
