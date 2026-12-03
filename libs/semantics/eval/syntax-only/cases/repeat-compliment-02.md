# repeat-compliment-02

Source: [repeat-compliment](../../../../../eval/cases/repeat-compliment/chat.md), user turn 2.

## Context

### User position 1

```sop
@x0 syntax.clause form=declarative discourse="Hi" verb="am" subject=$x1 complement=$x2
@x1 syntax.nominal head="I"
@x2 syntax.nominal head="Mara"
```

## Request

### User position 3

```sop
@x0 syntax.nominal head="I"
@x1 syntax.clause form=declarative verb="love" subject=$x0 complement=$x2
@x2 syntax.nominal head="penguins"
```

## Result

Apply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.

```json
{
  "policy": "native-goal-invariants-v1",
  "status": "no_licensed_goal",
  "structure": "no-request-form",
  "matrixClauses": [],
  "relationshipGroup": null
}
```
