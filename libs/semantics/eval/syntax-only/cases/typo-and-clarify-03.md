# typo-and-clarify-03

Source: [typo-and-clarify](../../../../../eval/cases/typo-and-clarify/chat.md), user turn 3.

## Context

### User position 1

```sop
@x0 syntax.nominal head="clishee"
@x1 syntax.clause form=fragment complement=$x0
```

### User position 3

```sop
@x0 syntax.nominal dependent="asdkjh" head="qwerty"
@x1 syntax.clause form=fragment complement=$x0
```

## Request

### User position 5

```sop
@x0 syntax.clause form=interrogative auxiliary="Did" verb="answer" subject=$x1 complement=$x2
@x1 syntax.nominal head="you"
@x2 syntax.nominal head="those"
@x3 syntax.relation marker="with" from=$x2 to=$x4
@x4 syntax.nominal dependent="a" head="fact"
@x5 syntax.clause form=imperative verb="Answer" complement=$x7
@x6 syntax.nominal head="yes"
@x7 syntax.coordination conjunction="or" conjunct=$x6 conjunct=$x8
@x8 syntax.nominal head="no"
```

## Result

Apply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.

```json
{
  "policy": "native-goal-invariants-v1",
  "status": "goal_hypotheses",
  "structure": "multiple-matrices",
  "matrixClauses": [
    "x0",
    "x5"
  ],
  "relationshipGroup": "relationship_unresolved"
}
```
