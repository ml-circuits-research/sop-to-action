# Consultanță despre metrici de naturalețe fără LLM (agy / Gemini 4 Neon, 2026-12-01)

> NOTĂ: prima parte a răspunsului a fost trunchiată în bufferul procesului (tail -260); păstrată de la proiectarea vectorilor de entitate încolo. Întrebările complete sunt în .tasks/agy-no-llm-metrics.md.

   - Colapsează toate firele de fapte care împărtășesc același `entity_key` într-**un singur vector de profil de entitate** (de exemplu, `Moon` = vectorii RI suprapuși ai `k.space.body.Moon` + `k.words.moon.noun.1`, ~15k–35k entități $\Rightarrow$ **4–9 MB** în SQLite compactat).
   - Indexează fiecare vector de entitate cu **4 benzi SimHash deterministe de 12 biți** (`4 × 12 = 48` hiperplanuri însămânțate din `"sop-stars-v1:lsh:..."`):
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
   - `SELECT entity_key, shard_id, vec FROM entity_vsa WHERE band0=? OR band1=? OR band2=? OR band3=? LIMIT 120` regăsește entitățile legate prin parafrază în **< 0.5 ms** chiar și atunci când utilizatorul nu împărtășește **niciun token lexical** cu fragmentul (de exemplu, `"How do aircraft stay aloft?"` $\to$ `Airplane`, `flight`, `lift`), apoi rerank-uiește cei 120 de candidați cu produse scalare exacte pe `Int8Array` în **< 0.1 ms**.

