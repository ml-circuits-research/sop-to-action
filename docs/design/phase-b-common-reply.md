# Phase B — every strategy replies through one common path (`chat.reply`)

Before this phase each of the five strategies composed its own reply text in JavaScript: templates
inside `src/strategies/*.mjs`, `endSentence`/`capFirst` helpers, per-strategy tone handling, and
per-strategy `pref.weight` scoring data. The text of a turn therefore depended on which strategy
answered it, and the agent preferences (`knowledge/preferences/style.sop`) were only partially
honored.

After this phase a strategy does exactly two things:

1. it publishes **data wires** (`solve.finding`, `plan.step`, `turn.question`, `turn.intent`,
   `memory.*`) through registry ops;
2. it states a **move plan** — which discourse move carries which finding family.

The reply itself comes from one place: the `chat.reply` op, which realizes the plan through the
shared realizer, the `discourse.pattern` data and the agent preferences. No strategy names a wire
id, holds an English sentence, or branches in shared code.

## The one common path

```
turn text
  → NLU + intent cues (data)                       knowledge/rules/intent/, worlds/lexical-cues.sop
  → strategy publishes DATA wires + a move plan    src/strategies/*.mjs → src/strategies/common-reply.mjs
  → discourse.move wires (one per planned move)    common-reply.buildMoveWires / emitMoveWires
  → chat.reply   (the ONE common tool)             src/rewriters/transforms.mjs   opChatReply
      resolveReplyStyle  →  planDiscourseMoves  →  realizer.realize  →  reply1 wire
      (prefs: tone, max_sentences, rotate_patterns, followups, avoid_dry_lists, answer_first …)
  → discourse.pattern templates fill the slots     knowledge/rules/discourse/patterns.sop
```

Two consequences matter for maintenance:

- A wording change is a **data edit** in `knowledge/rules/discourse/patterns.sop`, never a code
  edit in a strategy.
- A behaviour change (tone, sentence budget, follow-ups, acknowledgements, rotation,
  clarify/abstain stance) is a **preference wire** in `knowledge/preferences/style.sop`.

## `src/strategies/common-reply.mjs` — the shared glue

| Export | Purpose |
| --- | --- |
| `roleFindings(circuit, role)` | The findings a role names. Roles are kind families (`primary`, `remembered`, `unknown`, `missing`, `link`, `bridge`, `bridge_fact`, `neighbor`, `fact`), never strategy names. |
| `roleForMove(move)` | The realizer role a move renders in, so a rule names moves and not wire ids. |
| `buildMoveWires(circuit, plan)` | Turns a declarative move plan into `discourse.move` wires, resolving each move's `finding` refs by role. |
| `emitMoveWires(circuit, plan, {wave, viaOp})` | Applies `buildMoveWires` as a circuit patch. |
| `realizeReply(circuit, ctx, wave)` | Calls the registered `chat.reply` op; throws if the op is not in `src/rewriters/index.mjs`. |
| `previewRealization(circuit, ctx, moveWires, style)` | Realizes a candidate plan **without committing** — how the branch-searching strategies (beam, guided) score candidates on exactly the text the common path would emit. |
| `replyText(circuit)` | The realized text of a circuit's `reply1` wire. |

`previewRealization` is the only concession the migration makes to search-based strategies: they
must compare candidate texts before a winner exists. It is the realizer's own realization, so the
score is computed on the text the user would actually receive.

## Capabilities became ops (`src/rewriters/capabilities.mjs`)

Strategy-specific reasoning that used to live inside the strategy class is now a registry op
declared in `knowledge/tools/ops.sop` and registered in `src/rewriters/index.mjs`. The ops publish
data only — they never compose a sentence.

| Op | Publishes |
| --- | --- |
| `episodic.qud` | `solve.finding` for a question-under-discussion follow-up (ordinal, anaphor, WSD repair) resolved from session state. |
| `episodic.teach` | `solve.finding` compiled from taught rules / stated facts / paragraph claims. |
| `horn.closure` | `entailed_link` findings, every derivation proof-checked (`args`: `turnOnly`, `skipSaid`). |
| `horn.goal_regression` | One `plan.step` per communicative obligation the turn's findings imply (`cap horn.<obligation>`) plus the turn's `plan.goal`. |
| `beam.refine` | One undelivered `graph_neighbor` and one `memory_bridge` finding from the activated subgraph (`args`: `subgraph`, `fanoutCap`, `neighbor`, `bridge`). |
| `utility.solve` | The utility/social layer's findings (math, units, logic, social pragmatics, practical QA). |
| `chat.reply` | The single `reply1` wire. |

## The kernel schema is a tool-export data schema

`schemas/w.s2a.kernel.schema.sop` no longer describes any kernel-only type. It is the closed schema
of the two **tool-export data files**:

- `knowledge/rules/beam-kernel/refinements.sop` — what `beam.refine` consumes
  (`beam.rule` branches plus `discourse.constraint` invariants);
- `knowledge/rules/horn-regression/rules.sop` — what `horn.closure` consumes (`horn.rule` premises).

