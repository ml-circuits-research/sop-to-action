---
id: "tool_execution/extract-source-losslessness/strict-reduction-rejects-unchanged-source"
stage: "tool_execution"
family: "extract-source-losslessness"
origin: "eval/stages/extract-cases.mjs#tool_execution/extract-source-losslessness/strict-reduction-rejects-unchanged-source"
variants: [{"name":"Expected output","mode":"pattern","absent":{"result":["value"]},"internal":{"call.select":"tool.select_extract"}}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Summarize"
@turn.input turn.input text="Summarize the passage.\n\nThe nest stayed dry."
@passage turn.passage turn=$turn.input boundary="paragraph" directive_end=22 start=24 end=44 text="The nest stayed dry."
@goal plan.extract_goal source=$clause passage=$passage mode=max limit=1
@step plan.extract_step strict_reduction=true goal=$goal passage=$passage method=$method.extract mode=max limit=1
@method.extract plan.extract_method default_limit=2 max_limit=8 max_chars=16000 max_sentences=160
  recurrence_weight=100 lead_bonus=4 separator=" "
  stop_word="a" stop_word="an" stop_word="and" stop_word="are" stop_word="as" stop_word="at"
  stop_word="be" stop_word="but" stop_word="by" stop_word="for" stop_word="from" stop_word="had" stop_word="has"
  stop_word="have" stop_word="he" stop_word="in" stop_word="is" stop_word="it" stop_word="its" stop_word="of"
  stop_word="on" stop_word="or" stop_word="she" stop_word="that" stop_word="the" stop_word="their" stop_word="they"
  stop_word="this" stop_word="to" stop_word="was" stop_word="were" stop_word="which" stop_word="with"

@call tool.segment_extract input=$step input=$passage input=$method.extract
```

## Result

### Variant 1

```sop
@one tool.source_sentence passage=$passage start=0 end=20 text="The nest stayed dry."
@first tool.extract_score sentence=$one score=4
@select tool.extract_selection invocation=$call.select passage=$passage status=extract_not_shorter mode=max limit=1 score=$first strict_reduction=true
@result tool.extract_result selection=$select status=extract_not_shorter
```
