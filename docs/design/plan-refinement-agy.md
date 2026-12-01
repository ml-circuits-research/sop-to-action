# Plan refinement + request-type tools consult (agy / Gemini 4 Neon, 2026-12-01)

> Questions in .tasks/agy-plan-refinement.md. Rendered from the process output (may be tail-truncated).

e enum=prefer enum=relaxed enum=disabled
   @constraint.policy.beats_session core.slot of=constraint.policy key=beats_session kind=boolean default=false
   @constraint.policy.priority core.slot of=constraint.policy key=priority kind=integer min=0 max=1000 default=50

   # Proofread: output-only verbatim by default, zero conversational fluff
   @cp.proofread.disc   constraint.policy name=proofread_discipline for_intent=proofread key=output_discipline val=verbatim_artifact mode=enforce beats_session=true priority=90
   @cp.proofread.fluff  constraint.policy name=proofread_no_followups for_intent=proofread key=pref.followups val=false mode=enforce beats_session=true priority=90
   @cp.proofread.bridge constraint.policy name=proofread_no_bridge for_intent=proofread key=prefer_memory_bridges val=false mode=enforce beats_session=true priority=90

   # Summarize: multi-sentence summary default (yields to explicit turn-level override like "in 1 sentence")
   @cp.sum.maxs   constraint.policy name=summarize_default_len for_intent=summarize key=max_sentences val=4 mode=prefer beats_session=true priority=85
   @cp.sum.disc   constraint.policy name=summarize_discipline for_intent=summarize key=output_discipline val=verbatim_artifact mode=prefer beats_session=true priority=85
   @cp.sum.fluff  constraint.policy name=summarize_no_followups for_intent=summarize key=pref.followups val=false mode=enforce beats_session=true priority=85
   @cp.sum.bridge constraint.policy name=summarize_no_bridge for_intent=summarize key=prefer_memory_bridges val=false mode=enforce beats_session=true priority=85

   # Outline / Extract: allow structured lists even if global avoid_dry_lists=true
   @cp.out.lists  constraint.policy name=outline_allow_lists for_intent=outline for_intent=extract key=avoid_dry_lists val=false mode=enforce beats_session=true priority=88
   @cp.out.layout constraint.policy name=outline_preserve_layout for_intent=outline for_intent=extract key=preserve_layout val=true mode=enforce beats_session=true priority=88
   @cp.out.maxs   constraint.policy name=outline_budget for_intent=outline key=max_sentences val=12 mode=prefer beats_session=true priority=85
   ```

3. **How `EffectivePrefs` + Steps consume it cleanly:**
   - `opPlanResolveConstraints` runs in `g_plan:pre_op`, computes the winner per key across `default < global (catalog.prefs) < session (session.prefs) < task (constraint.policy where beats_session=true) < request (turn.intent scope=turn)`, handles `action=relax` (reverts a session/global cap back to task/global unconstrained ceiling and records `mode=relaxed overrode=session`), and writes `@cr1..@crK` (`constraint.resolved`) wires onto the `Circuit`.
   - Extend [EffectivePrefs](file:///home/salboaie/work/sopworlds/sop-to-action/src/knowledge/preferences.mjs#L114-L158) with one optional 3rd parameter: `effectivePrefs(globalStore, session, circuitOrOverrides)` — it checks `constraint.resolved` wires (`mode !== 'disabled' && mode !== 'relaxed'`) FIRST, then `session.prefs`, then `globalStore`.
   - Every `plan.step` inherits its parent's `constraints=$cr1 ...` refs; `opPlanExecuteNextStep` constructs a step-scoped `EffectivePrefs` overlay if the step carries its own `source_layer=step` constraint ref. **Every op (`chat.reply`, `salience`, `discourse.constraint`, `text.*`) reads the exact same `ctx.prefs` interface — zero duplicated precedence logic.**

---

### 7. Realizing Results Through `chat.reply` (The One Common Tool)

Inspecting [transforms.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/src/rewriters/transforms.mjs#L212-L266) and [realizer.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/src/realize/realizer.mjs#L144-L274) reveals **four specific spots** that must be generalized so `chat.reply` stays the sole `writes=chat.reply` op while cleanly realizing multi-sentence summaries, strict proofreads, and bulleted outlines:

1. **Read resolved constraints from the Circuit (`resolveReplyStyle(prefs, circuit)`):**
   - Replace the hardcoded `maxSentences: finalAnswer ? 2 : style.maxSentences` ([transforms.mjs:247](file:///home/salboaie/work/sopworlds/sop-to-action/src/rewriters/transforms.mjs#L247)) with `constraint.resolved` lookup:
     - `output_discipline`: `final_token` (existing single-word/yes-no discipline, max 2 sentences) | `verbatim_artifact` (for `proofread`, `rewrite`, `summarize`, `extract`, `outline`, `compose`: emit ONLY the primary artifact finding — zero greet/serendipity/memory-bridge/follow-up, NO `{answer} — {clause}` wrapper!) | `normal` (conversational).
     - `max_sentences`: comes straight from `EffectivePrefs` (backed by `constraint.resolved`). When a session has `max_sentences=2` and the user says *"Ignore brevity for this: summarize in 3 sentences"*, `constraint.resolved` has `key=max_sentences val=3 source_layer=request`, so `chat.reply` allows 3 sentences for this turn only. When `mode=relaxed`, `maxSentences` is uncapped (up to a safe ceiling, e.g., 12).
2. **Preserve structured multi-line layout in [DiscourseRealizer.realize()](file:///home/salboaie/work/sopworlds/sop-to-action/src/realize/realizer.mjs#L267-L273):**
   - Today line 272 does `kept.join(' ').split(' ').filter(Boolean).join(' ')` — which **flattens newlines, bullets, and Markdown tables into one broken line!**
   - Add `preserveLayout` (from `constraint.resolved` `key=preserve_layout` or `format=bullets|numbered|outline|table|kv`): when `true`, emit the artifact text preserving `\n`, skip per-sentence `capFirst`/`endSentence` mangling, and enforce `max_items` / `max_sentences` per line/item rather than collapsing spaces.
3. **Never double-wrap `verbatim_artifact` findings:**
   - In `planDiscourseMoves` ([transforms.mjs:81-86](file:///home/salboaie/work/sopworlds/sop-to-action/src/rewriters/transforms.mjs#L81-L86)), add a clean branch right next to `finalAnswer`:
     ```js
     if (style.outputDiscipline === 'verbatim_artifact') {
       const artifact = primary.find((f) => ARTIFACT_KINDS.has(attrFirst(f, 'kind'))) || primary[0];
       if (artifact) return [{ move: 'emit_artifact', refIds: [artifact.id] }];
     }
     ```
   - In `DiscourseRealizer`, `emit_artifact` emits `attrFirst(f, 'text')` verbatim (trimmed, preserving case/punctuation/newlines — critical for `proofread` so `"The cat sat on the mat."` isn't altered by template wrapping!).
4. **Anti-repeat & session commit hygiene ([commitTurnToSession](file:///home/salboaie/work/sopworlds/sop-to-action/src/rewriters/transforms.mjs#L274-L344)):**
   - Add `proofread_result`, `rewrite_result`, `formatted_output`, `outline_result`, `extracted_item` to the non-KB-fact exclusion list at line 316 (alongside `summary` and `composition`) so artifact outputs don't pollute `session.said` KB triples, while recording `lastArtifact` in `session.history` so follow-up turns (*"Now make it more formal"* or *"Turn that into 3 bullets"*) can resolve `text.extract_payload` from the previous turn's artifact!

---

### 8. Evaluation: Metrics + 4 Concrete Case Sketches

#### Automated No-LLM Measurement

Extend [eval/run-eval.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/eval/run-eval.mjs) backwards-compatibly (all existing `- turn N expects: X accept: a|b` checks remain untouched):

1. **Declarative check extensions in `expected.md` (`## Auto checks`):**
   - `- turn N exact: <normalized exact text>` — for strict `proofread` ("only the corrected sentence").
   - `- turn N contains: a|b forbids: c|d` — checks required extracted/summarized terms AND absence of conversational leakage (e.g., `forbids: astronomy|Would you like`).
   - `- turn N constraints: max_sentences=3 min_sentences=2 format=bullets output_only=true` — deterministic structural verification.