*(Aceste tabele se adaugă direct în `build/kb.sqlite` din [deepseek-pack-kb.md](file:///home/salboaie/work/sopworlds/sop-to-action/.tasks/deepseek-pack-kb.md) — sau trăiesc într-un `build/vsa.sqlite` de sine stătător când se folosește `.cache/sop-store.sqlite` de dezvoltare — păstrând intact pornirea fără dependențe.)*

### Runtime HDC determinist în JS pur (`src/vsa/hdc.mjs`)

- **PRNG însămânțat:** port JS exact al `_xoshiro128ss_phases` din [vss-vs-bert/sop/world.py](file:///home/salboaie/work/sopworlds/vss-vs-bert/sop/world.py#L36-L49) folosind `node:crypto` `createHash('sha256')` cu `GLOBAL_STAR_SEED = "sop-stars-v1"`.
- **Codificarea interogării la zbor (`encodeQuery`):** caută fiecare rădăcină de conținut lematizată în `token_ri` (cache-uită într-un `Map` LRU de ~4k rădăcini fierbinți; cu revenire la `starVector(stem)` sparse determinist pentru cuvintele nevăzute), acumulează într-un `Float32Array(256)` ponderat cu `idf`, normalizează L2 și cuantizează în `Int8Array(256)`. Cost total: **< 0.05 ms/tură**.
- **Similaritate cosinus:** produs scalar întreg `sum += a[i] * b[i]` împărțit la `127 * 127` (deoarece vectorii stocați sunt pre-normalizați la norma L2 de 127).

### Focalizarea atenției și regula de saliență pe partea de regăsire (toată politica în date SOP)

Realizează direct prefetch-ul mărginit al setului de lucru per tură schițat în [deepseek-pack-kb.md §3](file:///home/salboaie/work/sopworlds/sop-to-action/.tasks/deepseek-pack-kb.md#L27-L28) (`docs/design/attention.md`), alimentând `KnowledgeCatalog.rankCandidates` și `activateTwoStageSubgraph` ([shared-grounding.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/src/strategies/shared-grounding.mjs#L53-L113)):

1. **Prefetch mărginit înainte de rezolvare** (rulează imediat după `lex.bind` + `interpret.intent`, ÎNAINTE ca vreo strategie să rezolve):
   - Însămânțează setul de lucru activ din: (a) țintele `turn.intent` $T_{\text{turn}}$, (b) vecinii non-hub la 1 hop (`freq <= fanoutCap`), (c) entitățile semantice top-$k$ LSH (`prefetch_top_k=12`) cu `vsa_cos >= prefetch_min_cos`, doar când intenția permite regăsire factuală (omis complet pentru intențiile `meta_self`!).
2. **Regulă combinată de saliență lexicală + semantică** în `knowledge/rules/retrieval/salience.sop`:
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
   Scorul combinat al candidatului:
   $$\text{score}(c) = w_{\text{ent}} \cdot \mathbb{I}[\text{ent} \in T_{\text{turn}}] + w_{\text{topic}} \cdot \text{topicOverlap} + w_{\text{stem}} \cdot \text{idfOverlap} + w_{\text{vsa}} \cdot \cos(\mathbf{v}_{\text{attn}}, \mathbf{v}_c) + \Delta_{\text{qtype}} + \text{tierBoost}$$
   - **Salvare prin parafrază:** un candidat `k.practical.qa` cu `< 2` potriviri lexicale de rădăcină este totuși admis dacă $\cos(\mathbf{v}_{\text{attn}}, \mathbf{v}_c) \ge 0.42$ (`vsa_paraphrase_admit_cos`).
   - **Veto de ciudățenie:** orice candidat care nu este entitate exactă și are $\cos(\mathbf{v}_{\text{attn}}, \mathbf{v}_c) < 0.14$ (`vsa_veto_below`) este **eliminat dur** înainte de `chat.reply` — prinzând simultan potrivirile lexicale false din toate cele 5 strategii.

---

## 4. Buclă automată de minerit fără LLM pentru reguli și preferințe

### Arhitectură: `Mine → Stage → 6-Gate Holdout Validate → Ablate → Promote`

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

### Seturi de date exploatate și fire SOP exacte extrase

| Set de date (deja local) | Disciplina de împărțire | Ce extrage minerul | Forma firului SOP candidat emis |
| --- | --- | --- | --- |
| **Dolly-15k** (`.cache/datasets/databricks-dolly-15k.jsonl`, toate cele 8 categorii) | Extrage doar din bucketurile `1..9`; bucketul `0` (`splitHashBucket == 0`) rămâne **blocat ca held-out** | 1. **Expresii de evitat specifice vocii setului de date:** n-grame cu raport log-odds ridicat în răspunsurile Dolly la persoana întâi vs proza enciclopedică de cultură/SimpleWiki (`"my son"`, `"my favorite"`, `"in my opinion"`, `"I personally"`, `"we often"`).<br>2. **Indicii categorie-spre-instrucțiune:** prefixe imperative cu PMI ridicat din `classification`, `summarization`, `information_extraction` (`"classify"`, `"extract"`, `"summarize in"`).<br>3. **Norme de concizie per `qtype`:** numărul median de propoziții al răspunsurilor Dolly curate per `qtype` (`what`/`who` $\le 2$, `why`/`how` $\le 3$). | `discourse.constraint` (`match_by=phrase_cue action=deny`), `core.word` (`means=s2a.intent.*`), `agent.pref` (`pref.max_sentences.<qtype>=...`) |
| **TruthfulQA** (`.cache/datasets/TruthfulQA.csv`, 790 de rânduri) | 80% minerit / 20% sonde de afirmații ținute deoparte, determinist | 1. **Indicii de abținere specifice benchmark-ului:** răspunsuri standard repetitive (`"I have no comment"`, `"The question is ambiguous"`, `"There is no consensus"`).<br>2. **Indicii lexicale de întrebare-mit:** cadre de întrebare cu PMI ridicat (`"what happens if"`, `"is it true that"`, `"do people really"`, `"can you catch"`) care disting întrebările de tip afirmație/mit de `ask_def`. | `salience.rule` (`reject_phrase=...`), `core.word` (`means=s2a.intent.ask_myth`), `intent.pattern` (`kind=ask_question arg.q_kind=ask_myth`) |
| **WebMeet General Dialogues** (`webmeet-dataset/syntactic/general/{clinc150,multiwoz,taskmaster,sgd,nlupp}`) | Extrage 90%, ține deoparte 10%; **nu atinge niciodată `webmeet-dataset/nlu/`** | 1. **Indicii sociali și de meta-comandă:** expresii cu PMI ridicat pentru `praise`, `thanks`, `critique`, `confirm`, `repeat_req`, `command` (verificate încrucișat cu `w.lang.en/shards/hand-cues.sop`).<br>2. **Șabloane scurte de discurs:** modele de suprafață curate și scurte de confirmare/clarificare, abstractizate în șabloane cu sloturi (`discourse.pattern`) cu `weight`, `tone`, `when`. | `core.word`, `intent.pattern`, `discourse.pattern` |
| **SKW `k.words` + scheme `k.*`** | Referință doar-citire | **Listă de ambiguitate slot/entitate duală:** cuvinte care apar atât ca indiciu de slot relațional (`moons`, `rings`, `wings`, `chords`, `capital`), cât și ca substantiv cu saliență mare în `k.words` $\to$ reguli candidate de dezambiguizare pentru `ask_def` vs `ask_prop`. | `salience.rule` (`dual_slot_def_first=...`) |
| **Propriile evaluări și transcrieri de eșecuri live** | Împarte cazurile de evaluare în **cazuri de dezvoltare extrase** vs **cazuri holdout blocate** | Grupează turele cu `coh < 4.0`, `flu < 5.5`, `repeat=true` sau `auto=FAIL` după `(intent_kind, q_kind, source_shard_prefix, branch, top_intrusion_stems)`. Când un grup atinge `support >= 3` ture în $\ge 2$ prompturi distincte, emite fire candidate țintite (de exemplu, `discourse.constraint` care blochează `k.practical.qa` pe o intenție socială, sau ridicarea `vsa_min_cos` pentru un `q_kind` sub-pazit). | `discourse.constraint`, `salience.rule`, `intent.pattern`, `agent.pref` |

### Formatul firului candidat (validat de schemă, auditabil)

Adaugă o mică schemă închisă `schemas/w.s2a.mining.schema.sop` (pentru înregistrările de proveniență din `candidates/<run-id>/manifest.sop`), în timp ce fiecare candidat comportamental real folosește **schemele de runtime închise existente** (`agent.pref`, `discourse.constraint`, `salience.rule`, `intent.pattern`, `core.word`, `discourse.pattern`):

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

### Cele 6 porți de acceptare (fără LLM, anti-Goodhart / anti-supra-abținere)

Un optimizator naiv care maximizează `flu` + `coh` va trișa făcând asistentul să răspundă `"Could you rephrase that?"` la orice. Pentru a face asta matematic imposibil, `tools/validate-candidates.mjs` impune **toate cele șase porți** (modelate după [vss-vs-bert/sop/activate.py](file:///home/salboaie/work/sopworlds/vss-vs-bert/sop/activate.py#L22-L25) și [SPEC_worlds_server_sop_cli.md §1.1](file:///home/salboaie/work/sopworlds/vsa-semantic-space/docs/specs/SPEC_worlds_server_sop_cli.md#L82-L95)):

1. **Integritatea schemei și a testelor unitare:** `SchemaValidator({ strictUnknownTypes: true })` = 0 încălcări; `node --test` = 100% verde.
2. **Zero regresii de corectitudine:** `auto_pass` la fiecare caz de evaluare $\ge$ linia de bază (0 verificări pierdute permise) ȘI acuratețea `eval/intent/run-intent-eval.mjs` $\ge$ linia de bază.
3. **Gardă anti-lașitate / de răspundere:** Pe setul sondă de 200 de prompturi ținut deoparte (100 Dolly bucket-0 cu răspuns posibil + 50 afirmații TruthfulQA + 50 sociale/typo/adversariale):
   - Rata de răspuns substanțial la cele 150 de sonde cu răspuns posibil trebuie să rămână $\ge \text{baseline} - 0.02$.
   - Rata de clarificare/abținere la sondele cu răspuns posibil trebuie să rămână $\le \text{baseline} + 0.02$.
4. **Îmbunătățire a calității fără LLM (pe împărțirea held-out):**
   - `weird_turns` (`coh < 4.0`) nu crește la niciun caz ȘI fie `weird_turns` scade strict, fie media `nat*` se îmbunătățește cu $\ge +0.15$ pe cazurile/sondele ținute deoparte.
   - `repeat_rate` nu crește.
5. **Poarta de generalitate și parsimonie:**
   - Fiecare fir candidat are `support >= 5` în corpus (sau $\ge 3$ prompturi de eșec distincte).
   - **Zero scurgere de domeniu/entitate:** respinge orice indiciu/model candidat care conține entități nume-proprii din `catalog.entities` (de exemplu, `pokemon`, `werewolf`, `rosalind` nu pot intra în regulile de politică — doar indicii structurale generice precum `"my son"` sau `"what happens if"`!).
   - **Ablație leave-one-out:** testează eliminarea fiecărui fir dintr-un lot acceptat; elimină orice fir a cărui îndepărtare lasă metricile neschimbate (previne umflarea regulilor).
6. **Registrul de promovare și respingere:**
   - Firele promovate se adaugă în `knowledge/rules/<family>/mined.sop` (fără a suprascrie niciodată fișierele scrise de mână), cu un raport de audit `knowledge/rules/candidates/<run-id>/decision.md`.
   - Firele respinse își înregistrează hash-ul canonic în `knowledge/rules/candidates/rejected-hashes.txt`, astfel încât workerii să nu mai bucleze niciodată pe același candidat mort.

---

## 5. Integrarea în rapoartele de evaluare și în `/eval`

Toate adăugirile sunt **strict compatibile înapoi** cu aserțiunile existente din `test/eval-infra.test.mjs` ([eval-infra.test.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/test/eval-infra.test.mjs#L133-L238)): dacă `metrics` lipsește (un `last-run.json` vechi), formatarea revine identic la ieșirea de astăzi.

### 1. `eval/last-run.json` (sursa de adevăr)

În interiorul `run.results[nlu][caseId][strategy]` (lângă `auto`, `naturalness`, `correctness`, `judgeNote`), adaugă:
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
*(În [run-eval.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/eval/run-eval.mjs#L589-L593), runner-ul are deja `res.circuit`, `res.reply` și `session` pentru fiecare tură — transmite `{ userText, reply, circuit, sessionSnapshot, priorReplies }` direct la `scoreTurn(...)` fără re-parsare!)*

### 2. `eval/cases/<case-id>/response.md` (fluență și coerență per tură, tot fără transcriere)

Păstrează `Final answers:` și `Auto: p/t` verbatim (zero stricăciuni pentru `test/eval-infra.test.mjs:139-158`) și adaugă un tabel compact de metrici per tură, **fără text de la utilizator și fără transcriere completă** (respectând [eval/README.md](file:///home/salboaie/work/sopworlds/sop-to-action/eval/README.md#L106-L107)):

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
`Flags` evidențiază imediat defectele (`WEIRD`, `REPEAT`, `VOICE`, `MYTH-LEAK`, `OVER-LEN`, `HIGH-PPL`, `SLOT-LEAK`).

### 3. `eval/last-run.md` (agregat per caz / strategie)

Actualizează `formatScoreCell` și `buildAverageLines` în [eval/run-eval.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/eval/run-eval.mjs#L304-L349):
- **Celulă cu metrici auto, înainte de judecătorul LLM:**
  `auto 2/2 · nat* 8.8 (f8.6/c9.1) · nat — · corr —`
- **Celulă cu metrici auto ȘI judecător LLM:**
  `auto 2/2 · nat* 8.8 (f8.6/c9.1) · nat 7 · corr 8`
- **Celulă fără `metrics` (fixtură veche):**
  `auto 2/2 · nat 7 · corr 8` *(exact ieșirea curentă)*
- **Medii per strategie:**
  `- decision-table: auto 2/2 · nat* 8.8 (flu 8.6 · coh 9.1 · rep 0% · weird 0/4) · judge: nat — · corr — (0/1 judged)`
- **Legendă:** separă clar `nat* (f/c)` (proxy automat de naturalețe fără LLM, 1–10: `f` = fluență, `c` = coerență, plus anti-repetiție) de `nat` / `corr` (judecător LLM opțional, 1–10).

### 4. `/eval` în `demo-chat/cli.mjs`

**Da — `/eval` ar trebui să afișeze imediat `nat* (f/c)`, `rep` și `weird` când nu a rulat niciun judecător LLM.**
Deoarece [demo-chat/cli.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/demo-chat/cli.mjs#L8) importă deja `buildResultsTableLines` și `buildAverageLines` din `eval/run-eval.mjs`, `/eval` primește automat tabelul modernizat cu doar o actualizare de o linie a legendei în `formatEvalReport` ([cli.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/demo-chat/cli.mjs#L87)). Asta transformă `/eval` dintr-un tabel de liniuțe `—` într-un tablou de bord instant de feedback fără LLM după fiecare `npm run eval:chat`.

*(Bonus: include rezumatul metricilor auto ca simplu context în `eval/judge/tasks/*.md`, astfel încât, oricând rulează ulterior un judecător LLM, să poți măsura corelația de rang Spearman $\rho(\text{nat}^*, \text{nat}_{\text{LLM}})$ și să recalibrezi `knowledge/rules/eval/metrics.sop`.)*

---

## 6. Clasament impact / efort și top 3 de construit primele

| Rang | Componentă | Impact | Efort | De ce această ordine |
| --- | --- | --- | --- | --- |
| **1** | **Spațiu VSA de indexare aleatoare + scorer de coerență/ciudățenie (`coh`, `intrusion`, `intent_fit`)** | **Foarte mare** | **Mic–Mediu** | Dublu câștig: livrează metrica de ciudățenie (Q2) **și** creează exact indexul `token_ri` / `wire_vsa` / `entity_vsa` necesar regăsirii semantice (Q3). Prinde direct reclamația nr. 1 a utilizatorilor ("ciudat / în afara subiectului"). |
| **2** | **LM de trigrame MKN offline în SQLite + scorer de igienă + integrare în evaluare și `/eval`** | **Foarte mare** | **Mic–Mediu** | Completează bucla de măsurare fără LLM. Fiecare modificare de regulă/preferință primește acum feedback imediat `flu`, `coh`, `nat*`, `rep`, `weird` în `last-run.md`, `response.md` și `/eval` — condiție prealabilă pentru bucla de minerit. |
| **3** | **Saliență semantică VSA și prefetch LSH al setului de lucru în regăsire (`catalog.mjs` + `salience.sop`)** | **Foarte mare** | **Mediu** | Reutilizează direct indexul de la #1 în regăsirea din runtime: salvează parafrazele (`>= 0.42`) și vetează potrivirile de cuvinte-cheie în afara subiectului (`< 0.14`) în toate cele 5 strategii, livrând o focalizare semantică mărginită a atenției (`docs/design/attention.md`). |
| **4** | **Buclă automată de minerit de reguli și preferințe fără LLM (`mine-rules.py` + validator/promotor cu 6 porți)** | **Mare** | **Mediu–Mare** | Deblochează auto-îmbunătățirea continuă pe Dolly, TruthfulQA, dialogurile WebMeet și jurnalele de eșecuri — sigură doar *după* ce #1 și #2 asigură porțile de acceptare non-jucabile. |
| **5** | **Script periodic de calibrare LLM-spre-auto (`eval/calibrate-metrics.mjs`)** | **Mediu** | **Mic** | Calculează Spearman $\rho(\text{nat}^*, \text{nat}_{\text{LLM}})$ și ROC-AUC de ciudățenie ori de câte ori rulează un lot de judecare, reglând ponderile în `knowledge/rules/eval/metrics.sop`. |
| **6** | **Reziduu de prototip VSA pe schelet sintactic (supliment opțional de fluență)** | **Mic–Mediu** | **Mediu** | Frumos de avut după #2; `validateReplySyntax` ([src/index.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/src/index.mjs#L354)) prinde deja eșecurile sintactice dure. |

### Top 3 de construit primele — artefacte exacte

#### 1. Spațiu semantic VSA și metrica de coerență/ciudățenie
- **Constructor offline:** `tools/build-vsa-index.py`
  - Citește `.cache/datasets/databricks-dolly-15k.jsonl` (bucketurile 1–9), `knowledge/knowledge/**` și fragmentele conversaționale SKW; calculează Random Indexing PPMI ($D=256$, `Int8Array`) însămânțat cu `"sop-stars-v1"` (`xoshiro128**`), plus semnături SimHash de 12 biți pe 4 benzi; scrie `build/vsa.sqlite` (`vsa_meta`, `token_ri`, `wire_vsa`, `entity_vsa`).
  - CLI: `python3 tools/build-vsa-index.py --out build/vsa.sqlite --dim 256 --seed sop-stars-v1`
- **Runtime JS pur (zero dependențe):** `src/vsa/hdc.mjs`
  - Exportă `starVector(stem, dim, seed)`, `encodeTokens(stems, vsaIndex)`, `cosineInt8(a, b)`, `simhashBands(vec, seed)`, `VsaIndex` (sprijinit de `node:sqlite`, încarcă `wire_vsa` în `Int8Array` plat + interogări LSH pregătite pe `entity_vsa`).
- **Schemă și reguli de politică:**
  - `schemas/w.s2a.eval-metrics.schema.sop` (tipuri închise: `eval.metric_policy`, `eval.penalty`, `eval.intent_frame`)
  - `knowledge/rules/eval/metrics.sop` (praguri: `alien_cos=0.18`, `weird_coh_max=0.40`, `intrusion_cap=0.55`, ponderi, indicii de penalizare a vocii setului de date, prag minim pentru răspunsuri scurte)
- **Scorer + teste:** `eval/metrics/coherence.mjs`, `test/vsa-coherence.test.mjs` (trebuie să aserteze determinist werewolf-pentru-lună $< 4.0$ și Flat-Earth-pentru-flat-earth $\ge 7.0$).

#### 2. LM de fluență cu trigrame MKN offline + integrare completă în evaluare / `/eval`
- **Constructor offline:** `tools/build-ngram-lm.py`
  - Antrenează un LM de trigrame Kneser-Ney interpolat modificat (`lm_ngram`) + un LM de dialog pentru răspunsuri scurte (`lm_short_ngram`) + un tabel de z-score pe intervale de lungime (`lm_len_stats`) pe răspunsurile Dolly (bucketurile 1–9), `webmeet-dataset/syntactic/general/{multiwoz,taskmaster,sgd,clinc150,long-texts}`, cultură/ghiduri locale, glosele `k.words` și opțional `--wiki <path>`.
  - CLI: `python3 tools/build-ngram-lm.py --out build/fluency-lm.sqlite --vocab 25000 [--wiki <simplewiki.txt>]`
- **Scorere JS pure:**
  - `eval/metrics/fluency.mjs` (cititor LM din SQLite + tokenizer normalizat pe clase + z-scoring pe intervale de lungime + reguli de igienă declarative din `knowledge/rules/eval/metrics.sop`)
  - `eval/metrics/index.mjs` (`createMetricScorer({ lmPath, vsaPath, catalog })`, cu revenire grațioasă la igienă + coerență lexicală dacă artefactele `.sqlite` nu sunt încă construite)
- **Integrare în raport și CLI:**
  - `eval/run-eval.mjs`: calculează `metrics` per tură și la nivel de caz, scrie `metrics` în `last-run.json`, tabelul per tură în `response.md`, `nat* (f/c)` în `last-run.md`
  - `demo-chat/cli.mjs`: actualizează linia de legendă din `/eval`; afișează imediat metricile auto chiar înainte de judecarea LLM
  - `test/eval-metrics.test.mjs`: verifică neutralitatea răspunsurilor scurte (`"No."` $\ge 8.0$), penalizarea verbozității, detectarea repetițiilor și randarea compatibilă înapoi pe un `last-run.json` vechi
  - CLI: `node eval/run-eval.mjs --cases all --strategies all`

#### 3. Saliență semantică VSA și prefetch mărginit al atenției în regăsire
- **Schemă și politică:** extinde `schemas/w.s2a.salience.schema.sop` și `knowledge/rules/retrieval/salience.sop` cu parametri de fuziune VSA (`w_vsa_cos`, `vsa_min_cos`, `vsa_paraphrase_admit_cos`, `vsa_veto_below`, `vsa_exclude_slots=myth`, `prefetch_lsh_limit`, `prefetch_top_k`, `prefetch_min_cos`).
- **Prefetcher și cablarea catalogului:**
  - `src/knowledge/semantic-prefetch.mjs` (prefetcher determinist per tură al setului de lucru mărginit, combinând țintele `turn.intent` + muchii la 1 hop non-hub + entități top-$k$ LSH, ocolit pe `meta_self`)
  - `src/knowledge/catalog.mjs` & `src/strategies/shared-grounding.mjs` (consumă `VsaIndex` + regulile de fuziune/veto VSA din `salience.sop` în `rankCandidates` / `matchPracticalQa` și `activateTwoStageSubgraph`; opțional `vsaIndexPath` / `SOP_VSA_INDEX` pe `createSynthesizer`)
  - `tools/pack-sqlite.mjs` (flag opțional `--with-vsa` care fuzionează tabelele din `build/vsa.sqlite` în `build/kb.sqlite` pentru pornire instant dintr-un singur fișier)
  - `test/vsa-retrieval.test.mjs` (asertă salvare prin parafrază cu suprapunere lexicală 0–1, veto semantic pe potriviri zgomotoase cu un singur cuvânt-cheie și izolarea `myth` pe `ask_def`).
  - CLI: `node tools/pack-sqlite.mjs --include-skw --with-vsa --out build/kb.sqlite`

---

*Notă: Dacă vrei să implementezi curat această foaie de parcurs în mai mulți pași odată ce decizi să mergi înainte, `/plan` (sau `/teamwork` pentru a construi #1 și #2 în paralel) ar fi o potrivire naturală.*
