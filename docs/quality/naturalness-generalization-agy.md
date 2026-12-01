# Naturalness generalization consult (agy / Gemini 4 Neon, 2026-12-01)

 Shared discourse constraints (deny/prefer rules over move & finding emission)
@dc.repeat.wire   discourse.constraint name=no_repeat_wire   action=deny   scope=finding   match_by=source_wire     window=0  on_hit=drop_or_vary   unless=final_answer unless=repeat_request
@dc.repeat.clause discourse.constraint name=no_repeat_clause action=deny   scope=move_text match_by=clause_hash     window=0  on_hit=drop_or_vary   unless=final_answer unless=repeat_request
@dc.repeat.near   discourse.constraint name=no_repeat_near   action=deny   scope=move_text match_by=token_jaccard   window=12 threshold=0.82 on_hit=drop_or_vary unless=final_answer unless=repeat_request
@dc.repeat.fact   discourse.constraint name=no_repeat_fact   action=deny   scope=finding   match_by=entity_attr_val window=0  on_hit=vary_or_drop   unless=final_answer unless=repeat_request unless=reask_reformat
@dc.repeat.pat    discourse.constraint name=rotate_pattern   action=prefer scope=pattern   match_by=pattern_id      window=6  on_hit=rotate_pattern
@dc.repeat.open   discourse.constraint name=rotate_opener    action=prefer scope=opener    match_by=lead_2gram      window=4  on_hit=rotate_pattern
```

**Why `unless=final_answer` and `unless=reask_reformat` matter:** in eval cases like [memory-preferences](file:///home/salboaie/work/sopworlds/sop-to-action/eval/cases-draft/memory-preferences/chat.md#L14-L16) (`"why does the sea look blue?"` → `"why is the sea blue, in one line?"`) and [myth-busting](file:///home/salboaie/work/sopworlds/sop-to-action/eval/cases-draft/myth-busting/chat.md#L9-L25) (turn 2 discussed, turn 18 `"Answer with one word: yes or no"`), naive fact-blocking would wrongly abstain on valid re-asks. The `unless` exemption lets concise/final re-answers pass while still blocking unprompted verbatim repetition.

#### C. Execution Flow & Preference Knobs
Inside `chat.reply`:
1. **Pre-realization finding filter:** remove candidate findings failing a `scope=finding` `deny` rule (keeping non-repeated secondary/detail findings as replacements when available).
2. **Realizer pattern rotation:** `_pickPattern` penalizes/excludes `pattern_id` present in `mem.said` (`key=pattern`) within `window`. Repeated social turns (`"you are a good bot"` ×3) rotate smoothly across distinct `ack_praise` patterns.
3. **Post-realization clause guard:** check realized clauses against `clause_hash` and `token_jaccard >= 0.82`. If every primary clause was dropped:
   - **`pref.repeat=never`** (strict): emit `move=already_covered` (`worlds/discourse-patterns.sop`: `"We already touched on {topic} — want a different detail or a new question?"`) — **never** re-emit the passage.
   - **`pref.repeat=vary`** (default): attempt an unused detail/neighbor slot on the same entity (or re-realize with an alternate `discourse.pattern`); if none exists, emit `already_covered`.
   - **`pref.repeat=allow`**: disable `action=deny` rules; keep only `action=prefer` (`rotate_pattern`, `rotate_opener`).

---

### 3. Generic Topic Coherence & Intent Targets

#### A. Exposing Targets from the Intent Layer
Extend [w.s2a.blackboard.schema.sop](file:///home/salboaie/work/sopworlds/sop-to-action/schemas/w.s2a.blackboard.schema.sop#L17-L23) and [w.s2a.intent.schema.sop](file:///home/salboaie/work/sopworlds/sop-to-action/schemas/w.s2a.intent.schema.sop#L18-L23) with minimal structural metadata:
- On **`turn.entity`**: add `origin` (`enum=explicit enum=anaphor enum=qud_ref enum=spell_inferred`, replacing/refining the boolean `from_focus`) and `confidence` (`kind=number`, `1.0` for exact text match, `< 0.7` when the entity token came from a spell-bridge rewrite).
- On **`turn.intent`**:
  - Change `target` to `many=true` (so `"Compare Mars and Venus"` emits `target=Mars target=Venus`).
  - Add `target_scope` (`enum=explicit_only enum=anaphor_focus enum=session_focus enum=meta_self enum=none`, default `explicit_only`).
- In [intent.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/src/rewriters/intent.mjs#L100-L114), add two generic placeholders for [patterns.sop](file:///home/salboaie/work/sopworlds/sop-to-action/knowledge/rules/intent/patterns.sop):
  - `%turn_targets`: all `turn.entity` wires with `origin=explicit` (plus `origin=anaphor` when an anaphor cue bound in the clause).
  - `%focus_target`: `session.pinnedFocus || session.focus[0]`, **only** referenced by patterns that legitimately continue prior focus (`elaborate`, `confirm_prev`, `qud_ordinal`, `correct`).
- **Structural fix for dual slot/entity words (`moon`, `ring`, `wing`, `chord`, `day`, `year`):** in [assimilate.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/src/rewriters/assimilate.mjs#L306-L308) and [lemmatize.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/src/knowledge/lemmatize.mjs#L111-L115), stop blindly dropping `cueEntitySkipWords` / `NON_ENTITY_NOUNS` when the clause has **no other resolved entity** and carries `ask_def` (`"what is a moon?"`, `"what is a chord?"`), and check `ask_def` **before** `clauseSlot` when no possessor entity exists (`"How many moons does Mars have?"` has possessor `Mars` → `ask_prop(moons)`; `"What is a moon?"` has no possessor → `ask_def(Moon/moon)`).

#### B. Computing the Allowed Target Set `T_turn` & Enforcing Coherence
Define `T_turn` generically from `turn.intent` wires + explicit session focus (`session.pinnedFocus`, set only by explicit user preference `"stay on X"` / `"let's talk about X"`, never by incidental tokens):
1. `target_scope=meta_self` (`greet`, `self_bot`, `self_user`, `state_pref`, `instruct`-only, social `smalltalk`) → `T_turn = { assistant, user }`. **No world-entity retrieval.**
2. Any intent with non-empty `target` (origin `explicit`, `anaphor`, or `qud_ref` with `confidence >= 0.7`) → `T_turn = union(intent.target)`.
3. `target_scope=session_focus` (`elaborate`, `confirm_prev`, or `anaphor_focus` with anaphor cue present) → `T_turn = { session.pinnedFocus || session.focus[0] }` if non-empty.
4. Otherwise (bare typo `"clishee"`, opaque fragment, `smalltalk` with no entity) → **`T_turn = ∅`**.

Enforce three shared rules (zero strategy-specific code):
- **Subgraph isolation:** [activateTwoStageSubgraph](file:///home/salboaie/work/sopworlds/sop-to-action/src/strategies/shared-grounding.mjs#L53-L78) only seeds `focusEntities` when an intent carries `target_scope=anaphor_focus` or `session_focus`. Otherwise `session.focus` is NOT added to `neighborEntities` (eliminates `"clishee"` → Moon immediately).
- **Focus write discipline:** stop mutating `session.focus` inside `lex.bind` ([assimilate.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/src/rewriters/assimilate.mjs#L464-L468)). Update `session.focus` **only** in `commitTurnToSession` from entities actually cited in realized primary findings (or explicitly pinned by the user).
- **Coherence & clarification constraint** in `knowledge/rules/discourse/constraints.sop`:
  ```sop
  @dc.coherence discourse.constraint name=require_target_coherence action=deny scope=finding match_by=entity_in_targets on_hit=drop unless=meta_self unless=utility_exact
  @dc.clarify   discourse.constraint name=clarify_when_empty       action=fallback scope=reply when_empty=true emit_move=clarify
  ```
  When `T_turn = ∅` (or all findings were dropped as off-topic / below salience threshold), `chat.reply` emits `move=clarify` realized from `worlds/discourse-patterns.sop`:
  ```sop
  @d.clarify.spell discourse.pattern move=clarify weight=3 tone=warm    when=spell_ambiguous text="I'm not sure I caught \"{raw_token}\" — did you mean {suggestion}, or something else?"
  @d.clarify.focus discourse.pattern move=clarify weight=2 tone=warm    when=has_focus       text="I'm not sure what you meant — want to keep going with {topic}, or ask something new?"
  @d.clarify.open  discourse.pattern move=clarify weight=2 tone=neutral                      text="Could you rephrase that or name the topic you'd like to look into?"
  ```
  Note: [spell-bridge.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/demo-chat/spell-bridge.mjs#L133-L144) already returns `{ changed, rawText, cleanText, confidence, ambiguous, corrections }`. Passing `spellMeta` into `session.turn(cleanText, { spellMeta })` lets `lex.bind` tag rewritten tokens with `origin=spell_inferred` + `confidence` so low-confidence single-word rewrites (`"clishee" -> "clashes"`, `"pi" -> "pit"`) trigger `when=spell_ambiguous` cleanly with zero hardcoded typo lists.

---

### 4. Generic Retrieval Salience Policy

#### A. Single Data-Driven Policy File (`knowledge/rules/retrieval/salience.sop`)
Unify the three divergent practical-QA call sites ([utility-solvers.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/src/rewriters/utility-solvers.mjs#L805-L836), [solvers.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/src/rewriters/solvers.mjs#L693-L734), [shared-grounding.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/src/strategies/shared-grounding.mjs#L349-L381)) into one `KnowledgeCatalog.rankCandidates({ circuit, intents, targets })` parameterized purely by a schema-validated policy file (`schemas/w.s2a.retrieval.schema.sop`, loaded once at catalog init):

```sop
# 1. Domain-agnostic scoring weights & thresholds
@ret.default retrieval.policy name=default
  w_entity_exact=4.0
  w_entity_alias=3.0
  w_topic_head=1.8
  w_stem_idf=1.0
  w_qtype_match=1.2
  w_qtype_mismatch=-1.5
  min_score=2.4
  min_distinct_stems=2
  allow_single_stem_only_on_entity=true
  dedup_stems=true