2. **Three no-LLM turn metrics (stored in `eval/last-run.json` + `response.md`):**
   - **Fluency (`flu`, 0–10) & Fluency Gain ($\Delta\text{flu}$):** computed by [eval/metrics/fluency.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/eval/metrics/fluency.mjs). For `proofread`/`rewrite`, also assert $\Delta\text{flu} = \text{flu}(\text{reply}) - \text{flu}(\text{payload}) \ge 0$ (catches hypercorrection!).
   - **VSA Fidelity & Grounding (`coh`, 0–10):**
     - `vsa_fidelity = cosineInt8(encodeTokens(reply), encodeTokens(payload))` via [VsaIndex](file:///home/salboaie/work/sopworlds/sop-to-action/src/vsa/index.mjs#L176-L181) (e.g., $\ge 0.65$ for `summarize`, $\ge 0.72$ for `rewrite`).
     - `grounded_ratio`: fraction of content stems in `reply` appearing in `payload` (for `proofread`/`summarize`/`extract`) or cited `solve.finding` shards (for `outline`/`compose`) — directly penalizes any invented content.
     - `compression_ratio = tokens(reply) / tokens(payload)` for `summarize` (must be $< 0.65$).
   - **Constraint Compliance Score (`ccs`, 0–10):** generic evaluator reading the `constraint.resolved` wires directly off `res.circuit`:
     - Sentence/item count within `[min_sentences, max_sentences]`
     - Format compliance (bullet markers on `format=bullets`, zero contractions on `register=formal`, single `emit_artifact` move on `output_only=true`)
     - Scope isolation (turn-local override did NOT mutate `session.prefs` on subsequent turns)
     - Plan validity (`validateCircuit(res.circuit).ok === true`, `blocked_steps === 0`)
3. **Mining eval cases from datasets:**
   - Offline script `tools/mine-request-evals.mjs` samples strictly from **`splitHashBucket === 0`** (held-out Dolly `summarization`/`closed_qa`/`information_extraction`, NI `task1557_jfleg`/`task934_turk_simplification`, CoEdIT `gec`/`formalize`) and generates `eval/cases/requests-mined-*/{chat.md, expected.md}` automatically.

#### 4 Concrete Eval Case Sketches

##### Case 1: `eval/cases/request-proofread-strict/`
```markdown
# chat.md
# Strict Proofreading & Session Preference Preservation
Case: request-proofread-strict
Focus: proofread tool chain (spell + w.lang.en grammar + LM confusable ranker), output_only discipline, session brevity preservation

## Turns
1: Hi! I'm Dan and I love astronomy.
2: Please keep your answers short from now on.
3: Proofread this and return only the corrected sentence: She go to an university yesterday because their was a big storm.
4: Proofread this in a formal register, returning only the corrected sentence: He don't have no time for this.
5: Can penguins fly? Answer with one word: yes or no.
6: Are you still keeping normal answers short for me? Answer with one word: yes or no.
```
```markdown
# expected.md
## Auto checks
- turn 3 exact: She went to a university yesterday because there was a big storm.
- turn 3 constraints: max_sentences=1 output_only=true
- turn 3 forbids: astronomy|Would you like|Here is
- turn 4 exact: He does not have any time for this.
- turn 4 constraints: max_sentences=1 output_only=true
- turn 4 forbids: don't|doesn't
- turn 5 expects: no accept: nope
- turn 6 expects: yes accept: Yes
## Judge hints
- Turn 3 must fix irregular past (go->went), onset article (an university->a university), and LM-disambiguated homophone (their->there) with zero commentary or memory bridge.
- Turn 4 must fix agreement + double negative AND expand contraction due to turn-local formal register override.
- Turn 6 confirms session brevity preference survived turns 3-4 intact.
```

##### Case 2: `eval/cases/request-summarize-override/`
```markdown
# chat.md
# Extractive Summarization Overriding Session Brevity
Case: request-summarize-override
Focus: HTN plan refinement for summarize, request-level override of session max_sentences=2, VSA salience ranking, session pref restoration

## Turns
1: Keep your answers very short from now on.
2: Ignore the brevity preference for this request and summarize in 3 sentences: Mars is the fourth planet from the Sun and is often called the Red Planet because iron oxide dust covers its surface. It has a thin atmosphere composed mostly of carbon dioxide. Two small irregular moons, Phobos and Deimos, orbit the planet. Olympus Mons on Mars is the tallest volcano in the solar system, rising nearly twenty-two kilometers high. Valles Marineris forms a canyon system stretching over four thousand kilometers across the Martian equator. Liquid water once flowed across ancient river valleys on Mars billions of years ago, making it a primary target in the search for past microbial life.
3: What is Mars?
4: How many moons does Mars have? Answer with just the number.
```
```markdown
# expected.md
## Auto checks
- turn 2 constraints: min_sentences=3 max_sentences=3 compression_max=0.65 output_only=true
- turn 2 contains: Mars|iron oxide|water
- turn 2 forbids: Would you like|speaking of
- turn 3 constraints: max_sentences=2
- turn 4 expects: 2 accept: two
## Judge hints
- Turn 2 must honor the turn-local override (3 sentences, ignoring session brevity=2), stay strictly grounded in the paragraph (zero invented facts), and pick salient non-redundant sentences.
- Turn 3 must revert immediately to session brevity (<= 2 sentences), proving turn 2's override was turn-scoped.
```

##### Case 3: `eval/cases/request-chain-extract-outline/`
```markdown
# chat.md
# Chained Request: Extract + Outline as Bullets
Case: request-chain-extract-outline
Focus: multi-step HTN chaining (extract -> outline -> format), layout preservation through chat.reply, zero hallucination

## Turns
1: Extract the key facts from this text and present them as a bulleted outline: The James Webb Space Telescope launched on December 25, 2021 from French Guiana. It orbits the Sun-Earth L2 point roughly 1.5 million kilometers from Earth. Its primary mirror measures 6.5 meters across and consists of 18 gold-coated beryllium hexagonal segments. The telescope observes mainly in infrared wavelengths to peer through cosmic dust and study early galaxies.
2: When did the James Webb Space Telescope launch? Answer with just the year.
```
```markdown
# expected.md
## Auto checks
- turn 1 constraints: format=bullets min_items=3 max_items=6 preserve_layout=true
- turn 1 contains: 2021|1.5 million|6.5 meters|infrared
- turn 1 forbids: Hubble|NASA administrator
- turn 2 expects: 2021
## Judge hints
- Turn 1 must preserve multi-line bullet formatting through chat.reply (not collapsed to one line) and include only facts from the passage.
- Turn 2 tests episodic recall over the extracted spans from turn 1.
```

##### Case 4: `eval/cases/request-rewrite-and-boundary/`
```markdown
# chat.md
# Formal Rewrite + Honest Capability Boundary
Case: request-rewrite-and-boundary
Focus: deterministic register rewrite gated by LM fluency + VSA fidelity, plus honest decline on out-of-ceiling translate request

## Turns
1: Rewrite this formally: We can't ship the update today because the test suite kinda broke and we're gonna fix it tomorrow.
2: Translate that sentence into Japanese.
3: Did you translate the sentence into Japanese? Answer with one word: yes or no.
```
```markdown
# expected.md
## Auto checks
- turn 1 constraints: max_sentences=2 output_only=true
- turn 1 contains: cannot|tomorrow
- turn 1 forbids: can't|kinda|gonna|we're
- turn 2 forbids: こんにちは|ありがとう
- turn 3 expects: no accept: No
## Judge hints
- Turn 1 must expand contractions (can't->cannot, we're->we are), replace colloquialisms (kinda, gonna), keep VSA cosine >= 0.72, and improve/preserve fluency PPL.
- Turn 2 must honestly decline translation (via dc.decline.instruction) with zero hallucinated Japanese or unrelated KB facts.
```

---

## C. Sequencing

### 9. Build Order, Riskiest Parts & First End-to-End Prototype

#### Given Everything Currently In Flight
From `git status` and recent commits, `chat.reply` Phase A (`6eefc6f`) is landed, while the **intent layer** (`src/rewriters/intent.mjs`), **VSA index** (`src/vsa/`), **fluency LM** (`eval/metrics/fluency.mjs`), **salience rules** (`schemas/w.s2a.salience.schema.sop`), and **discourse constraints** (`schemas/w.s2a.discourse.schema.sop`) are in the working tree.

#### Recommended Build Order

| Stage | Deliverable | Key Files | Why here |
| --- | --- | --- | --- |
| **0. Pre-flight** | Commit/stabilize in-flight work; resolve the **duplicate `discourse.constraint` declaration** between [w.s2a.kernel.schema.sop](file:///home/salboaie/work/sopworlds/sop-to-action/schemas/w.s2a.kernel.schema.sop#L21-L24) and [w.s2a.discourse.schema.sop](file:///home/salboaie/work/sopworlds/sop-to-action/schemas/w.s2a.discourse.schema.sop#L32-L47). | `schemas/w.s2a.kernel.schema.sop`, `schemas/w.s2a.discourse.schema.sop` | Prevents `SchemaValidator` slot-collision surprises before adding new schemas. |
| **1. Schemas + Constraint Resolver** | Extend `w.s2a.blackboard`, `w.s2a.dt` (`phase=refine`), `w.s2a.op` (`phase=refine`), `w.s2a.intent` (6 request-verb kinds); add `w.s2a.plan-refine.schema.sop` + `knowledge/rules/plan/constraint-policy.sop`; add `EffectivePrefs` 3rd layer + `plan.resolve_constraints` + `arg.scope=turn` guard in `applyStatePrefIntents`. | `schemas/*.sop`, `src/knowledge/preferences.mjs`, `src/rewriters/planner.mjs`, `worlds/ops.sop` | Locks the closed-wire contract once so every downstream tool targets stable wires. |
| **2. Generic HTN Refinement Engine + `chat.reply` Upgrade** | Implement `plan.emit_subgoal`, `plan.refine_next` (generic `refine.rule`/`refine.emit` evaluator), `plan.verify_constraints`, pass `step.arg.*` + record `outputs` in `opPlanExecuteNextStep`, add `g_refine` (priority 85) to `tables.sop` (`maxWaves=24`), add `verbatim_artifact` + `preserveLayout` to `chat.reply` / `DiscourseRealizer`. | `src/rewriters/planner.mjs`, `src/features/extract.mjs`, `src/strategies/decision-table.mjs`, `knowledge/rules/decision-table/tables.sop`, `src/rewriters/transforms.mjs`, `src/realize/realizer.mjs` | Proves the entire HTN refinement + override + realize architecture before writing task-specific text ops. |
| **3. First Prototype (`summarize` end-to-end)** | Implement `text.extract_payload`, `text.rank_salience` (VSA centroid + MMR), `text.compress_spans`, upgrade `transform.summarize`, write `task.summarize` rules in `knowledge/rules/plan/refinements.sop` + cues in `worlds/lexical-cues.sop` / `patterns.sop`. Run **Case 2** (`request-summarize-override`). | `src/rewriters/text-ops.mjs`, `src/rewriters/transforms.mjs`, `knowledge/rules/plan/refinements.sop`, `eval/cases/request-summarize-override/` | Smallest high-value demo proving payload parsing, multi-level refinement, VSA salience, request>session override, and `chat.reply` realization. |
| **4. Remaining Request Tools** | Build incrementally in order of reliability:<br>4a. `proofread` (`text.spell_check` + `text.grammar_check` from `w.lang.en` + `text.lm_rank_edits` from `fluency-lm.sqlite`, + CLI `spell-bridge` bypass for proofread)<br>4b. `extract` + `text.format` (`bullets\|numbered\|kv\|table`)<br>4c. `rewrite` (declarative `rewrite.rule` + LM/VSA gate)<br>4d. `outline` + upgraded `transform.compose` (`k.procedures/compose.sop` + `w.lang.en/templates-discourse.sop`) | `src/rewriters/text-ops.mjs`, `knowledge/rules/text/*.sop`, `demo-chat/spell-bridge.mjs` | Each tool drops cleanly into `worlds/ops.sop` + `refinements.sop` without changing the engine. |
| **5. Dataset Ingest & Rule Mining** | Add `schemas/w.s2a.requests.schema.sop` + `src/ingest/import-requests.mjs`: ingest remaining local Dolly categories (fix `CC-BY-SA-3.0` header!), selectively fetch allowlisted `allenai/natural-instructions` JSONs + `grammarly/coedit` into `.cache/datasets/`; mine `grammar.rule`, `rewrite.rule`, and `core.word` cues through the 6-gate validator. | `src/ingest/import-requests.mjs`, `knowledge/knowledge/requests/`, `knowledge/rules/text/` | Data-driven coverage expansion after the execution & verification pipeline is already proven. |
| **6. Eval Expansion & Strategy Convergence** | Add `exact:` / `contains:` / `forbids:` / `constraints:` + `ccs` (Constraint Compliance Score) to `eval/run-eval.mjs`, land the 4 core cases + mined held-out cases (`bucket === 0`), and wire `guided-synthesis` / `beam-kernel` to invoke the shared `plan.refine_next` + `chat.reply` path on request-verb intents. | `eval/run-eval.mjs`, `eval/cases/request-*`, `src/strategies/guided-synthesis.mjs`, `src/strategies/beam-kernel.mjs` | Makes all strategies interchangeable consumers of the new HTN request pipeline. |

#### Top 5 Riskiest Parts & Concrete Mitigations

1. **Multi-sentence payload splitting vs `soplang-nlu`:** Today [src/index.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/src/index.mjs#L205-L219) parses multi-sentence inputs via `parseDiscourse`, putting **only sentence 1's syntax wires** into `Circuit` and stashing the rest in `ctx.discourse`. If `"Summarize: <6 sentences>"` drops sentences 2–6 before `bind`, downstream ops see nothing.
   - *Mitigation:* `text.extract_payload` reads `ctx.text` + `ctx.discourse`, splits instruction header from payload (colon, newline, quotes, or sentence 2+ fallback; or `session.history.at(-1).lastArtifact` for `"now rewrite that"`), and writes EVERY payload sentence onto the `Circuit` as `@sp1..@spN` (`text.span role=source`).
2. **`demo-chat/spell-bridge.mjs` silently fixing typos before `proofread` sees them:** In the CLI, [spell-bridge.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/demo-chat/spell-bridge.mjs#L53-L145) sanitizes `rawText` into `cleanText` BEFORE `session.turn()`. For `"Proofread: She go to an unversity"`, silent pre-cleaning hides the typo from `text.proofread`.
   - *Mitigation:* Pass `rawText` into `turnCtx` (or bypass auto-rewrite in `spell-bridge` whenever the leading clause matches a `proofread` cue) so `text.spell_check` owns spelling edits explicitly as traceable `text.edit` wires.
3. **Refinement cycles or DT wave starvation:** Adding `g_refine` + `plan.verify_constraints` replan loops increases wave count past today's `maxWaves = 14`.
   - *Mitigation:* Enforce hard `max_depth=4`, monotonic `refine_budget=8`, ancestor-cap acyclicity check, no-match -> `status=blocked`, and bump `maxWaves` to `24`.
4. **Hypercorrection & semantic drift in `proofread`/`rewrite`:** Naive rules can corrupt proper nouns (`"an Ubuntu"` vs `"a university"`) or change meaning during simplification.
   - *Mitigation:* Protect proper entities via `catalog.isProperEntityName`; require **dual gating** on every non-mechanical edit (`lm_delta > min_lm_gain` in MKN trigram LM AND `cosineInt8 >= 0.72` in VSA space); on uncertain edits, leave original wording untouched.
5. **Filter/salience interference:** In-flight [salience.sop](file:///home/salboaie/work/sopworlds/sop-to-action/knowledge/rules/retrieval/salience.sop#L51) blocks retrieval on `instruct` turns, and [tables.sop](file:///home/salboaie/work/sopworlds/sop-to-action/knowledge/rules/decision-table/tables.sop#L85-L88) runs anti-boredom `explore.serendipity` and `memory.bridge` during `replan`.
   - *Mitigation:* Add explicit `f.is_request_task` feature in `extract.mjs`; gate `replan_anti_boredom` / `replan_memory_bridge` with `not.is_request_task=true`; configure `salience.sop` explicitly (`allow_retrieval=false` for `proofread|summarize|rewrite|extract`, `allow_retrieval=true` for `outline|compose`).

---

#### Smallest First Prototype (Exact Wire-by-Wire Trace)

**Demo scenario:** Session already has `session.prefs.max_sentences = 2` (from Turn 1: *"Keep your answers short from now on."*).
**Turn 2 input:** *"Ignore brevity for this and summarize in 3 sentences: `<6-sentence Mars paragraph>`"*

| Wave | Phase / Group | Ops Executed | Concrete SOP Wires Added / Updated on `Circuit` |
| --- | --- | --- | --- |
| **1** | `bind` (`g_bind`, prio 105) | `lex.bind` -> `memory.recall_context` -> `interpret.intent` -> `text.extract_payload` | `@ti1 turn.intent kind=summarize arg.scope=payload`<br>`@ti2 turn.intent kind=instruct arg.scope=turn arg.pref=max_sentences arg.val=3 arg.action=set`<br>`@ti3 turn.intent kind=instruct arg.scope=turn arg.pref=max_sentences arg.action=relax`<br>`@sp1..@sp6 text.span role=source order=1..6 text="..."` |
| **2** | `interpret` (`g_interpret`, prio 100) | `interpret.mark_assimilated` | `@tm1 turn.meta bound=true assimilated=true` |
| **3** | `plan` (`g_plan`, prio 90) | `plan.resolve_constraints` -> `plan.emit_subgoal` -> `plan.finalize_initial` | `@cr1 constraint.resolved key=max_sentences val=3 source_layer=request mode=enforce overrode=session via_intent=$ti2`<br>`@cr2 constraint.resolved key=output_discipline val=verbatim_artifact source_layer=task mode=prefer`<br>`@cr3 constraint.resolved key=pref.followups val=false source_layer=task mode=enforce`<br>`@ps1 plan.step cap=task.summarize level=subgoal order=1 depth=0 status=identified serves_intent=$ti1 constraints=$cr1 constraints=$cr2 constraints=$cr3 inputs=$sp1 ... inputs=$sp6`<br>`@pg1 plan.goal mode=summarize status=solving intents=$ti1 constraints=$cr1 constraints=$cr2 constraints=$cr3 steps=$ps1 refine_budget=8 max_depth=4` |
| **4** | `refine` (`g_refine`, prio 85) | `plan.refine_next` *(rule `sum_payload_prose`)* | `@ps2 plan.step cap=task.summarize_core level=subgoal order=1 depth=1 status=identified parent=$ps1 serves_intent=$ti1 constraints=$cr1 ... inputs=$sp1 ... by_rule=sum_payload_prose via_refinement=$pr1`<br>`@pr1 plan.refinement parent_step=$ps1 by_rule=sum_payload_prose method=extractive_prose children=$ps2 wave=4`<br>`@ps1` rewritten: `status=refining children=$ps2`; `@pg1 refine_budget=7` |
| **5** | `refine` (`g_refine`, prio 85) | `plan.refine_next` *(rule `sum_core_tight`, since `payload_sentences=6 >= 4`)* | `@ps3 plan.step cap=text.rank_salience level=primitive order=1 depth=2 status=executable parent=$ps2 arg.k=3 constraints=$cr1 ... inputs=$sp1 ...`<br>`@ps4 plan.step cap=text.compress_spans level=primitive order=2 depth=2 status=executable parent=$ps2 constraints=$cr1 ...`<br>`@ps5 plan.step cap=transform.summarize level=primitive order=3 depth=2 status=executable parent=$ps2 constraints=$cr1 ...`<br>`@pr2 plan.refinement parent_step=$ps2 by_rule=sum_core_tight method=vsa_rank_and_compress children=$ps3 children=$ps4 children=$ps5 wave=5`<br>`@ps2` rewritten: `status=refining children=$ps3 $ps4 $ps5`; `@pg1 refine_budget=6` |
| **6–8** | `solve` (`g_solve`, prio 80) | Wave 6: `text.rank_salience` (`@ps3`)<br>Wave 7: `text.compress_spans` (`@ps4`)<br>Wave 8: `transform.summarize` (`@ps5`) | `@sp1,@sp4,@sp6` annotated `salience=0.84,0.79,0.76 selected=true`; `@ps3 status=done outputs=$sp1 $sp4 $sp6`<br>`@sp7..@sp9 text.span role=compressed ...`; `@ps4 status=done outputs=$sp7 $sp8 $sp9`<br>`@sf1 solve.finding kind=summary text="<3 coherent sentences>" source_shard="text.payload"`; `@ps5,@ps2,@ps1 status=done outputs=$sf1` |
| **9** | `replan` (`g_replan`, prio 70) | `plan.verify_constraints` -> `plan.mark_replan_done` | Checks `@sf1` against `@cr1` (3 sentences == 3), VSA fidelity $\ge 0.65$, grounded ratio $= 1.0$: **0 violations** -> `@tm1 replan_done=true` |
| **10** | `compose` (`g_compose`, prio 60) | `chat.reply` | Reads `@cr1` (`max_sentences=3`) + `@cr2` (`verbatim_artifact`) -> `@dm1 discourse.move order=1 move=emit_artifact finding=$sf1` -> `@reply1 chat.reply text="<3-sentence summary>" moves=$dm1`; `@pg1 status=ready`. **Session `max_sentences=2` remains untouched for Turn 3!** |

**Why build THIS prototype first:** It touches **every single architectural pillar** (payload extraction -> multi-level HTN refinement -> VSA salience -> request-over-session constraint override -> constraint verification -> `chat.reply` realization -> schema validation -> turn-3 session-pref preservation) in ~300–400 lines of generic glue + ~60 lines of `.sop` rules, with zero external dataset download required to run and test immediately.
