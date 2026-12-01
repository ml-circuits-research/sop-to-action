# The intent layer

The intent layer turns "what is the user doing with this turn?" into **wires**, so strategies and
the host read the same standardized evidence instead of re-deriving it from English.

## Taxonomy

`turn.intent` (`schemas/w.s2a.intent.schema.sop`) is a closed type with one wire per intent, because
one turn can do several things ("Can penguins fly? Answer with one word.").

| kind | meaning | payload |
| --- | --- | --- |
| `state_pref` | how the agent should answer from now on | `arg.pref`, `arg.val` (`max_sentences=2`, `pref.followups=false`) |
| `state_rule` | a standing rule the user wants remembered | `arg.rule` |
| `add_knowledge` | the user adds a fact (self disclosure or explicit cue) | `arg.fact` |
| `ask_question` | the user asks something | `arg.q_kind` (the existing q-kind vocabulary) |
| `instruct` | format / final-answer discipline | `arg.style` (`word_only`, `one_sentence`, `bullets`) |
| `correct` | the user repairs a previous answer | `arg.note` |
| `greet` | opening social turn | — |
| `smalltalk` | fallback: nothing more specific applies | — |

Every wire also carries optional `target`, `polarity` and `source` — the trigger cue wire id, so a
detection stays traceable to the lexical evidence that produced it.

## Condition grammar (data, not code)

There is no per-kind logic in `src/rewriters/intent.mjs`: `interpret.intent` is a generic matcher,
the patterns live in `knowledge/rules/intent/patterns.sop`, the phrases in `worlds/lexical-cues.sop`
as `means=s2a.intent.<value>` cues, and the payload placeholders (`%text`, `%first_entity`,
`%primary_entity`, `%clause_slot`, `%q_kind`) are resolved by the engine.

| condition | matches |
| --- | --- |
| `when.cue=<value\|phrase>` | a bound `lex.cue` whose `value` or matched `token` equals it (several must ALL match) |
| `when.syntax=<shape>` | a clause form (`interrogative`, `declarative`, `imperative`, `fragment`) or a wire type suffix (`conditional_clause`) |
| `when.feature=<key>=<value>` | the extracted feature map; `*` means "present and not none" |
| `not.cue` / `not.syntax` / `not.feature` | the same three families as exclusions |
| `priority=<n>`, `fallback=true` | ordering; fallbacks (`smalltalk`) run only when nothing else matched |

Fixing a detection is therefore a data edit — add the cue, tighten the condition — never a JS
special case. `eval/intent/` and `test/intent-layer.test.mjs` pin this down.

## Where it runs

Declared in `worlds/ops.sop` (parity-checked against the registry at startup) and idempotent, so it
runs twice per turn: once as `post_op=interpret.intent` on the decision table's bind phase (planning
rules can match `f.intent=<kind>` while the strategy runs), and once from the host after the
strategy finishes (`src/index.mjs`), when the resolved `turn.question` exists — for every strategy.
`src/features/extract.mjs` exposes `f.intent=<kind>` and `f.intent_pref_<key>=<value>`.

## What consumes intents today

- **Session preferences** (main consumer): `applyStatePrefIntents` merges every `state_pref` payload
  into `session.prefs`; `effectivePrefs(catalog.prefs, session)` overlays it on the global
  `agent.pref` store and is passed as `ctx.prefs` to every op, so later turns obey the new limit.
- **Decision table**: `f.intent=add_knowledge` routes a knowledge add to claim extraction even when
  no `self` cue is bound.

## Known gaps

- **No spoken acknowledgment**: a stated preference takes effect, but the reply to that turn is
  realized before the intent wires are final, so the user is not told "got it — short answers from
  now on". That needs a discourse pattern conditioned on `state_pref`.
- **Prefs are only enforced by `chat.reply`**: `decision-table` shortens replies as asked (3 -> 2
  sentences), while `guided-synthesis` builds its own `reply1` wire and never reads `ctx.prefs`.
- `state_rule` and `correct` are detected but have no downstream route yet; rule learning and sense
  repair still read their own cues.
- `instruct` styles are not enforced on the realized reply — only the `final_answer` cue is.
- Detection requires explicit evidence: a rule phrased without a marker ("bedtime is at ten") stays
  smalltalk, and `turn.question` gives every turn a wire whose social kinds (`open_remark`, `greet`,
  `thanks`) the intent patterns must exclude by hand.
