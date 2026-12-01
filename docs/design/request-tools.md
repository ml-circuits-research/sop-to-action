# Request-type text tools (proofread, summarize, rewrite, outline, extract)

A request turn hands the system a *payload* to transform ("Proofread this: …", "Summarize this in
2 sentences: …"). The answer is an **artifact**, not conversational prose: the turn ends with the
transformed text and nothing around it. Everything here is extractive or rule-driven — no model
generates a word.

## Pipeline

`text` → intent cues (data) → `g_plan` routing rule → `plan.step(cap=text.*)` → op publishes
findings → `planDiscourseMoves` emits one `emit_artifact` move → `chat.reply` realizes it verbatim.

- **Cues** — `worlds/lexical-cues.sop` (`@s2a.w.request_proofread` …) bind `lex.cue` wires;
  `knowledge/rules/intent/patterns.sop` (`@ip.request.*`) map them to `turn.intent` kinds
  `proofread | summarize | rewrite | outline | extract` (arg.register/arg.format/arg.extract).
- **Routing** — `knowledge/rules/decision-table/tables.sop` `@r.plan.*` (priority 97,
  `op=plan.emit_step`). The `utility`/`transform.summarize` rules stand down for these intents so a
  payload request is never mistaken for a knowledge question or a conversation summary.
- **Ops** — `src/rewriters/text-tools.mjs`, declared in `worlds/ops.sop`, registered in
  `src/rewriters/index.mjs`: `text.proofread` (+ `spell_check`/`grammar_check`/`lm_rank_edits`
  stages), `text.summarize`, `text.rewrite`, `text.outline`, `text.extract` (+ `extract_items`
  alias).

## Data (knowledge/rules/plan/text-corrections.sop, closed schema, validated at load)

- 24 `text.correction` rules, one `rule=` id each: `double_space`, `space_before_punct`,
  `lowercase_i`, `doubled_word`, `sentence_capital`, `sentence_period`, `article_aan` plus
  spelling pairs (`teh`, `recieve`, `seperate`, `definately`, `occured`, `thier`, `alot`, `wich`,
  `dont`, `doesnt`, `cant`, `wont`) and grammar pairs (`your_welcome`, `should_of`, `could_of`,
  `would_of`, `their_is`). Only the listed detectors exist; a finding records the rule ids that
  fired.
- 22 `text.rewrite_pattern` pairs, `formal_*` / `casual_*` (`don't`↔`do not`, `it's`↔`it is`,
  `gonna`↔`going to`, …). A rewrite applies the requested direction only.
- 5 `text.extract_type` detectors: `items` (sentence), `numbers` (digits), `years`, `names`
  (capitalized), `dates` (month-word list).
- `text.request_cue` values let `text.extract_payload` strip the request header ("Proofread
  this:") from a payload with no colon.

## Realization (the four generalized spots)

1. `resolveReplyStyle(prefs, circuit)` reads `constraint.resolved` first: `output_discipline`
   (`final_token | verbatim_artifact | normal`), `max_sentences`, `preserve_layout`.
2. `planDiscourseMoves` returns a single `emit_artifact` move when the turn is a verbatim artifact
   reply — no greet, no serendipity, no bridge, no follow-up, no `"{answer} — {clause}"` wrapper.
3. `realizer.realize` honors `preserveLayout`: artifact lines are emitted as-is (newlines and
   bullets survive, no re-capitalization, no added period).
4. `commitTurnToSession` keeps artifact findings out of the `session.said` KB triples but stores the
   text as `session.lastArtifact`, so "now make it formal" re-uses it as the payload.

## Degradations

- Without the optional VSA index `text.summarize` ranks sentences by a deterministic heuristic
  (length/position/cue overlap) instead of context salience; output shape and grounding are
  unchanged.
- `knowledge/rules/plan/refinement.sop` carries constraint policies for proofread/summarize/
  outline/extract but not yet for rewrite; `verbatimArtifactReply` bridges that gap (a request
  intent whose tool published a primary artifact is realized verbatim).

## Tests

`test/request-tools.test.mjs` — hand-built circuits (`syntaxSopOverride`), no NLU boot: proofread
rules and rule refs, artifact-only reply, extractive summarize (order, budget, layout), formalize/
casualize, outline numbering, follow-up from `lastArtifact`, grounding (every output token comes
from the payload), determinism, and the session commit.