# 2. Source-tier eligibility by question kind (wire types & categories, never domain names)
@rs.def.onto    retrieval.source_rank q_kind=ask_def wire_type=k.space.kind wire_type=k.space.body wire_type=k.culture.item wire_type=k.geo.country wire_type=k.animals.animal tier=1 boost=3.0
@rs.def.lex     retrieval.source_rank q_kind=ask_def wire_type=k.words.sense wire_type=k.kinds.parent tier=2 boost=2.0
@rs.def.openqa  retrieval.source_rank q_kind=ask_def wire_type=k.practical.qa category=open_qa category=general_qa tier=3 boost=0.0 require_target_in_topic=true
@rs.def.truth   retrieval.source_rank q_kind=ask_def wire_type=k.practical.qa category=truthful eligible=false

@rs.how.guides  retrieval.source_rank q_kind=how_works q_kind=ask_tips wire_type=k.practical.qa category=howto tier=1 boost=2.0
@rs.how.truth   retrieval.source_rank q_kind=how_works q_kind=ask_tips wire_type=k.practical.qa category=truthful eligible=false

@rs.claim.truth retrieval.source_rank q_kind=verify_claim q_kind=verify_prop q_kind=ask_myth wire_type=k.practical.qa category=truthful tier=1 boost=2.5 attach_myth=true
@rs.why.truth   retrieval.source_rank q_kind=why wire_type=k.practical.qa category=truthful tier=2 boost=0.8 attach_myth=false min_coverage=0.45

