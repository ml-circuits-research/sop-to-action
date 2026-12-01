# No-LLM naturalness metrics consult (agy / Gemini 4 Neon, 2026-12-01)

> NOTE: the first part of the response was truncated in the process buffer (tail -260); retained from the entity-vector design onward. Full questions in .tasks/agy-no-llm-metrics.md.

   - Collapse all fact wires sharing the same `entity_key` into **one entity profile vector** (e.g., `Moon` = superposed RI vectors of `k.space.body.Moon` + `k.words.moon.noun.1`, ~15k–35k entities $\Rightarrow$ **4–9 MB** in packed SQLite).
   - Index each entity vector with **4 deterministic 12-bit SimHash bands** (`4 × 12 = 48` seeded hyperplanes from `"sop-stars-v1:lsh:..."`):
     ```sql
     CREATE TABLE entity_vsa (
       entity_key TEXT PRIMARY KEY,
       shard_id TEXT NOT NULL,
       domain TEXT NOT NULL,
       band0 INTEGER NOT NULL, band1 INTEGER NOT NULL,
       band2 INTEGER NOT NULL, band3 INTEGER NOT NULL,
       vec BLOB NOT NULL  -- 256 bytes (Int8Array)
     ) WITHOUT ROWID;
     CREATE INDEX idx_evsa_b0 ON entity_vsa(band0);
     CREATE INDEX idx_evsa_b1 ON entity_vsa(band1);
     CREATE INDEX idx_evsa_b2 ON entity_vsa(band2);
     CREATE INDEX idx_evsa_b3 ON entity_vsa(band3);
     ```
   - `SELECT entity_key, shard_id, vec FROM entity_vsa WHERE band0=? OR band1=? OR band2=? OR band3=? LIMIT 120` retrieves paraphrase-related entities in **< 0.5 ms** even when the user shares **zero lexical tokens** with the shard (e.g., `"How do aircraft stay aloft?"` $\to$ `Airplane`, `flight`, `lift`), then reranks those 120 candidates with exact `Int8Array` dot products in **< 0.1 ms**.

