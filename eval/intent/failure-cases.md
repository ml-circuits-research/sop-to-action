# Formalization and conversational failure cases

This log collects observed failures across spelling, syntax, intent, and reply handling.
Record the input and the actual wires when adding a case. `soplang-nlu` supplies
`syntax.*` wires. In this integration, `sop-to-action` binds `turn.entity`, derives
`turn.question` during clause assimilation, and emits `turn.intent` in `interpret.intent`.

How to read a row:
- **input** — the raw user turn
- **got** — the observed stage and output (syntax roles, question, intent, entity, or reply)
- **expected** — the formalization a competent NLU should produce
- **class** — failure taxonomy (see below)
- **seen** — where it was observed (transcript / eval case / demo date)

Failure classes:
- `intent-kind` wrong or missing `turn.intent` kind (e.g. missing `epistemic_check`)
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
| `Can penguins fly? Answer with a single word: yes or no.` on hmm-rules | `turn.question` `ask_prop` · focus penguin,fly — reply started with "Fly" | `turn.question` `verify_ability` with entity penguin and action fly | question-kind | historical NLU benchmark, decision-table |
| claim statements (e.g. "Oceans cover most of Earth") | formalized as questions → answered by retrieval instead of claim-check | claim intent (turn.intent kind=verify_claim / assert) so the claim-check path runs | intent-kind | eval case claim-check (1/7 across strategies) |
| mispronounced entity tokens ("Franc") | collapsed to a gloss of a neighboring noun | fuzzy-bind to the closest known entity with a low-confidence flag | entity | evalcases worker gap report |
| self-inspection turns ("did you repeat yourself?") | unmapped → generic reply | meta intent (arg.aspect=self_reply) with access to the session's delivered log | intent-kind | eval cases repeat-compliment, social-not-facts |

## Confirmed parser differentials

The [offline replay](../diagnostics/README.md) holds the text, session, seed, and
strategy fixed and replaces the archived HMM syntax with a checked reference.

| Input | Observed downstream effect | Reference downstream effect |
| --- | --- | --- |
| `Can elephants fly?` | `verify_ability` carries the wrong action `elephant`, with `fly` bound as an entity. The reply discusses the insect and theater senses. | `verify_ability` carries action `fly`, binds elephant, and answers that elephants cannot fly. |
| `Can penguins fly?` | Routes to `ask_prop`. The reply still includes the correct negative fact, with unrelated fly glosses. | Routes to `verify_ability` and answers the negative with the intended subject and action. |
| `Can penguins swim?` | `verify_ability`, correct affirmative. | Same syntax roles, route, and reply as HMM. |

Use the parser's own golden suite for confirmed syntax errors. Use the
[intent suite](cases/) for downstream intent expectations. Historical observations
in this log can have several contributing stages until a differential or another
independent reference establishes the cause.

## M7 conversational failures (owner live session, ensemble + sqlite, 2026-12-02)

Not NLU misformalizations but request-handling failures the owner observed live; fixed by
M7 (each item cites the fix). Kept here for soplang-nlu training and as regression memory.

| input | got (before M7) | fixed by | status |
| --- | --- | --- | --- |
| `make me a story about Roman emperors` | menu dodge ("Want to stay with emperor or switch...?") | M7.1 text.compose + creative cues | fixed: composed attempt or honest line; NEVER a menu dodge |
| `write a story` / `stay and write one` | menu dodge / "already touched" | M7.1 | fixed: honest capability line |
| `what do you know? enumerate 10 topics` | total abstention | M7.2 knowledge.introspect | fixed: enumerates the real catalog domains |
| `who do you miss?` (after "I will miss sometimes") | anti-repeat block ("said what I have on story...") | M7.3 unless=question_intent | fixed: questions never blocked by anti-repeat |
| `when he died?` (Nero, gloss has "(37-68)") | "don't record the exact year or era" | M7.4 year-spans extractor | fixed: "Nero died in 68 AD" |
| `who is the greatest writer alive?` | "Writer is a writes (books...)..." (definition dump + article bug) | M7.5 superlative + M7.8 isVerbForm | fixed: honest "can't rank" + grammar |
| `how you compare writers?` | "don't record the size or area of writer" (fabricated attribute) | M7.6 comparison op | fixed: honest comparison handling |
| `switch to superbot` | menu dodge ("We already touched on bot") | M7.7 topic-switch op | fixed: nearest-name honest answer |
| `who was Traian?` | focus kept "traian?", no alias attempt | M7.9 entity normalization | partial: punctuation stripped + alias lookup; Trajan absent from catalog → clean abstain (needs the alias DATA in the lexicon) |

### Known edge (M8 scope, do not fix by cue)
`make me a story about Roman emperors` resolves its topic to the intent target ("Roman",
the first named entity) and composes from the "Roman" gloss — a resident-of-Rome assembly
instead of a Roman-emperor narrative. The eval case story-request turn 3 codifies the
current behavior (expected token "Roman"). The proper fix is M8's goal layer resolving
the requested TOPIC ("Roman emperors" as a concept, head-resolved) before expansion —
not another cue.

## Owner live session #2 (ensemble + sqlite, 2026-12-02 night) — open-domain request gaps

| input | got | class | plan |
| --- | --- | --- | --- |
| `make me a story about the role of sun in ancient history` | "I can't write stories yet" despite rich Sun content | topic-resolution (multi-word) | M8 goal.topic + stage metrics |
| `do logaritm in base 2 from 16` | menu dodge ("stay with base...") | solver coverage: log_n | math solver op + data pattern |
| `make the average of numbers between 2 an 18` | unrelated statistics fact, no computation | solver coverage: range-average | math solver op + data pattern |
| `hello! i am Jhon. Who are you?` then `tell me my name?` | name never captured; "my name" -> menu dodge | session memory capture must be intent-independent | assimilator hook on "I am X" |
| `what di you knkw about Ticino?` | global domain enumeration instead of Ticino facts (Ticino IS in k.geo/europe) | intent confusion: specific-entity ask beats global introspect | data precedence rule |
| `make me some tea` | composed but clauses repeat the same fact twice | assembly style: dedupe clauses, narrative connectors | compose clause policy |

Observations: domain enumeration count is unstable across sessions (13 vs 14 vs 21) — investigate
storage-dependent catalog scan. Menu dodge STILL leaks on unresolved ask_prop (needs the same
never-answer-a-direct-question-with-a-menu rule as M7 item 3, generalized to asks).
