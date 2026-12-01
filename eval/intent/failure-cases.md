# NLU failure cases — inputs where text → SOP Lang formalization goes wrong

Living corpus: every case where the NLU (spaCy or hmm-rules) formalizes a real user
turn poorly. These are the training/redeem cases for soplang-nlu. Add every new case
you catch in transcripts, evals, or demos — one row, with the actual wires.

How to read a row:
- **input** — the raw user turn
- **got** — what the NLU actually emitted (turn.question kind/attr, turn.intent kind, targets, entities)
- **expected** — the formalization a competent NLU should produce
- **class** — failure taxonomy (see below)
- **seen** — where it was observed (transcript / eval case / demo date)

Failure classes:
- `intent-kind` wrong turn.intent kind (e.g. epistemic check read as ask_prop)
- `question-kind` wrong turn.question kind/attr
- `target` missing/wrong intent target (arg.target / arg.target_scope)
- `entity` wrong/missing entity, mispronounced token collapsing to a neighbor gloss
- `instruction` imperative/command turns not recognized as instructions
- `spell-drift` spellcheck rewrites a token into an unrelated word
- `arithmetic` numbers/operands lost or mis-bound

## Observed (real cases, session 2026-12-01)

| input | got | expected | class | seen |
| --- | --- | --- | --- | --- |
| `really?` (after a factual answer) | ask_prop → clarify reply | turn.intent kind=epistemic_check (confidence question about the previous claim) | intent-kind | user transcript; guided probe |
| `even hello?` | ask_prop → clarify | meta/greet question about the greeting itself | intent-kind | user transcript |
| `quit` | open_remark → canned "typo or test message" | command intent (exit/meta) or minimal meta reply | intent-kind | user transcript; probes |
| `now say pi after each word` | open_remark + spell "pi"→"pit"; reply unrelated (magic mirror) | instruction intent (arg.instruction=say_after_word) + preserve payload "pi" | instruction; spell-drift | user transcript |
| `clishee` | spell → "clashes"; open_remark about clash | recognize "cliché" (culture question or honest unknown) | spell-drift | user transcript |
| `...isnt;t it ?` | spell → "isn't;tit ?" (mangled) | normalize to "isn't it?" (tag question; epistemic_check) | spell-drift | user transcript |
| `How much is two plus 5 ?` | ask_prop · focus "two" (operand partially bound) | math intent with operands 2 and 5 (arg.left/arg.right/arg.op) | arithmetic | user transcript |
| `Hello, I just saw a penguin at the zoo` | turn.question kind=open_remark BUT turn.intent kind=greet target=penguin (divergent kinds; strategies must consult both) | question kind=greet OR single authoritative kind; targets are correct ✓ | question-kind | greet-latch probe |
| `Can penguins fly? Answer with a single word: yes or no.` on hmm-rules | ask_prop · focus penguin,fly (no verify_ability) — reply started with "Fly" | verify_ability(can)·penguin (what spaCy produces) — rule NLU must learn ability questions | intent-kind | NLU benchmark, decision-table |
| claim statements (e.g. "Oceans cover most of Earth") | formalized as questions → answered by retrieval instead of claim-check | claim intent (turn.intent kind=verify_claim / assert) so the claim-check path runs | intent-kind | eval case claim-check (1/7 across strategies) |
| mispronounced entity tokens ("Franc") | collapsed to a gloss of a neighboring noun | fuzzy-bind to the closest known entity with a low-confidence flag | entity | evalcases worker gap report |
| self-inspection turns ("did you repeat yourself?") | unmapped → generic reply | meta intent (arg.aspect=self_reply) with access to the session's delivered log | intent-kind | eval cases repeat-compliment, social-not-facts |

## Notes for soplang-nlu
- These cases should become golden tests in the NLU repo (its own eval), run per commit.
- The intent golden suite here (eval/intent/cases) covers 50/50 happy/edge; this file
  collects the UNHAPPY cases found live, to fold into that suite after the expected
  formalization is agreed.
- Class `question-kind` divergences are currently patched downstream (guided consults both
  turn.question and turn.intent kinds — see isGreetTurn); the real fix is one authoritative
  kind from the NLU.