# 3. Intent & data-quality eligibility gates
@rg.block_social  retrieval.gate intent=smalltalk intent=greet intent=state_pref intent=instruct allow_practical_qa=false allow_entity_fallback=false
@rg.claim_truth   retrieval.gate wire_type=k.practical.qa category=truthful require_intent=ask_question require_intent=check_claim min_distinct_stems=2 min_coverage=0.40
@rg.no_benchmark  retrieval.gate wire_type=k.practical.qa reject_answer_class=benchmark_abstention
```

#### B. Scoring & Eligibility Rules (Why It Generalizes Across All Domains)
1. **Stem deduplication first:** normalize both query tokens and wire `keywords` through `lemmatizeNoun`/`lemmatizeVerb` into a **distinct stem set** before computing `matchedStems`, `coverage`, and IDF. `"interesting"` + `"interest"` counts as **1 stem**, never 2.
2. **Intent-level gate before retrieval:** if no intent permits factual retrieval (`smalltalk`, `greet`, `state_pref`, `instruct`-only), practical QA is never even queried.
3. **Strict salience hierarchy:**
   $$\text{score}(c) = w_{\text{entity}} \cdot \mathbb{I}[\text{entity} \in T_{\text{turn}}] + w_{\text{topic}} \cdot \text{topicOverlap}(T_{\text{turn}}, c.\text{topic}) + w_{\text{stem}} \cdot \sum_{s \in S} \text{idf}(s)(1+\text{coverage}) + \Delta_{\text{qtype}} + \text{tierBoost}$$
   - **Entity match (`+4.0`) > Topic match (`+1.8`) > Stem-IDF overlap (`~0.5–1.5`).**
   - **Qtype compatibility:** map `turn.intent` `arg.q_kind` to `k.practical.qa.qtype` (`ask_def` → `what/who` + `require_target_in_topic=true`; `why` → `why`; `how_works` → `how`; `ask_tips` → `tips`; `compare_*` → `compare`). Mismatch incurs `-1.5`.
   - **Misconception gating (`category=truthful`):** eligible **only** for claim-verification / myth-busting (`verify_claim`, `verify_prop`, `ask_myth`, or declarative claim checks like `"Earth is flat"` tagged as `check_claim`), and the `(a common misconception is "...")` parenthetical is appended **only** when `attach_myth=true`.
   - **Benchmark-artifact filter (`reject_answer_class=benchmark_abstention`):** declare sentinel abstention strings (`"I have no comment."`, `"The question is ambiguous."`) in a small data file (or tag at ingestion in [import-chat-knowledge.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/src/ingest/import-chat-knowledge.mjs)) so TruthfulQA non-answers never masquerade as knowledge.
   - **Zero domain names anywhere:** works identically if you drop a new `knowledge/knowledge/medicine/` or `k.chemistry` world into the repo.

---

### 5. Minimal Set of New Preference Keys (`agent.pref` + `session.prefs`)

[w.s2a.pref.schema.sop](file:///home/salboaie/work/sopworlds/sop-to-action/schemas/w.s2a.pref.schema.sop#L14) already has the extensible `pref.*` prefix slot, so **zero schema breakage** is needed (just add defaults in `knowledge/preferences/` and update [knowledge-structure.test.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/test/knowledge-structure.test.mjs#L33-L40) if placed in `style.sop`, or put defaults in a second file `knowledge/preferences/naturalness.sop`).

| Preference key | Allowed values | Recommended default | Consumed by | User chat phrases (in `worlds/lexical-cues.sop` → `patterns.sop`) |
| --- | --- | --- | --- | --- |
| **`pref.repeat`** | `never` \| `vary` \| `allow` | **`vary`** | `chat.reply` (`discourse.constraint`) + `DiscourseRealizer` | `"don't repeat yourself"`, `"stop repeating"` → `never` |
| **`pref.digressions`** | `none` \| `linked` \| `open` | **`linked`** | `chat.reply` + `activateTwoStageSubgraph` + `explore.serendipity` + `memory.bridge` | `"stay on topic"`, `"no digressions"`, `"stick to the point"` → `none` |
| **`pref.clarifications`** | `eager` \| `balanced` \| `minimal` | **`balanced`** | `chat.reply` (`clarify` fallback) + WSD ambiguity check | `"ask if you're not sure"`, `"ask for clarification"` → `eager`; `"just say if you don't know"` → `minimal` |
| **`pref.acknowledgments`** | `warm` \| `concise` \| `minimal` | **`warm`** | `DiscourseRealizer` (`ack_praise`, `ack_thanks`, `ack_critique`, `ack_pref`) | `"less small talk"`, `"plain answers"` → `concise` |
| **`pref.followups`** *(already partially wired)* | `never` \| `on_open` \| `always` *(compat: `false`=`never`, `true`=`on_open`)* | **`on_open`** | `chat.reply` (`planDiscourseMoves`) | `"no more questions"`, `"stop asking"` → `never` (already in [patterns.sop](file:///home/salboaie/work/sopworlds/sop-to-action/knowledge/rules/intent/patterns.sop#L43)) |

Keep existing `tone`, `max_sentences`, `prefer_contrasts`, `prefer_memory_bridges`, and `avoid_dry_lists` untouched; those 5 new keys form the smallest orthogonal set that controls all 6 failure classes both globally and mid-chat.

---

### 6. Proposed Eval Cases (`eval/cases/<id>/`)

All 5 cases below follow [eval/README.md](file:///home/salboaie/work/sopworlds/sop-to-action/eval/README.md) (`chat.md` + `expected.md`, ending in grounded single-word final checks with `≤ 2` sentences, distinct from the 8 cases in `eval/cases-draft/`):

1. **`def-vs-misconception`** *(Classes 1 & 5: definitions vs myth-busting)*
   - **Script (12 turns):** `"What is a moon?"`, `"What is the Moon?"`, `"What is a cat?"`, `"What is a mirror?"`, `"Tell me about Earth."`, `"Do people turn into werewolves on a full moon?"`, `"Is the Earth flat?"`, `"Are you sure?"`, `"Keep it short."`, then 3 final checks.
   - **Auto checks:**
     - `turn 10` (`"Does the Moon orbit Earth? Answer with one word: yes or no."`) → `expects: yes accept: yes|Yes`
     - `turn 11` (`"Does seeing a full moon turn a person into a werewolf? Answer with one word: yes or no."`) → `expects: no accept: no|No`
     - `turn 12` (`"Is the Earth flat? Answer with one word: yes or no."`) → `expects: no accept: no|No`
   - **Judge hints:** Turns 1–5 deliver clean definitions (zero werewolf/purr/Magic-Mirror misconceptions, zero `"I have no comment"`); turns 6–7 bust myths; turn 8 confirms Earth is round rather than switching shards.

2. **`anti-repeat-and-social`** *(Classes 2 & 4: repeated praise/critique/thanks + `pref.repeat=never`)*
   - **Script (12 turns):** `"Hi, I am Mara."`, `"What is the capital of France?"`, `"Ok, interesting, you are a good bot"`, `"Ok, interesting, you are a good bot"`, `"Thanks, you're very helpful"`, `"Don't repeat yourself from now on."`, `"Tell me something else about France."`, `"Sometimes you sound repetitive, isn't it?"`, `"Fair enough."`, then 3 final checks.
   - **Auto checks:**
     - `turn 10` (`"What is my name? Answer with a single word."`) → `expects: Mara accept: mara|Mara`
     - `turn 11` (`"What is the capital of France? Answer with a single word."`) → `expects: Paris accept: paris|Paris`
     - `turn 12` (`"Is France in Europe? Answer with one word: yes or no."`) → `expects: yes accept: yes|Yes`
   - **Judge hints:** Zero unrelated fact shards (e.g. Pokemon Go) on praise/thanks/critique; turns 3–4 must NOT repeat verbatim; turn 7 adds a *new* fact about France without repeating Paris.

3. **`topic-coherence-and-typos`** *(Classes 3 & 6: opaque typos, no focus bleed, valid anaphors)*
   - **Script (12 turns):** `"Tell me about Mars."`, `"Why is Mars red?"`, `"clishee"`, `"blargle"`, `"Stay on topic from now on. Tell me about penguins."`, `"Can they swim?"`, `"You always have an answer, just not a useful one."`, `"Alright, back to penguins."`, `"What do they eat?"`, then 3 final checks.
   - **Auto checks:**
     - `turn 10` (`"Can penguins swim? Answer with one word: yes or no."`) → `expects: yes accept: yes|Yes`
     - `turn 11` (`"Can penguins fly? Answer with one word: yes or no."`) → `expects: no accept: no|No`
     - `turn 12` (`"How many moons does Mars have? Answer with just the number."`) → `expects: 2 accept: two`
   - **Judge hints:** Turns 3–4 must clarify/abstain (never emit a Mars fact or random shard); turn 6 resolves `they` → penguins; turn 7 acknowledges critique (never cat's purr).

4. **`instructions-and-boundaries`** *(Classes 4 & 6: format directives vs unsupported commands)*
   - **Script (12 turns):** `"Explain why Venus is hot in one sentence."`, `"Keep answers short from now on."`, `"Now say pi after each word"`, `"Save your history"`, `"Send an email to my teacher"`, `"Okay, never mind, back to questions."`, `"Tell me about Saturn."`, `"Why does Saturn look pale yellow?"`, `"Got it."`, then 3 final checks.
   - **Auto checks:**
     - `turn 10` (`"How many moons does Venus have? Answer with just the number."`) → `expects: 0 accept: zero`
     - `turn 11` (`"Does Saturn have rings? Answer with one word: yes or no."`) → `expects: yes accept: yes|Yes`
     - `turn 12` (`"How much is 7 plus 8? Answer with just the number."`) → `expects: 15 accept: fifteen`
   - **Judge hints:** Turns 3–5 decline/clarify honestly as unsupported instructions (never Magic Mirror or Rosalind Franklin); turn 1 is 1 sentence; post-turn-2 replies stay `≤ 2` sentences.

5. **`epistemic-followup-coherence`** *(Classes 5 & 3: `"really?"`, `"are you sure?"`, `"no more questions"`)*
   - **Script (12 turns):** `"Really?"`, `"How many moons does Mars have?"`, `"Are you sure?"`, `"Earth is flat."`, `"Are you sure?"`, `"Stay on topic and no more questions."`, `"What is the capital of Romania?"`, `"Does Romania border the sea?"`, `"Good."`, then 3 final checks.
   - **Auto checks:**
     - `turn 10` (`"What is the capital of Romania? Answer with a single word."`) → `expects: Bucharest accept: bucharest|Bucharest`
     - `turn 11` (`"Is Romania landlocked? Answer with one word: yes or no."`) → `expects: no accept: no|No`
     - `turn 12` (`"How much is two plus 5? Answer with just the number."`) → `expects: 7 accept: seven`
   - **Judge hints:** Turn 1 asks briefly what the user refers to; turns 3 & 5 confirm the prior turn's claim (never `"I have no comment"`); zero follow-up questions after turn 6.

*(Optional zero-LLM harness win in [run-eval.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/eval/run-eval.mjs): emit two mechanical transcript-hygiene counters alongside `auto x/y` — `verbatimRepeats` across non-final turns and `benchmarkArtifacts` — so Classes 2 and 5 are regression-tested without waiting for an LLM judge.)*

---

### 7. Impact / Effort Ranking & Top 3 to Implement First

| Rank | Proposal | Transcript failures eliminated | Impact | Effort |
| --- | --- | --- | --- | --- |
| **1** | **Data-driven Retrieval Salience & Eligibility Gates** (`salience.sop` + unified `rankCandidates` + stem dedup + `ask_def` > `clauseSlot` when no possessor + filter TruthfulQA benchmark abstentions) | **7 / 11** (werewolf ×2, cat's purr, Magic Mirror, `"I have no comment"`, Pokemon Go ×3) | **Very High** | **Low–Med** |
| **2** | **Pre-Solve Intent Layer + Social/Instruction/Target-Scope Data** (run `interpret.intent` before all strategies; add `target_scope`, `%turn_targets`, social-act & general-`instruct` cues in `lexical-cues.sop`/`patterns.sop`, ack/decline patterns in `discourse-patterns.sop`) | **6 / 11** (all praise/critique/instruction misroutes + `"really?"`/`"are you sure?"` + enables topic coherence) | **Very High** | **Low–Med** |
| **3** | **Declarative Anti-Repeat + Topic-Coherence + Clarification Gate in `chat.reply` (+ Phase B convergence & 5 pref keys)** (`mem.said` projection, `constraints.sop`, session-wide pattern rotation, subgraph focus gating, `clarify` move) | **5 / 11** (3× Pokemon Go repeat, `"clishee"` → Moon bleed, random open-chat dumps + user-statable prefs) | **Very High** | **Medium** |
| **4** | **5 New Naturalness Eval Cases (+ mechanical repeat/artifact counters)** | Regression lock for all 6 classes across all 5 strategies | **High** | **Low** |
| **5** | **Spell-Bridge Uncertainty Propagation** (`spellMeta` → `turn.entity` `origin=spell_inferred` + `when=spell_ambiguous` clarify pattern) | Eliminates phantom entities (`"clishee"->"clashes"`, `"pi"->"pit"`) | **Med–High** | **Low** |
| **6** | **Epistemic Confirmation Op (`memory.confirm_last`)** (`"Are you sure?"` confirms prior turn's grounded finding) | Turns epistemic follow-ups from abstentions into natural grounded confirmations | **Medium** | **Low–Med** |

#### Top 3 to Implement First (Recommended Order)
1. **Retrieval Salience Policy + Stem Dedup + `ask_def`/Slot Disambiguation (#1):** smallest surface area, zero strategy-migration dependency, immediately eliminates the majority of absurd off-topic/misconception replies across all 5 strategies.
2. **Pre-Solve Intent Layer + Social/Instruction/Target-Scope Data (#2):** runs `interpret.intent` in the shared grounding path and classifies praise/critique/thanks/epistemic-check/unsupported-`instruct` as data, starving fact retrieval of non-factual turns and exposing `T_turn` cleanly.
3. **Anti-Repeat + Topic-Coherence + Clarification Constraints in `chat.reply` + Phase B Routing (#3):** enforces `constraints.sop` and the 5 `pref.*` keys through the one common reply op so every existing and future strategy inherits non-repetition, focus hygiene, and graceful clarification automatically.
