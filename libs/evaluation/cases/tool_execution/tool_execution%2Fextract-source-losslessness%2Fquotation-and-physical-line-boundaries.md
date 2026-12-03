---
id: "tool_execution/extract-source-losslessness/quotation-and-physical-line-boundaries"
stage: "tool_execution"
family: "extract-source-losslessness"
origin: "eval/stages/extract-cases.mjs#tool_execution/extract-source-losslessness/quotation-and-physical-line-boundaries"
variants: [{"name":"Expected output","mode":"pattern","internal":{"call.select":"tool.select_extract"}}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Summarize"
@turn.input turn.input text="Summarize the passage.\n\nShe said, “We found the seed.”  The lab tested it.\n\n- Root inspection"
@passage turn.passage turn=$turn.input boundary="paragraph" directive_end=22 start=24 end=93 text="She said, “We found the seed.”  The lab tested it.\n\n- Root inspection"
@goal plan.extract_goal source=$clause passage=$passage mode=exact limit=3
@step plan.extract_step goal=$goal passage=$passage method=$method.extract mode=exact limit=3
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
@quote tool.source_sentence passage=$passage start=0 end=30 text="She said, “We found the seed.”"
@checked tool.source_sentence passage=$passage start=32 end=50 text="The lab tested it."
@item tool.source_sentence passage=$passage start=52 end=69 text="- Root inspection"
@qscore tool.extract_score sentence=$quote score=4
@cscore tool.extract_score sentence=$checked score=0
@iscore tool.extract_score sentence=$item score=0
@select tool.extract_selection invocation=$call.select passage=$passage status=extract_found mode=exact limit=3 score=$qscore score=$cscore score=$iscore span=$quote span=$checked span=$item
@result tool.extract_result selection=$select status=extract_found value="She said, “We found the seed.” The lab tested it. - Root inspection"
```
