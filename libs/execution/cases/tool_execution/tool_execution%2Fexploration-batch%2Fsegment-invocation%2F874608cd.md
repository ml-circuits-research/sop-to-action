---
id: "tool_execution/exploration-batch/segment-invocation/874608cd"
stage: "tool_execution"
family: "segment-invocation"
origin: "eval/stages/extract-cases.mjs#tool_execution/extract-salience/exact-2; intervention removes tool.segment_extract with its dependent input closure"
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Summarize"
@turn.input turn.input text="Summarize the passage.\n\nBoxes are stacked. River sensors record nitrate levels. The florist delivered roses. River nitrate levels fell. Paint dried."
@passage turn.passage turn=$turn.input boundary="paragraph" directive_end=22 start=24 end=148 text="Boxes are stacked. River sensors record nitrate levels. The florist delivered roses. River nitrate levels fell. Paint dried."
@goal plan.extract_goal source=$clause passage=$passage mode=exact limit=2
@step plan.extract_step goal=$goal passage=$passage method=$method.extract mode=exact limit=2
@method.extract plan.extract_method default_limit=2 max_limit=8 max_chars=16000 max_sentences=160 recurrence_weight=100 lead_bonus=4 separator=" " stop_word="a" stop_word="an" stop_word="and" stop_word="are" stop_word="as" stop_word="at" stop_word="be" stop_word="but" stop_word="by" stop_word="for" stop_word="from" stop_word="had" stop_word="has" stop_word="have" stop_word="he" stop_word="in" stop_word="is" stop_word="it" stop_word="its" stop_word="of" stop_word="on" stop_word="or" stop_word="she" stop_word="that" stop_word="the" stop_word="their" stop_word="they" stop_word="this" stop_word="to" stop_word="was" stop_word="were" stop_word="which" stop_word="with"
```

## Checks

### Forbidden

```sop
@unlicensed tool.extract_result
```
