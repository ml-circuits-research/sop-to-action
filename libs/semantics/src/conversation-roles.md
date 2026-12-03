# Native conversation roles

The syntax-only interpreter returns `conversationRoles` and
`conversationPossessives` when a typed `dialogue.current` declares a user or
assistant speaker. Interpretation uses native `syntax.nominal` values and
their grammatical owners. It also runs on statements and fragments that
produce no request root. Each role cites its current turn, lexical owner,
clause and port, [pronoun entry and voice policy](../../../knowledge/stages/conversation-roles/catalog.sop).

| Native form | Reading | Typed participant evidence |
| --- | --- | --- |
| First-person singular, including `I`, `me`, `my`, and `mine` | Speaker role | The current user or assistant role |
| First-person plural, including `we`, `us`, `our`, and `ours` | Open speaker group | Only the included speaker is recorded. Membership of the other channel is unresolved. |
| Second person, including `you`, `your`, and `yours` | Possible addressee | The other channel role is a candidate. Number and actual addressee remain unresolved. |

A role cites the lexical head or dependent field on the original nominal.
A possessive determiner creates a separate `sem.conversation_possessive`
link to the possessed nominal. This records grammatical possession.
Standalone possessives retain the perspective without a possessed object.
The participant fields describe dialogue roles. Remembered names and entities
are separate evidence.

The [rules](../../../knowledge/stages/conversation-roles/rules.sop) require
unique native ownership in an independent clause or a native relation path
from that clause. Third-person forms, competing owners or possessive
modifiers, and unavailable speaker evidence leave the reference unbound.
A native embedded or coordinated clause does not inherit the current voice
in this projection. The native syntax scheme has no quotation field, so
quotation that the formalizer leaves unmarked remains indistinguishable from
the same native shape in an ordinary clause. Generic `you` remains possible.

A goal slice reaches the role facts for its current nominal evidence, and can
reach the separately attached possession link. Readdressed prior nominals do
not inherit current-turn role facts.

Run the native-only frozen gate and the focused controls from the repository root.

```sh
node libs/semantics/eval/syntax-only/conversation-roles.mjs
node --test libs/semantics/test/conversation-roles.test.mjs
```

The frozen replay contains 1,035 matching native lexical fields on 1,358 turns.
It projects 567 roles across 405 turns. These include 336 anchored first-person
singular roles, 47 open speaker groups, and 184 possible addressees. There are
382 subject, 144 complement, and 41 relation-object readings, with 74 separate
possessive determiner links. By owning clause form, 250 readings are
declarative, 210 interrogative, 96 imperative, 10 fragments, and one nonfinite. The replay has no standalone possessive-pronoun
occurrence. The controls cover standalone possessives, both speakers,
generic second person, fragments, and ownership gaps. The assistant
counterfactual changes only the typed speaker. Counts measure rule support and
perspective consistency over native syntax. They provide no human grade of a
particular referent. [Aggregate receipt](../eval/syntax-only/conversation-roles-receipt.json)
