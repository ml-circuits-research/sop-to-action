---
id: "tool_execution/extract-salience/max-3"
stage: "tool_execution"
family: "extract-salience"
origin: "eval/stages/extract-cases.mjs#tool_execution/extract-salience/max-3"
variants: [{"name":"Expected output","mode":"pattern","internal":{"call.select":"tool.select_extract"}}]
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
@goal plan.extract_goal source=$clause passage=$passage mode=max limit=3
@step plan.extract_step goal=$goal passage=$passage method=$method.extract mode=max limit=3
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
@span0 tool.source_sentence passage=$passage start=0 end=18 text="Boxes are stacked."
@span1 tool.source_sentence passage=$passage start=19 end=55 text="River sensors record nitrate levels."
@span2 tool.source_sentence passage=$passage start=56 end=84 text="The florist delivered roses."
@span3 tool.source_sentence passage=$passage start=85 end=111 text="River nitrate levels fell."
@span4 tool.source_sentence passage=$passage start=112 end=124 text="Paint dried."
@score0 tool.extract_score sentence=$span0 score=4
@score1 tool.extract_score sentence=$span1 score=60
@score2 tool.extract_score sentence=$span2 score=0
@score3 tool.extract_score sentence=$span3 score=75
@score4 tool.extract_score sentence=$span4 score=0
@select tool.extract_selection invocation=$call.select passage=$passage status=extract_found mode=max limit=3 score=$score0 score=$score1 score=$score2 score=$score3 score=$score4 span=$span0 span=$span1 span=$span3
@result tool.extract_result selection=$select status=extract_found value="Boxes are stacked. River sensors record nitrate levels. River nitrate levels fell."
```
