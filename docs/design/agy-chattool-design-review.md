# Design consultation: the "common chat tool" contract in sop-to-action

You are reviewing a design decision in the repo /home/salboaie/work/sopworlds/sop-to-action (you may read any file). Answer with concrete, actionable engineering advice. Be critical — point out where the design breaks or stays too particular. Keep the answer under ~120 lines.

## Project context
sop-to-action is a symbolic chat assistant: soplang-nlu (spaCy) parses a user turn into SOP Lang syntax wires; a `Circuit` blackboard runs a strategy; the strategy produces wires (findings, plans) and a reply; a realizer composes the final text. Five strategies exist: `decision-table` (fully data-driven via worlds→knowledge/rules/decision-table/tables.sop + a common op registry), `beam-kernel`, `horn-regression`, `guided-synthesis` (default), `episodic-qud` — the last four hardcode their pipelines and reply composition in JS (src/strategies/*.mjs, src/strategies/shared-grounding.mjs, src/rewriters/*). The common op registry (src/rewriters/index.mjs) has ~25 ops (lex.bind, interpret.*, memory.*, plan.*, solve.*, transform.*, discourse.compose_and_realize). Only decision-table uses the registry end-to-end; the others duplicate reply-building logic in JS with hardcoded English templates.

## Project owner's hard requirements (no compromises)
- Everything general and standardized through SOP Lang wires + clear schemas; code only as glue between tools; translations from generic data to particular technologies. No hardcodings, no strategy-specific logic where generic data can express it.
- Strategies must NOT each have their own schemas — EXCEPT a strategy may export additional TOOLS (ops) that other strategies can reuse; but the final executable circuits must all use the ONE common chat tool to produce the reply.
- Usage preferences (knowledge/preferences/, type agent.pref — the "reinforcement-learning substitute") must be strategy-independent and consumed through one generic path.
- Reuse between strategies maximized. A new strategy should be mostly a new rule file, not new JS.

## Proposed design (critique this)
1. ONE canonical reply op: keep the name `discourse.compose_and_realize` (already in the registry; emits the `reply1` wire through the shared realizer + discourse-patterns data). ALL five strategies must terminate by calling this op; no strategy may build `reply1` by itself. (Alternative considered: a new op name `chat.reply` wrapping it — but that adds a second name for the same contract.)
2. Strategy-specific capabilities become registry ops (e.g., `horn.closure`, `beam.refine`, `episodic.teach`) so any strategy/DT rule can invoke them. The op registry is THE tool catalog; documented, not schema'd per strategy.
3. The four JS strategies stop composing text: they only produce data wires (solve.finding, plan.step, turn.question, memory.* etc.); the common realizer op turns data into text using discourse-patterns.sop + preferences from knowledge/preferences/ (tone, max_sentences, avoid_dry_lists...). Hardcoded English templates in shared-grounding.mjs/beam-kernel.mjs migrate into discourse-patterns.sop data patterns.
4. No new per-strategy schemas. The existing w.s2a.kernel.schema.sop stays but is re-documented as the schema of the horn/beam TOOL-EXPORT data files (knowledge/rules/horn-regression/rules.sop, knowledge/rules/beam-kernel/refinements.sop) — allowed exception.
5. Preferences: one PreferenceStore (knowledge/preferences/*.sop, schema w.s2a.pref.schema.sop) read ONLY by the common realizer + memory ops, so every strategy automatically honors the same style preferences.
6. Migration without regressions: tests currently assert reply content (greetings, "Nice to meet you, X", math answers). Step 1: make each JS strategy call the common op passing its existing composed parts as realizer inputs (behavior preserved); Step 2: move template text into discourse-patterns.sop; Step 3: trim duplicated JS. Each step keeps npm test green.

## Questions (answer each)
1. Is `discourse.compose_and_realize` the right single contract, or should there be a dedicated `chat.reply` op? Any contract details missing (e.g., who owns turn-level state, how the op reports what it used)?
2. Is step-wise migration (6) the right call, or is there a cheaper/safer path? Where are the regression traps given tests assert exact-ish reply text?
3. Should op DECLARATIONS also become SOP data (a w.s2a.op schema + op wires listing name/args/summary, validated at startup), so the tool catalog is schema-checked too? Or is documenting the JS registry enough? The owner wants "no hardcodings" — but ops are code by definition (glue). Where do you draw the line?
4. Anything in the current code that will fight this design (look at src/strategies/shared-grounding.mjs, src/strategies/beam-kernel.mjs, src/realize/realizer.mjs, worlds/discourse-patterns.sop, knowledge/rules/decision-table/tables.sop)? Name concrete conflicts.
5. Top 3 risks with this design and how to mitigate each.
