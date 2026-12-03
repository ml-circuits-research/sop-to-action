---
id: "tool_execution/extract-source-losslessness/duplicate-does-not-fill-exact-budget"
stage: "tool_execution"
family: "extract-source-losslessness"
origin: "eval/stages/extract-cases.mjs#tool_execution/extract-source-losslessness/duplicate-does-not-fill-exact-budget"
variants: [{"name":"Expected output","mode":"pattern","absent":{"two":["score"],"select":["span"],"result":["value"]},"internal":{"call.select":"tool.select_extract"}}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Summarize"
@turn.input turn.input text="Summarize the passage.\n\nDr. Vela measured 2.5 mm.\nDr. Vela measured 2.5 mm."
@passage turn.passage turn=$turn.input boundary="paragraph" directive_end=22 start=24 end=75 text="Dr. Vela measured 2.5 mm.\nDr. Vela measured 2.5 mm."
@goal plan.extract_goal source=$clause passage=$passage mode=exact limit=2
@step plan.extract_step goal=$goal passage=$passage method=$method.extract mode=exact limit=2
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
@first tool.source_sentence passage=$passage start=0 end=25 text="Dr. Vela measured 2.5 mm."
@second tool.source_sentence passage=$passage start=26 end=51 text="Dr. Vela measured 2.5 mm."
@one tool.extract_score sentence=$first score=4
@two tool.extract_score sentence=$second duplicate_of=$first
@select tool.extract_selection invocation=$call.select passage=$passage status=extract_short mode=exact limit=2 score=$one score=$two
@result tool.extract_result selection=$select status=extract_short
```
