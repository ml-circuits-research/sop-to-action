# chat-preference-replacement-04

Source: [chat-preference-replacement](../../../../../eval/cases/chat-preference-replacement/chat.md), user turn 4.

## Context

### User position 1

```sop
@x0 syntax.relation marker="From" from=$x2 to=$x1
@x1 syntax.nominal head="now"
@x2 syntax.clause form=imperative modifier="on" verb="answer"
@x3 syntax.relation marker="with" from=$x2 to=$x4
@x4 syntax.nominal dependent="just" dependent="the" head="number"
```

### User position 3

```sop
@x0 syntax.nominal dependent="How" dependent="many" head="legs"
@x1 syntax.clause form=interrogative auxiliary="does" verb="have" complement=$x0 subject=$x2
@x2 syntax.nominal dependent="a" head="spider"
```

### User position 5

```sop
@x0 syntax.relation marker="From" from=$x2 to=$x1
@x1 syntax.nominal head="now"
@x2 syntax.clause form=imperative modifier="on" verb="answer"
@x3 syntax.relation marker="in" from=$x2 to=$x4
@x4 syntax.nominal dependent="one" head="word"
```

## Request

### User position 7

```sop
@x0 syntax.clause form=interrogative auxiliary="Can" verb="fly" subject=$x1
@x1 syntax.nominal head="penguins"
```

## Result

Apply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.

```json
{
  "policy": "native-goal-invariants-v1",
  "status": "goal_hypotheses",
  "structure": "single-interrogative",
  "matrixClauses": [
    "x0"
  ],
  "relationshipGroup": null
}
```