Nothing in either file configures a strategy: a strategy chooses which export it loads. The
stratified selection weights that `beam-kernel` used to read from five `pref.weight` wires are now
ordinary `agent.pref` stratum wires (`pref.stratum.<layer>` weight + `pref.stratum.<layer>.metric`),
validated by `schemas/w.s2a.pref.schema.sop` like any other preference, so a host can override a
stratum from `knowledge/preferences/` without editing rule data. The beam loader validates the
export against both closed schemas and reads the strata by scanning the wire's
`pref.stratum.*` keys — no layer list is hardcoded and no kernel-only type survives.

## Request intents answer with their artifact on every strategy

`docs/design/request-tools.md` describes the four generalized realization spots. The gap Phase B
closed is the **plan**: the tool dispatched correctly on all five strategies, but a strategy that
had planned its own moves for the turn (a woven moon answer, a "Recorded: …" line) won over the
artifact the tool had just published.

The fix is generic and lives in `src/rewriters/transforms.mjs` (`artifactAnswers`): when the turn is
a request intent **and** a primary artifact is on the circuit, the strategy's `discourse.move` wires
are retracted and the planner emits the single `emit_artifact` move. There is no strategy-name
branch: the test asserts identical replies for outline/summarize across all five strategies and that
each turn's moves are exactly `['emit_artifact']`.

## Greeting (and every social move) comes from data

Social moves are `discourse.pattern` wires: `@d.greet.*`, `@d.thanks.*`, `@d.praise.*`,
`@d.critique.*`, `@d.confirm.*`, `@d.decline.*`. No greeting or acknowledgement string exists in
JavaScript. Three defects were fixed to make rotation work on data alone:

1. `_pickPattern`'s spent-pool branch used `Math.max(rank)`, re-picking the **most** recently used
   variant. It now uses `Math.min` — least recently used (`src/realize/realizer.mjs`).
2. `recentPatternIds` returned first-appearance order, so a pattern used on turn 1 and again on turn
   4 ranked as the oldest. It now ranks by **last** use (`src/rewriters/transforms.mjs`).
3. Data gap: `greetings`, `greeting`, `howdy`, `salutations` were not greet cues; added to
   `@s2a.w.greet2` in `knowledge/knowledge/lexicon/cues.sop`.

Rotation width is the preference `pref.rotate_patterns` (6 in `knowledge/preferences/style.sop`).
Consecutive greets now always differ.

## Tolerance stance (a preference wire, not a code branch)

`knowledge/preferences/style.sop` carries the stance explicitly:

```
@pref.tolerance agent.pref pref.answer_first=true pref.clarify_when=nothing_resolved pref.abstain_when=instructed
```

A turn whose intent resolved something (greet, thanks, praise, critique, social, a meta question
about the agent) is answered by that intent's move and never by a clarify/abstain line.
`hasReferent` in `src/strategies/shared-grounding.mjs` counts `arg.target_scope` in
`{anaphor_focus, session_focus, meta_self}` as a referent, which keeps the invariant across the
migration.

## Migration order and boundaries (suite green at each)

`episodic-qud` → `horn-regression` → `beam-kernel` → `guided-synthesis`, guided last because it is
the default strategy. Suite at the end of the Phase B work: **197 tests, 194 pass, 0 fail, 3
skipped**; smoke eval (`--cases smoke --strategies decision-table`) auto 2/2.

## What remains in JavaScript

Finding *content* payloads, not reply composition — e.g. the derivation text in
`src/strategies/shared-grounding.mjs` (`"${a.displayName} and ${b.displayName} both belong to
${shared}"`). Those strings are data-wire content produced by a capability; the sentence frame
around them comes from a `discourse.pattern`.

## Tests

- `test/storage-and-strategies.test.mjs` — all five strategies emit valid circuits over the shared
  KB; the kernel/pref/wsd closed schemas validate the tool-export data files; a request turn answers
  with its tool artifact on all five strategies (one common path, `emit_artifact`-only moves); live
  `setStrategy`/`compareTurn`/CLI shortcuts preserve session memory.
- `test/chat-tool.test.mjs`, `test/quality-rules.test.mjs` — the greet/social and quality-invariant
  cases now assert on the realized text of the common path.
- `test/gpt3-capabilities.test.mjs` — greet rotation, unmodified.
- `test/horn-tool.test.mjs` — the `horn.closure` / `horn.goal_regression` op contracts.

## Known edges

- A request intent with **no payload** ("summarize this" and nothing else) dispatches its tool, the
  tool publishes no artifact, every planned move is dropped and the shared fallback answers with the
  clarify pattern ("…could you rephrase that or name the topic…"). It is identical on all five
  strategies (so it is the common path behaving, not a migration defect), but the wording reads as
  an unresolved turn even though the intent did resolve. A dedicated move ("give me the text to
  transform") would be the data-side fix if that state deserves one.
- A **bare request verb with a payload** — `summarize: <prose>`, no "this"/"the following" — is not
  a request turn at all: the request cue set in `knowledge/knowledge/lexicon/cues.sop`
  (`@s2a.w.request_summarize` and siblings) matches phrases such as "summarize this", while the bare
  verb belongs to the *question* cue, so the turn resolves as `summarize(dialogue)` and the five
  strategies then plan it differently (decision-table summarizes the dialogue and falls back to
  `d.clarify`, the others weave "key takeaways"). That divergence is in the **plan**, not in the
  text composition, and adding the bare verb to the request cues would hijack genuine dialogue
  summaries — so it stays a data-side question, not a Phase B defect.
