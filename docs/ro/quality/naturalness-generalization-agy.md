# Consultanță de generalizare a naturaleții (agy / Gemini 4 Neon, 2026-12-01)

 Constrângeri comune de discurs (reguli deny/prefer asupra emiterii de move & finding)
@dc.repeat.wire   discourse.constraint name=no_repeat_wire   action=deny   scope=finding   match_by=source_wire     window=0  on_hit=drop_or_vary   unless=final_answer unless=repeat_request
@dc.repeat.clause discourse.constraint name=no_repeat_clause action=deny   scope=move_text match_by=clause_hash     window=0  on_hit=drop_or_vary   unless=final_answer unless=repeat_request
@dc.repeat.near   discourse.constraint name=no_repeat_near   action=deny   scope=move_text match_by=token_jaccard   window=12 threshold=0.82 on_hit=drop_or_vary unless=final_answer unless=repeat_request
@dc.repeat.fact   discourse.constraint name=no_repeat_fact   action=deny   scope=finding   match_by=entity_attr_val window=0  on_hit=vary_or_drop   unless=final_answer unless=repeat_request unless=reask_reformat
@dc.repeat.pat    discourse.constraint name=rotate_pattern   action=prefer scope=pattern   match_by=pattern_id      window=6  on_hit=rotate_pattern
@dc.repeat.open   discourse.constraint name=rotate_opener    action=prefer scope=opener    match_by=lead_2gram      window=4  on_hit=rotate_pattern
```

**De ce contează `unless=final_answer` și `unless=reask_reformat`:** în cazuri de eval ca [memory-preferences](file:///home/salboaie/work/sopworlds/sop-to-action/eval/cases-draft/memory-preferences/chat.md#L14-L16) (`"why does the sea look blue?"` → `"why is the sea blue, in one line?"`) și [myth-busting](file:///home/salboaie/work/sopworlds/sop-to-action/eval/cases-draft/myth-busting/chat.md#L9-L25) (tura 2 discutată, tura 18 `"Answer with one word: yes or no"`), blocarea naivă a faptelor ar duce în mod greșit la abținere pe reluări valide. Exceptarea prin `unless` lasă răspunsurile concise/finale să treacă, blocând în continuare repetiția verbatim neprovocată.

#### C. Flux de execuție și comutatoare de preferințe
În interiorul lui `chat.reply`:
1. **Filtru de findings înainte de realizare:** elimină candidații care încalcă o regulă `deny` cu `scope=finding` (păstrând drept înlocuitori finding-urile secundare/de detaliu care nu se repetă, când există).
2. **Rotația tiparelor în realizer:** `_pickPattern` penalizează/exclude `pattern_id` prezent în `mem.said` (`key=pattern`) în interiorul ferestrei `window`. Turele sociale repetate (`"you are a good bot"` ×3) se rotesc lin între tipare `ack_praise` distincte.
3. **Protecție pe clauze după realizare:** verifică clauzele realizate față de `clause_hash` și `token_jaccard >= 0.82`. Dacă fiecare clauză primară a fost eliminată:
   - **`pref.repeat=never`** (strict): emite `move=already_covered` (`worlds/discourse-patterns.sop`: `"We already touched on {topic} — want a different detail or a new question?"`) — **niciodată** nu re-emite pasajul.
   - **`pref.repeat=vary`** (implicit): încearcă un slot de detaliu/vecin nefolosit pe aceeași entitate (sau re-realizează cu un `discourse.pattern` alternativ); dacă nu există niciunul, emite `already_covered`.
   - **`pref.repeat=allow`**: dezactivează regulile `action=deny`; păstrează doar `action=prefer` (`rotate_pattern`, `rotate_opener`).

---

### 3. Coerență generică de temă și target-uri de intent

#### A. Expunerea target-urilor din stratul de intenție
Extinde [w.s2a.blackboard.schema.sop](file:///home/salboaie/work/sopworlds/sop-to-action/schemas/w.s2a.blackboard.schema.sop#L17-L23) și [w.s2a.intent.schema.sop](file:///home/salboaie/work/sopworlds/sop-to-action/schemas/w.s2a.intent.schema.sop#L18-L23) cu metadate structurale minimale:
- Pe **`turn.entity`**: adaugă `origin` (`enum=explicit enum=anaphor enum=qud_ref enum=spell_inferred`, înlocuind/rafinând booleanul `from_focus`) și `confidence` (`kind=number`, `1.0` pentru potrivire exactă de text, `< 0.7` când tokenul entității vine dintr-o rescriere a bridge-ului de ortografie).
- Pe **`turn.intent`**:
  - Schimbă `target` în `many=true` (astfel încât `"Compare Mars and Venus"` emite `target=Mars target=Venus`).
  - Adaugă `target_scope` (`enum=explicit_only enum=anaphor_focus enum=session_focus enum=meta_self enum=none`, implicit `explicit_only`).
- În [intent.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/src/rewriters/intent.mjs#L100-L114), adaugă două substituente generice pentru [patterns.sop](file:///home/salboaie/work/sopworlds/sop-to-action/knowledge/rules/intent/patterns.sop):
  - `%turn_targets`: toate wire-urile `turn.entity` cu `origin=explicit` (plus `origin=anaphor` când un indiciu de anaforă s-a legat în clauză).
  - `%focus_target`: `session.pinnedFocus || session.focus[0]`, referit **doar** de tiparele care continuă legitim focusul anterior (`elaborate`, `confirm_prev`, `qud_ordinal`, `correct`).
- **Corecție structurală pentru cuvintele cu dublu rol slot/entitate (`moon`, `ring`, `wing`, `chord`, `day`, `year`):** în [assimilate.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/src/rewriters/assimilate.mjs#L306-L308) și [lemmatize.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/src/knowledge/lemmatize.mjs#L111-L115), nu mai arunca orbește `cueEntitySkipWords` / `NON_ENTITY_NOUNS` când clauza nu are **nicio altă entitate rezolvată** și poartă `ask_def` (`"what is a moon?"`, `"what is a chord?"`), și verifică `ask_def` **înainte** de `clauseSlot` când nu există entitate posesoare (`"How many moons does Mars have?"` are posesorul `Mars` → `ask_prop(moons)`; `"What is a moon?"` nu are posesor → `ask_def(Moon/moon)`).

#### B. Calcularea mulțimii de target-uri permise `T_turn` și impunerea coerenței
Definește `T_turn` generic din wire-urile `turn.intent` + focusul explicit de sesiune (`session.pinnedFocus`, stabilit doar de o preferință explicită a utilizatorului `"stay on X"` / `"let's talk about X"`, niciodată de tokeni incidentali):
1. `target_scope=meta_self` (`greet`, `self_bot`, `self_user`, `state_pref`, doar `instruct`, `smalltalk` social) → `T_turn = { assistant, user }`. **Fără recuperare din lumea de entități.**
2. Orice intent cu `target` nevid (origin `explicit`, `anaphor` sau `qud_ref` cu `confidence >= 0.7`) → `T_turn = union(intent.target)`.
3. `target_scope=session_focus` (`elaborate`, `confirm_prev` sau `anaphor_focus` cu indiciu de anaforă prezent) → `T_turn = { session.pinnedFocus || session.focus[0] }` dacă nu este vid.
4. Altfel (typo simplu `"clishee"`, fragment opac, `smalltalk` fără entitate) → **`T_turn = ∅`**.

Impune trei reguli comune (zero cod specific strategiei):
- **Izolarea subgrafului:** [activateTwoStageSubgraph](file:///home/salboaie/work/sopworlds/sop-to-action/src/strategies/shared-grounding.mjs#L53-L78) inițializează `focusEntities` doar când un intent poartă `target_scope=anaphor_focus` sau `session_focus`. Altfel `session.focus` NU este adăugat la `neighborEntities` (elimină imediat `"clishee"` → Moon).
- **Disciplina de scriere a focusului:** nu mai muta `session.focus` în interiorul lui `lex.bind` ([assimilate.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/src/rewriters/assimilate.mjs#L464-L468)). Actualizează `session.focus` **doar** în `commitTurnToSession`, din entitățile chiar citate în finding-urile primare realizate (sau fixate explicit de utilizator).
- **Constrângere de coerență și clarificare** în `knowledge/rules/discourse/constraints.sop`:
  ```sop
  @dc.coherence discourse.constraint name=require_target_coherence action=deny scope=finding match_by=entity_in_targets on_hit=drop unless=meta_self unless=utility_exact
  @dc.clarify   discourse.constraint name=clarify_when_empty       action=fallback scope=reply when_empty=true emit_move=clarify
  ```
  Când `T_turn = ∅` (sau toate finding-urile au fost eliminate ca off-topic / sub pragul de saliență), `chat.reply` emite `move=clarify`, realizat din `worlds/discourse-patterns.sop`:
  ```sop
  @d.clarify.spell discourse.pattern move=clarify weight=3 tone=warm    when=spell_ambiguous text="I'm not sure I caught \"{raw_token}\" — did you mean {suggestion}, or something else?"
  @d.clarify.focus discourse.pattern move=clarify weight=2 tone=warm    when=has_focus       text="I'm not sure what you meant — want to keep going with {topic}, or ask something new?"
  @d.clarify.open  discourse.pattern move=clarify weight=2 tone=neutral                      text="Could you rephrase that or name the topic you'd like to look into?"
  ```
  Notă: [spell-bridge.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/demo-chat/spell-bridge.mjs#L133-L144) returnează deja `{ changed, rawText, cleanText, confidence, ambiguous, corrections }`. Trecerea lui `spellMeta` în `session.turn(cleanText, { spellMeta })` permite lui `lex.bind` să marcheze tokenii rescriși cu `origin=spell_inferred` + `confidence`, astfel încât rescrierile de un singur cuvânt cu încredere mică (`"clishee" -> "clashes"`, `"pi" -> "pit"`) declanșează curat `when=spell_ambiguous`, cu zero liste de typo-uri hardcodate.

---

### 4. Politică generică de saliență a recuperării

#### A. Un singur fișier de politică condus de date (`knowledge/rules/retrieval/salience.sop`)
Unifică cele trei locuri divergente de apel practical-QA ([utility-solvers.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/src/rewriters/utility-solvers.mjs#L805-L836), [solvers.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/src/rewriters/solvers.mjs#L693-L734), [shared-grounding.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/src/strategies/shared-grounding.mjs#L349-L381)) într-un singur `KnowledgeCatalog.rankCandidates({ circuit, intents, targets })`, parametrizat pur de un fișier de politică validat prin schemă (`schemas/w.s2a.retrieval.schema.sop`, încărcat o dată la inițializarea catalogului):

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

#### B. Reguli de punctaj și eligibilitate (de ce generalizează în toate domeniile)
1. **Deduplicarea stem-urilor mai întâi:** normalizează atât tokenii interogării, cât și `keywords` ale wire-ului prin `lemmatizeNoun`/`lemmatizeVerb` într-o **mulțime distinctă de stem-uri** înainte de a calcula `matchedStems`, `coverage` și IDF. `"interesting"` + `"interest"` contează ca **1 stem**, niciodată 2.
2. **Poartă la nivel de intent înainte de recuperare:** dacă niciun intent nu permite recuperare factuală (doar `smalltalk`, `greet`, `state_pref`, `instruct`), practical QA nu este nici măcar interogat.
3. **Ierarhie strictă de saliență:**
   $$\text{score}(c) = w_{\text{entity}} \cdot \mathbb{I}[\text{entity} \in T_{\text{turn}}] + w_{\text{topic}} \cdot \text{topicOverlap}(T_{\text{turn}}, c.\text{topic}) + w_{\text{stem}} \cdot \sum_{s \in S} \text{idf}(s)(1+\text{coverage}) + \Delta_{\text{qtype}} + \text{tierBoost}$$
   - **Potrivire de entitate (`+4.0`) > potrivire de temă (`+1.8`) > suprapunere Stem-IDF (`~0.5–1.5`).**
   - **Compatibilitate de qtype:** mapează `arg.q_kind` din `turn.intent` la `k.practical.qa.qtype` (`ask_def` → `what/who` + `require_target_in_topic=true`; `why` → `why`; `how_works` → `how`; `ask_tips` → `tips`; `compare_*` → `compare`). Nepotrivirea atrage `-1.5`.
   - **Condiționarea concepțiilor greșite (`category=truthful`):** eligibile **doar** pentru verificarea de afirmații / demontarea miturilor (`verify_claim`, `verify_prop`, `ask_myth`, sau verificări declarative de tipul `"Earth is flat"` etichetate `check_claim`), iar paranteza `(a common misconception is "...")` este adăugată **doar** când `attach_myth=true`.
   - **Filtru de artefacte de benchmark (`reject_answer_class=benchmark_abstention`):** declară șirurile santinelă de abținere (`"I have no comment."`, `"The question is ambiguous."`) într-un fișier mic de date (sau etichetează-le la ingestie în [import-chat-knowledge.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/src/ingest/import-chat-knowledge.mjs)), astfel încât non-răspunsurile TruthfulQA să nu se mai deghizeze niciodată în cunoaștere.
   - **Zero nume de domenii oriunde:** funcționează identic dacă arunci în repo o lume nouă `knowledge/knowledge/medicine/` sau `k.chemistry`.

---

### 5. Setul minimal de chei noi de preferință (`agent.pref` + `session.prefs`)

[w.s2a.pref.schema.sop](file:///home/salboaie/work/sopworlds/sop-to-action/schemas/w.s2a.pref.schema.sop#L14) are deja slotul extensibil de prefix `pref.*`, deci **nu este nevoie de nicio ruptură de schemă** (doar adaugă valori implicite în `knowledge/preferences/` și actualizează [knowledge-structure.test.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/test/knowledge-structure.test.mjs#L33-L40) dacă sunt plasate în `style.sop`, sau pune valorile implicite într-un al doilea fișier `knowledge/preferences/naturalness.sop`).

| Cheie de preferință | Valori permise | Implicit recomandat | Consumată de | Formulări ale utilizatorului în chat (în `worlds/lexical-cues.sop` → `patterns.sop`) |
| --- | --- | --- | --- | --- |
| **`pref.repeat`** | `never` \| `vary` \| `allow` | **`vary`** | `chat.reply` (`discourse.constraint`) + `DiscourseRealizer` | `"don't repeat yourself"`, `"stop repeating"` → `never` |
| **`pref.digressions`** | `none` \| `linked` \| `open` | **`linked`** | `chat.reply` + `activateTwoStageSubgraph` + `explore.serendipity` + `memory.bridge` | `"stay on topic"`, `"no digressions"`, `"stick to the point"` → `none` |
| **`pref.clarifications`** | `eager` \| `balanced` \| `minimal` | **`balanced`** | `chat.reply` (fallback `clarify`) + verificarea de ambiguitate WSD | `"ask if you're not sure"`, `"ask for clarification"` → `eager`; `"just say if you don't know"` → `minimal` |
| **`pref.acknowledgments`** | `warm` \| `concise` \| `minimal` | **`warm`** | `DiscourseRealizer` (`ack_praise`, `ack_thanks`, `ack_critique`, `ack_pref`) | `"less small talk"`, `"plain answers"` → `concise` |
| **`pref.followups`** *(deja parțial conectată)* | `never` \| `on_open` \| `always` *(compat: `false`=`never`, `true`=`on_open`)* | **`on_open`** | `chat.reply` (`planDiscourseMoves`) | `"no more questions"`, `"stop asking"` → `never` (deja în [patterns.sop](file:///home/salboaie/work/sopworlds/sop-to-action/knowledge/rules/intent/patterns.sop#L43)) |

Păstrează neschimbate cheile existente `tone`, `max_sentences`, `prefer_contrasts`, `prefer_memory_bridges` și `avoid_dry_lists`; cele 5 chei noi formează cel mai mic set ortogonal care controlează toate cele 6 clase de eșec, atât global, cât și în mijlocul conversației.

---

### 6. Cazuri de eval propuse (`eval/cases/<id>/`)

Toate cele 5 cazuri de mai jos urmează [eval/README.md](file:///home/salboaie/work/sopworlds/sop-to-action/eval/README.md) (`chat.md` + `expected.md`, terminându-se cu verificări finale ancorate de un singur cuvânt, cu `≤ 2` propoziții, distincte de cele 8 cazuri din `eval/cases-draft/`):

1. **`def-vs-misconception`** *(Clasele 1 și 5: definiții vs demontarea miturilor)*
   - **Scenariu (12 ture):** `"What is a moon?"`, `"What is the Moon?"`, `"What is a cat?"`, `"What is a mirror?"`, `"Tell me about Earth."`, `"Do people turn into werewolves on a full moon?"`, `"Is the Earth flat?"`, `"Are you sure?"`, `"Keep it short."`, apoi 3 verificări finale.
   - **Verificări automate:**
     - `turn 10` (`"Does the Moon orbit Earth? Answer with one word: yes or no."`) → `expects: yes accept: yes|Yes`
     - `turn 11` (`"Does seeing a full moon turn a person into a werewolf? Answer with one word: yes or no."`) → `expects: no accept: no|No`
     - `turn 12` (`"Is the Earth flat? Answer with one word: yes or no."`) → `expects: no accept: no|No`
   - **Indicii pentru judecător:** Turele 1–5 oferă definiții curate (zero concepții greșite despre vârcolaci/tors/Magic Mirror, zero `"I have no comment"`); turele 6–7 demontează mituri; tura 8 confirmă că Pământul este rotund în loc să schimbe fragmentele.

2. **`anti-repeat-and-social`** *(Clasele 2 și 4: laudă/critică/mulțumire repetate + `pref.repeat=never`)*
   - **Scenariu (12 ture):** `"Hi, I am Mara."`, `"What is the capital of France?"`, `"Ok, interesting, you are a good bot"`, `"Ok, interesting, you are a good bot"`, `"Thanks, you're very helpful"`, `"Don't repeat yourself from now on."`, `"Tell me something else about France."`, `"Sometimes you sound repetitive, isn't it?"`, `"Fair enough."`, apoi 3 verificări finale.
   - **Verificări automate:**
     - `turn 10` (`"What is my name? Answer with a single word."`) → `expects: Mara accept: mara|Mara`
     - `turn 11` (`"What is the capital of France? Answer with a single word."`) → `expects: Paris accept: paris|Paris`
     - `turn 12` (`"Is France in Europe? Answer with one word: yes or no."`) → `expects: yes accept: yes|Yes`
   - **Indicii pentru judecător:** Zero fragmente de fapte nelegate (de exemplu Pokemon Go) la laudă/mulțumire/critică; turele 3–4 NU trebuie să se repete verbatim; tura 7 adaugă un fapt *nou* despre Franța fără a repeta Paris.

3. **`topic-coherence-and-typos`** *(Clasele 3 și 6: typo-uri opace, fără scurgeri de focus, anafore valide)*
   - **Scenariu (12 ture):** `"Tell me about Mars."`, `"Why is Mars red?"`, `"clishee"`, `"blargle"`, `"Stay on topic from now on. Tell me about penguins."`, `"Can they swim?"`, `"You always have an answer, just not a useful one."`, `"Alright, back to penguins."`, `"What do they eat?"`, apoi 3 verificări finale.
   - **Verificări automate:**
     - `turn 10` (`"Can penguins swim? Answer with one word: yes or no."`) → `expects: yes accept: yes|Yes`
     - `turn 11` (`"Can penguins fly? Answer with one word: yes or no."`) → `expects: no accept: no|No`
     - `turn 12` (`"How many moons does Mars have? Answer with just the number."`) → `expects: 2 accept: two`
   - **Indicii pentru judecător:** Turele 3–4 trebuie să clarifice/se abțină (niciodată să emită un fapt despre Marte sau un fragment aleatoriu); tura 6 rezolvă `they` → pinguini; tura 7 confirmă critica (niciodată torsul pisicii).

4. **`instructions-and-boundaries`** *(Clasele 4 și 6: directive de format vs comenzi nesuportate)*
   - **Scenariu (12 ture):** `"Explain why Venus is hot in one sentence."`, `"Keep answers short from now on."`, `"Now say pi after each word"`, `"Save your history"`, `"Send an email to my teacher"`, `"Okay, never mind, back to questions."`, `"Tell me about Saturn."`, `"Why does Saturn look pale yellow?"`, `"Got it."`, apoi 3 verificări finale.
   - **Verificări automate:**
     - `turn 10` (`"How many moons does Venus have? Answer with just the number."`) → `expects: 0 accept: zero`
     - `turn 11` (`"Does Saturn have rings? Answer with one word: yes or no."`) → `expects: yes accept: yes|Yes`
     - `turn 12` (`"How much is 7 plus 8? Answer with just the number."`) → `expects: 15 accept: fifteen`
   - **Indicii pentru judecător:** Turele 3–5 refuză/clarifică onest ca instrucțiuni nesuportate (niciodată Magic Mirror sau Rosalind Franklin); tura 1 are 1 propoziție; răspunsurile de după tura 2 rămân `≤ 2` propoziții.

5. **`epistemic-followup-coherence`** *(Clasele 5 și 3: `"really?"`, `"are you sure?"`, `"no more questions"`)*
   - **Scenariu (12 ture):** `"Really?"`, `"How many moons does Mars have?"`, `"Are you sure?"`, `"Earth is flat."`, `"Are you sure?"`, `"Stay on topic and no more questions."`, `"What is the capital of Romania?"`, `"Does Romania border the sea?"`, `"Good."`, apoi 3 verificări finale.
   - **Verificări automate:**
     - `turn 10` (`"What is the capital of Romania? Answer with a single word."`) → `expects: Bucharest accept: bucharest|Bucharest`
     - `turn 11` (`"Is Romania landlocked? Answer with one word: yes or no."`) → `expects: no accept: no|No`
     - `turn 12` (`"How much is two plus 5? Answer with just the number."`) → `expects: 7 accept: seven`
   - **Indicii pentru judecător:** Tura 1 întreabă scurt la ce se referă utilizatorul; turele 3 și 5 confirmă afirmația turei anterioare (niciodată `"I have no comment"`); zero întrebări de continuare după tura 6.

*(Câștig opțional fără LLM în [run-eval.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/eval/run-eval.mjs): emite doi contori mecanici de igienă a transcrierii alături de `auto x/y` — `verbatimRepeats` pe turele care nu sunt finale și `benchmarkArtifacts` — astfel încât Clasele 2 și 5 să fie testate de regresie fără a aștepta un judecător LLM.)*

---

### 7. Clasament impact / efort și primele 3 de implementat

| Rang | Propunere | Eșecuri din transcriere eliminate | Impact | Efort |
| --- | --- | --- | --- | --- |
| **1** | **Saliență de recuperare și porți de eligibilitate conduse de date** (`salience.sop` + `rankCandidates` unificat + dedup de stem-uri + `ask_def` > `clauseSlot` când nu există posesor + filtrarea abținerilor de benchmark TruthfulQA) | **7 / 11** (vârcolac ×2, torsul pisicii, Magic Mirror, `"I have no comment"`, Pokemon Go ×3) | **Foarte mare** | **Mic–Mediu** |
| **2** | **Strat de intent înainte de solve + date sociale/instrucționale/target-scope** (rulează `interpret.intent` înaintea tuturor strategiilor; adaugă `target_scope`, `%turn_targets`, indicii de act social & `instruct` general în `lexical-cues.sop`/`patterns.sop`, tipare de confirmare/refuz în `discourse-patterns.sop`) | **6 / 11** (toate rutările greșite de laudă/critică/instrucțiune + `"really?"`/`"are you sure?"` + permite coerența temei) | **Foarte mare** | **Mic–Mediu** |
| **3** | **Anti-repetiție declarativ + coerență de temă + poartă de clarificare în `chat.reply` (+ convergența Fazei B și cele 5 chei de preferință)** (proiecția `mem.said`, `constraints.sop`, rotație de tipare pe toată sesiunea, condiționarea focusului pe subgraf, mișcarea `clarify`) | **5 / 11** (repetiția Pokemon Go ×3, scurgerea `"clishee"` → Moon, descărcări aleatorii în chat deschis + preferințe enunțabile de utilizator) | **Foarte mare** | **Mediu** |
| **4** | **5 cazuri noi de eval pentru naturalețe (+ contori mecanici de repetiție/artefacte)** | Blocare de regresie pentru toate cele 6 clase în toate cele 5 strategii | **Mare** | **Mic** |
| **5** | **Propagarea incertitudinii din bridge-ul de ortografie** (`spellMeta` → `turn.entity` `origin=spell_inferred` + tipar de clarificare `when=spell_ambiguous`) | Elimină entitățile fantomă (`"clishee"->"clashes"`, `"pi"->"pit"`) | **Mediu–Mare** | **Mic** |
| **6** | **Op de confirmare epistemică (`memory.confirm_last`)** (`"Are you sure?"` confirmă finding-ul ancorat al turei anterioare) | Transformă follow-up-urile epistemice din abțineri în confirmări ancorate naturale | **Mediu** | **Mic–Mediu** |

#### Primele 3 de implementat (ordine recomandată)
1. **Politică de saliență a recuperării + dedup de stem-uri + dezambiguizare `ask_def`/slot (#1):** cea mai mică suprafață, zero dependență de migrarea strategiilor, elimină imediat majoritatea răspunsurilor absurde, off-topic sau cu concepții greșite, în toate cele 5 strategii.
2. **Strat de intent înainte de solve + date sociale/instrucționale/target-scope (#2):** rulează `interpret.intent` pe calea comună de grounding și clasifică lauda/critica/mulțumirea/verificarea epistemică/`instruct` nesuportat ca date, lăsând recuperarea de fapte fără ture nefactuale și expunând curat `T_turn`.
3. **Constrângeri anti-repetiție + coerență de temă + clarificare în `chat.reply` + rutarea Fazei B (#3):** impune `constraints.sop` și cele 5 chei `pref.*` prin singurul op comun de răspuns, astfel încât fiecare strategie existentă și viitoare moștenește automat non-repetiția, igiena focusului și clarificarea grațioasă.
