# chat-preference-turn-scope-02

Source: [chat-preference-turn-scope](../../../../../eval/cases/chat-preference-turn-scope/chat.md), user turn 2.

## Context

### User position 1

```sop
@x0 syntax.relation marker="For" from=$x2 to=$x1
@x1 syntax.nominal dependent="this" head="question"
@x2 syntax.clause form=imperative verb="answer"
@x3 syntax.relation marker="in" from=$x2 to=$x4
@x4 syntax.nominal dependent="one" head="word"
@x5 syntax.clause form=interrogative auxiliary="Can" verb="fly" subject=$x6
@x6 syntax.nominal head="penguins"
```

## Request

### User position 3

```sop
@x0 syntax.nominal dependent="How" dependent="many" head="legs"
@x1 syntax.clause form=interrogative auxiliary="does" verb="have" complement=$x0 subject=$x2
@x2 syntax.nominal dependent="a" head="spider"
```

## Result

Apply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.

```json
{
  "policy": "native-goal-invariants-v1",
  "status": "goal_hypotheses",
  "structure": "single-interrogative",
  "matrixClauses": [
    "x1"
  ],
  "relationshipGroup": null
}
```