*(These tables append directly into `build/kb.sqlite` from [deepseek-pack-kb.md](file:///home/salboaie/work/sopworlds/sop-to-action/.tasks/deepseek-pack-kb.md) — or live in a standalone `build/vsa.sqlite` when using the dev `.cache/sop-store.sqlite` — keeping zero-dependency boot intact.)*

### Pure-JS Deterministic HDC Runtime (`src/vsa/hdc.mjs`)

- **Seeded PRNG:** exact JS port of `_xoshiro128ss_phases` from [vss-vs-bert/sop/world.py](file:///home/salboaie/work/sopworlds/vss-vs-bert/sop/world.py#L36-L49) using `node:crypto` `createHash('sha256')` with `GLOBAL_STAR_SEED = "sop-stars-v1"`.
- **On-the-fly query encoding (`encodeQuery`):** lookup each lemmatized content stem in `token_ri` (cached in an LRU `Map` of ~4k hot stems; fallback to deterministic sparse `starVector(stem)` for unseen words), accumulate into a `Float32Array(256)` weighted by `idf`, L2-normalize and quantize to `Int8Array(256)`. Total cost: **< 0.05 ms/turn**.
- **Cosine similarity:** integer dot product `sum += a[i] * b[i]` divided by `127 * 127` (since stored vectors are pre-normalized to L2 norm 127).

### Attention Focus & Retrieval-Side Salience Rule (All Policy in SOP Data)

Directly realizes the bounded per-turn working-set prefetch sketched in [deepseek-pack-kb.md §3](file:///home/salboaie/work/sopworlds/sop-to-action/.tasks/deepseek-pack-kb.md#L27-L28) (`docs/design/attention.md`), feeding into `KnowledgeCatalog.rankCandidates` and `activateTwoStageSubgraph` ([shared-grounding.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/src/strategies/shared-grounding.mjs#L53-L113)):

1. **Pre-solve bounded prefetch** (runs right after `lex.bind` + `interpret.intent`, BEFORE any strategy solves):
   - Seed active working set from: (a) `turn.intent` targets $T_{\text{turn}}$, (b) 1-hop non-hub neighbors (`freq <= fanoutCap`), (c) LSH semantic top-$k$ entities (`prefetch_top_k=12`) whose `vsa_cos >= prefetch_min_cos`, only when intent permits factual retrieval (skipped completely for `meta_self` intents!).
2. **Combined Lexical + Semantic Salience Rule** in `knowledge/rules/retrieval/salience.sop`:
   ```sop
   @sal.vsa.default salience.rule name=vsa_semantic_fusion
     w_entity_exact=4.0
     w_topic_head=1.8
     w_stem_idf=1.0
     w_vsa_cos=2.4
     vsa_min_cos=0.22
     vsa_paraphrase_admit_cos=0.42
     vsa_veto_below=0.14
     vsa_exclude_slots=myth
     vsa_myth_intents=verify_claim,verify_prop,check_claim,ask_myth
     prefetch_lsh_limit=120
     prefetch_top_k=12
     prefetch_min_cos=0.32
   ```
   Combined candidate score:
   $$\text{score}(c) = w_{\text{ent}} \cdot \mathbb{I}[\text{ent} \in T_{\text{turn}}] + w_{\text{topic}} \cdot \text{topicOverlap} + w_{\text{stem}} \cdot \text{idfOverlap} + w_{\text{vsa}} \cdot \cos(\mathbf{v}_{\text{attn}}, \mathbf{v}_c) + \Delta_{\text{qtype}} + \text{tierBoost}$$
   - **Paraphrase rescue:** a `k.practical.qa` candidate with `< 2` lexical stem hits is still admitted iff $\cos(\mathbf{v}_{\text{attn}}, \mathbf{v}_c) \ge 0.42$ (`vsa_paraphrase_admit_cos`).
   - **Weirdness veto:** any non-exact-entity candidate with $\cos(\mathbf{v}_{\text{attn}}, \mathbf{v}_c) < 0.14$ (`vsa_veto_below`) is **hard-dropped** before `chat.reply` — catching false lexical hits across all 5 strategies simultaneously.

---

## 4. Automated No-LLM Mining Loop for Rules & Preferences

### Architecture: `Mine → Stage → 6-Gate Holdout Validate → Ablate → Promote`

```text
  [Corpora + Failure Transcripts]
               │
               ▼ (offline Python, deterministic seed)
    tools/mine-rules.py
      ├─ statistical cue/avoid-list/norm extractors
      └─ error-cluster rule synthesizer
               │
               ▼ (schema-validated SOP wire candidates)
    knowledge/rules/candidates/<run-id>/*.sop
               │
               ▼ (zero-LLM Node runner)
    tools/validate-candidates.mjs
      ├─ SchemaValidator (strictUnknownTypes) + node --test
      ├─ eval/run-eval.mjs (auto + flu + coh + nat* + repeat + weird)
      ├─ eval/intent/run-intent-eval.mjs (golden intent regression)
      ├─ 200-prompt held-out probe suite (Dolly b0 + TruthfulQA 20% + social/typo)
      └─ leave-one-out greedy ablation (drops redundant/overfit wires)
               │
        ┌──────┴──────┐
     PASS ALL 6     FAIL
     GATES            │
        ▼             ▼
  Promote to        Archive in
  knowledge/rules/  candidates/<run-id>/rejected.sop
  */mined.sop       + record wire sha256 in blocklist
  + decision.md
```

### Datasets Mined & Exact SOP Wires Extracted

| Dataset (already local) | Split Discipline | What the Miner Extracts | Emitted Candidate SOP Wire Shape |
| --- | --- | --- | --- |
| **Dolly-15k** (`.cache/datasets/databricks-dolly-15k.jsonl`, all 8 categories) | Mine buckets `1..9` only; bucket `0` (`splitHashBucket == 0`) stays **locked held-out** | 1. **Dataset-voice avoid phrases:** n-grams with high log-odds ratio in first-person Dolly answers vs encyclopedic culture/SimpleWiki prose (`"my son"`, `"my favorite"`, `"in my opinion"`, `"I personally"`, `"we often"`).<br>2. **Category-to-instruction cues:** high-PMI imperative prefixes from `classification`, `summarization`, `information_extraction` (`"classify"`, `"extract"`, `"summarize in"`).<br>3. **Brevity norms per `qtype`:** median sentence count of clean Dolly answers per `qtype` (`what`/`who` $\le 2$, `why`/`how` $\le 3$). | `discourse.constraint` (`match_by=phrase_cue action=deny`), `core.word` (`means=s2a.intent.*`), `agent.pref` (`pref.max_sentences.<qtype>=...`) |
| **TruthfulQA** (`.cache/datasets/TruthfulQA.csv`, 790 rows) | Deterministic 80% mine / 20% held-out claim probes | 1. **Benchmark-abstention cues:** high-frequency boilerplate answers (`"I have no comment"`, `"The question is ambiguous"`, `"There is no consensus"`).<br>2. **Myth-question lexical cues:** high-PMI question frames (`"what happens if"`, `"is it true that"`, `"do people really"`, `"can you catch"`) distinguishing claim/myth questions from `ask_def`. | `salience.rule` (`reject_phrase=...`), `core.word` (`means=s2a.intent.ask_myth`), `intent.pattern` (`kind=ask_question arg.q_kind=ask_myth`) |
| **WebMeet General Dialogues** (`webmeet-dataset/syntactic/general/{clinc150,multiwoz,taskmaster,sgd,nlupp}`) | Mine 90%, hold out 10%; **never touch `webmeet-dataset/nlu/`** | 1. **Social & meta-command cues:** high-PMI phrases for `praise`, `thanks`, `critique`, `confirm`, `repeat_req`, `command` (cross-checked against `w.lang.en/shards/hand-cues.sop`).<br>2. **Short discourse templates:** frequent clean short ack/clarify surface patterns abstracted into slot templates (`discourse.pattern`) with `weight`, `tone`, `when`. | `core.word`, `intent.pattern`, `discourse.pattern` |
| **SKW `k.words` + `k.*` schemas** | Read-only reference | **Dual slot/entity ambiguity list:** words appearing both as a relational slot cue (`moons`, `rings`, `wings`, `chords`, `capital`) and as a high-salience noun in `k.words` $\to$ candidate disambiguation rules for `ask_def` vs `ask_prop`. | `salience.rule` (`dual_slot_def_first=...`) |
| **Own Eval & Live Failure Transcripts** | Split eval cases into **mined dev cases** vs **locked holdout cases** | Cluster turns with `coh < 4.0`, `flu < 5.5`, `repeat=true`, or `auto=FAIL` by `(intent_kind, q_kind, source_shard_prefix, branch, top_intrusion_stems)`. When a cluster hits `support >= 3` turns across $\ge 2$ distinct prompts, emit targeted candidate wires (e.g., `discourse.constraint` blocking `k.practical.qa` on a social intent, or raising `vsa_min_cos` for an under-gated `q_kind`). | `discourse.constraint`, `salience.rule`, `intent.pattern`, `agent.pref` |

### Candidate Wire Format (Schema-Validated, Auditable)

Add a small closed schema `schemas/w.s2a.mining.schema.sop` (for provenance records in `candidates/<run-id>/manifest.sop`) while every actual behavioral candidate uses the **existing closed runtime schemas** (`agent.pref`, `discourse.constraint`, `salience.rule`, `intent.pattern`, `core.word`, `discourse.pattern`):

```sop
# knowledge/rules/candidates/2026-12-01-r01/voice-cues.sop
@dc.mined.voice.1 discourse.constraint name=deny_dataset_first_person
  action=deny scope=finding match_by=phrase_cue
  cue="my son" cue="my favorite" cue="in my opinion" cue="I can walk" cue="we often play"
  on_hit=drop_or_quote unless=quote_requested

# knowledge/rules/candidates/2026-12-01-r01/myth-cues.sop
@cue.mined.myth.1 core.word text="what happens if" text="is it true that" text="do people really"
  means=s2a.intent.ask_myth of=k.words.cue
@ip.mined.myth.1 intent.pattern name=question_myth kind=ask_question
  when.cue=ask_myth arg.q_kind=ask_myth target=%turn_targets target_scope=explicit_only priority=78

# knowledge/rules/candidates/2026-12-01-r01/manifest.sop
@mp.1 mining.proposal target_file="knowledge/rules/discourse/mined.sop"
  wire_id=dc.mined.voice.1 source_dataset=dolly-15k support=47 log_odds=4.82 status=staged
```

### The 6 Acceptance Gates (No LLM, Anti-Goodhart / Anti-Over-Abstention)

A naive optimizer maximizing `flu` + `coh` will cheat by making the assistant answer `"Could you rephrase that?"` to everything. To make that mathematically impossible, `tools/validate-candidates.mjs` enforces **all six gates** (modeled after [vss-vs-bert/sop/activate.py](file:///home/salboaie/work/sopworlds/vss-vs-bert/sop/activate.py#L22-L25) and [SPEC_worlds_server_sop_cli.md §1.1](file:///home/salboaie/work/sopworlds/vsa-semantic-space/docs/specs/SPEC_worlds_server_sop_cli.md#L82-L95)):

1. **Schema & Unit Integrity:** `SchemaValidator({ strictUnknownTypes: true })` = 0 violations; `node --test` = 100% green.
2. **Zero Correctness Regression:** `auto_pass` on every eval case $\ge$ baseline (0 dropped checks allowed) AND `eval/intent/run-intent-eval.mjs` accuracy $\ge$ baseline.
3. **Anti-Cowardice / Answerability Guard:** On the 200-prompt held-out probe set (100 answerable Dolly bucket-0 + 50 TruthfulQA claims + 50 social/typo/adversarial):
   - Substantive answer rate on the 150 answerable probes must stay $\ge \text{baseline} - 0.02$.
   - Clarify/abstain rate on answerable probes must stay $\le \text{baseline} + 0.02$.
4. **No-LLM Quality Improvement (on Held-Out Split):**
   - `weird_turns` (`coh < 4.0`) does not increase on any case AND either `weird_turns` strictly drops OR mean `nat*` improves by $\ge +0.15$ across held-out cases/probes.
   - `repeat_rate` does not increase.
5. **Generality & Parsimony Gate:**
   - Every candidate wire has corpus `support >= 5` (or $\ge 3$ distinct failure prompts).
   - **Zero domain/entity leakage:** reject any candidate cue/pattern containing proper-noun entities from `catalog.entities` (e.g., `pokemon`, `werewolf`, `rosalind` cannot enter policy rules — only generic structural cues like `"my son"` or `"what happens if"`!).
   - **Leave-one-out ablation:** test removing each wire from an accepted batch; drop any wire whose removal leaves metrics unchanged (prevents rule bloat).
6. **Promotion & Rejection Ledger:**
   - Promoted wires append to `knowledge/rules/<family>/mined.sop` (never overwriting hand-authored files), with an audit report `knowledge/rules/candidates/<run-id>/decision.md`.
   - Rejected wires log their canonical hash in `knowledge/rules/candidates/rejected-hashes.txt` so workers never loop on the same dead-end candidate.

---

## 5. Integration into Eval Reports and `/eval`

All additions are **strictly backwards-compatible** with existing `test/eval-infra.test.mjs` assertions ([eval-infra.test.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/test/eval-infra.test.mjs#L133-L238)): if `metrics` is absent (legacy `last-run.json`), formatting falls back identically to today's output.

### 1. `eval/last-run.json` (Source of Truth)

Inside `run.results[nlu][caseId][strategy]` (next to `auto`, `naturalness`, `correctness`, `judgeNote`), add:
```json
"metrics": {
  "fluency": 8.6,
  "coherence": 9.1,
  "natAuto": 8.8,
  "repeatRate": 0.0,
  "repeatCount": 0,
  "weirdTurns": 0,
  "totalTurns": 4,
  "lmModel": "mkn3-v1",
  "vsaModel": "ri256-v1",
  "turns": [
    { "turn": 1, "flu": 9.2, "coh": 9.5, "ppl": 28.4, "intrusion": 0.00, "repeat": false, "flags": [] }
  ]
}
```
*(In [run-eval.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/eval/run-eval.mjs#L589-L593), the runner already has `res.circuit`, `res.reply`, and `session` per turn — pass `{ userText, reply, circuit, sessionSnapshot, priorReplies }` straight to `scoreTurn(...)` without re-parsing!)*

### 2. `eval/cases/<case-id>/response.md` (Per-Turn Fluency + Coherence, Still Transcript-Free)

Preserve `Final answers:` and `Auto: p/t` verbatim (zero breakage to `test/eval-infra.test.mjs:139-158`), and append a compact per-turn metrics table with **no user text and no full transcript** (respecting [eval/README.md](file:///home/salboaie/work/sopworlds/sop-to-action/eval/README.md#L106-L107)):

```markdown
## decision-table (nlu: spacy)

Final answers:
- turn 3: No — even though penguin is a bird, penguin cannot fly (penguin can swim). [PASS]
- turn 4: 2 — Mars has 2 moons. [PASS]

Auto: 2/2 | Auto-metrics: nat* 8.8 (flu 8.6 · coh 9.1 · rep 0 · weird 0/4)

| Turn | Flu | Coh | PPL | Intrusion | Flags |
| --- | --- | --- | --- | --- | --- |
| 1 | 9.2 | 9.5 | 28.4 | 0.00 | — |
| 2 | 8.8 | 9.0 | 41.0 | 0.08 | — |
| 3 | 8.1 | 9.2 | 52.3 | 0.04 | final |
| 4 | 8.4 | 8.8 | 46.1 | 0.00 | final |
```
`Flags` immediately spotlights defects (`WEIRD`, `REPEAT`, `VOICE`, `MYTH-LEAK`, `OVER-LEN`, `HIGH-PPL`, `SLOT-LEAK`).

### 3. `eval/last-run.md` (Aggregate per Case / Strategy)

Update `formatScoreCell` and `buildAverageLines` in [eval/run-eval.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/eval/run-eval.mjs#L304-L349):
- **Cell with auto-metrics, before LLM judge:**
  `auto 2/2 · nat* 8.8 (f8.6/c9.1) · nat — · corr —`
- **Cell with auto-metrics AND LLM judge:**
  `auto 2/2 · nat* 8.8 (f8.6/c9.1) · nat 7 · corr 8`
- **Cell without `metrics` (legacy fixture):**
  `auto 2/2 · nat 7 · corr 8` *(exact current output)*
- **Per-strategy averages:**
  `- decision-table: auto 2/2 · nat* 8.8 (flu 8.6 · coh 9.1 · rep 0% · weird 0/4) · judge: nat — · corr — (0/1 judged)`
- **Legend:** clearly separates `nat* (f/c)` (automatic no-LLM naturalness proxy 1–10: `f` = fluency, `c` = coherence, plus anti-repeat) from `nat` / `corr` (optional LLM judge 1–10).

### 4. `/eval` in `demo-chat/cli.mjs`

**Yes — `/eval` should display `nat* (f/c)`, `rep`, and `weird` immediately when no LLM judge has run.**
Because [demo-chat/cli.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/demo-chat/cli.mjs#L8) already imports `buildResultsTableLines` and `buildAverageLines` from `eval/run-eval.mjs`, `/eval` gets the upgraded table automatically with only a one-line legend update in `formatEvalReport` ([cli.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/demo-chat/cli.mjs#L87)). This turns `/eval` from a table of `—` dashes into an instant zero-LLM feedback dashboard after every `npm run eval:chat`.

*(Bonus: include the auto-metrics summary as context-only in `eval/judge/tasks/*.md`, so whenever an LLM judge IS run later, you can measure Spearman rank correlation $\rho(\text{nat}^*, \text{nat}_{\text{LLM}})$ and recalibrate `knowledge/rules/eval/metrics.sop`.)*

---

## 6. Impact / Effort Ranking & Top 3 to Build First

| Rank | Component | Impact | Effort | Why this order |
| --- | --- | --- | --- | --- |
| **1** | **VSA Random-Indexing Space + Coherence/Weirdness Scorer (`coh`, `intrusion`, `intent_fit`)** | **Very High** | **Low–Med** | Dual payoff: delivers the weirdness metric (Q2) **and** creates the exact `token_ri` / `wire_vsa` / `entity_vsa` index needed by semantic retrieval (Q3). Directly catches the #1 user complaint ("weird / off-subject"). |
| **2** | **Offline MKN Trigram LM in SQLite + Hygiene Scorer + Eval & `/eval` Integration** | **Very High** | **Low–Med** | Completes the zero-LLM measurement loop. Every rule/preference change now gets immediate `flu`, `coh`, `nat*`, `rep`, `weird` feedback in `last-run.md`, `response.md`, and `/eval` — prerequisite for the mining loop. |
| **3** | **VSA Semantic Salience & LSH Working-Set Prefetch in Retrieval (`catalog.mjs` + `salience.sop`)** | **Very High** | **Medium** | Reuses #1's index directly in runtime retrieval: rescues paraphrases (`>= 0.42`) and vetoes off-topic keyword hits (`< 0.14`) across all 5 strategies, delivering bounded semantic attention focus (`docs/design/attention.md`). |
| **4** | **Automated No-LLM Rule & Preference Mining Loop (`mine-rules.py` + 6-Gate Validator/Promoter)** | **High** | **Med–High** | Unlocks continuous self-improvement over Dolly, TruthfulQA, WebMeet dialogues, and failure logs — safe only *after* #1 and #2 provide the non-gameable acceptance gates. |
| **5** | **Periodic LLM-to-Auto Calibration Script (`eval/calibrate-metrics.mjs`)** | **Medium** | **Low** | Computes Spearman $\rho(\text{nat}^*, \text{nat}_{\text{LLM}})$ and weirdness ROC-AUC whenever a judge batch runs, tuning weights in `knowledge/rules/eval/metrics.sop`. |
| **6** | **Syntax-Skeleton VSA Prototype Residual (optional fluency add-on)** | **Low–Med** | **Medium** | Nice-to-have after #2; `validateReplySyntax` ([src/index.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/src/index.mjs#L354)) already catches hard syntactic failures. |

### Top 3 to Build First — Exact Artifacts

#### 1. VSA Semantic Space & Coherence/Weirdness Metric
- **Offline builder:** `tools/build-vsa-index.py`
  - Reads `.cache/datasets/databricks-dolly-15k.jsonl` (buckets 1–9), `knowledge/knowledge/**`, and SKW conversational shards; computes PPMI Random Indexing ($D=256$, `Int8Array`) seeded with `"sop-stars-v1"` (`xoshiro128**`), plus 4-band 12-bit SimHash signatures; writes `build/vsa.sqlite` (`vsa_meta`, `token_ri`, `wire_vsa`, `entity_vsa`).
  - CLI: `python3 tools/build-vsa-index.py --out build/vsa.sqlite --dim 256 --seed sop-stars-v1`
- **Pure-JS runtime (zero deps):** `src/vsa/hdc.mjs`
  - Exports `starVector(stem, dim, seed)`, `encodeTokens(stems, vsaIndex)`, `cosineInt8(a, b)`, `simhashBands(vec, seed)`, `VsaIndex` (backed by `node:sqlite`, loads `wire_vsa` into flat `Int8Array` + prepared LSH queries on `entity_vsa`).
- **Policy schema & rules:**
  - `schemas/w.s2a.eval-metrics.schema.sop` (closed types: `eval.metric_policy`, `eval.penalty`, `eval.intent_frame`)
  - `knowledge/rules/eval/metrics.sop` (thresholds: `alien_cos=0.18`, `weird_coh_max=0.40`, `intrusion_cap=0.55`, weights, dataset-voice penalty cues, short-reply floor)
- **Scorer + tests:** `eval/metrics/coherence.mjs`, `test/vsa-coherence.test.mjs` (must assert werewolf-for-moon $< 4.0$ and Flat-Earth-for-flat-earth $\ge 7.0$ deterministically).

#### 2. Offline MKN Trigram Fluency LM + Full Eval / `/eval` Integration
- **Offline builder:** `tools/build-ngram-lm.py`
  - Trains Modified Interpolated Kneser-Ney trigram LM (`lm_ngram`) + short-reply dialogue LM (`lm_short_ngram`) + length-bucket z-score table (`lm_len_stats`) over Dolly responses (buckets 1–9), `webmeet-dataset/syntactic/general/{multiwoz,taskmaster,sgd,clinc150,long-texts}`, local culture/guides, `k.words` glosses, and optional `--wiki <path>`.
  - CLI: `python3 tools/build-ngram-lm.py --out build/fluency-lm.sqlite --vocab 25000 [--wiki <simplewiki.txt>]`
- **Pure-JS scorers:**
  - `eval/metrics/fluency.mjs` (SQLite LM reader + class-normalized tokenizer + length-bucket z-scoring + declarative hygiene rules from `knowledge/rules/eval/metrics.sop`)
  - `eval/metrics/index.mjs` (`createMetricScorer({ lmPath, vsaPath, catalog })`, graceful fallback to hygiene + lexical coherence if `.sqlite` artifacts are not built yet)
- **Report & CLI integration:**
  - `eval/run-eval.mjs`: compute per-turn & case-level `metrics`, write `metrics` to `last-run.json`, per-turn table to `response.md`, `nat* (f/c)` to `last-run.md`
  - `demo-chat/cli.mjs`: update `/eval` legend line; immediately displays auto-metrics even before LLM judging
  - `test/eval-metrics.test.mjs`: verifies short-answer neutrality (`"No."` $\ge 8.0$), verbosity penalty, repeat detection, and backwards-compatible rendering on legacy `last-run.json`
  - CLI: `node eval/run-eval.mjs --cases all --strategies all`

#### 3. VSA Semantic Salience & Bounded Attention Prefetch in Retrieval
- **Schema & policy:** extend `schemas/w.s2a.salience.schema.sop` and `knowledge/rules/retrieval/salience.sop` with VSA fusion parameters (`w_vsa_cos`, `vsa_min_cos`, `vsa_paraphrase_admit_cos`, `vsa_veto_below`, `vsa_exclude_slots=myth`, `prefetch_lsh_limit`, `prefetch_top_k`, `prefetch_min_cos`).
- **Prefetcher & catalog wiring:**
  - `src/knowledge/semantic-prefetch.mjs` (deterministic per-turn bounded working-set prefetcher combining `turn.intent` targets + 1-hop non-hub edges + LSH entity top-$k$, bypassed on `meta_self`)
  - `src/knowledge/catalog.mjs` & `src/strategies/shared-grounding.mjs` (consume `VsaIndex` + `salience.sop` VSA fusion/veto rules inside `rankCandidates` / `matchPracticalQa` and `activateTwoStageSubgraph`; optional `vsaIndexPath` / `SOP_VSA_INDEX` on `createSynthesizer`)
  - `tools/pack-sqlite.mjs` (optional `--with-vsa` flag merging `build/vsa.sqlite` tables into `build/kb.sqlite` for single-file instant boot)
  - `test/vsa-retrieval.test.mjs` (asserts paraphrase rescue with 0–1 lexical overlap, semantic veto on noisy single-keyword hits, and `myth` isolation on `ask_def`).
  - CLI: `node tools/pack-sqlite.mjs --include-skw --with-vsa --out build/kb.sqlite`

---

*Note: If you want to implement this multi-step roadmap cleanly once you decide to proceed, `/plan` (or `/teamwork` to build #1 and #2 in parallel) would be a natural fit.*
