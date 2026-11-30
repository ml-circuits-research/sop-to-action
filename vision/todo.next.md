# `todo.next.md` — Audit Complet, Slăbiciuni Critice & Arhitectură Simbolică spre Nivel GPT-3

> **Obiectiv central:** Cum ducem `sop-to-action` — păstrând **zero LLM-uri neurale în buclă**, **100% date primare în `.sop`** (0 `.json` vocab), **zero regex-uri semantice** și **0 halucinații** — de la stadiul actual (**62.1%** total / **25.0%** *unseen held-out* în [`real-chat-eval.md`](real-chat-eval.md); **9.08/10** în [`strategy-comparison.md`](strategy-comparison.md)) la versatilitatea conversațională și cognitivă a unui model de clasă **GPT-3** (ba chiar peste GPT-3 la matematică exactă, logică demonstrabilă și abstinență onestă).

---

## 1. Ce înseamnă concret „Nivel GPT-3” pe Arhitectură Pur Simbolică?

| Dimensiune cognitivă | Unde este GPT-3 puternic | Unde este `sop-to-action` azi (măsurat) | Mecanismul simbolic care închide decalajul |
| --- | --- | --- | --- |
| **1. Înțelegerea textului lipit în prompt** (*Reading Comprehension*) | Răspunde pe orice paragraf nou lipit de utilizator. | **Lipsă.** Tratează întreg promptul ca o simplă interogare spre KB statică. | Strategie nouă **`prompt-comprehension`**: parsează textul dat cu `soplang-nlu` într-o micro-lume temporară `prompt.circuit` și interoghează/rezumă direct din el. |
| **2. Respectarea formatului & instrucțiunilor** (*Instruction Following*) | „Dă-mi 3 bullet-uri”, „tabel comparativ”, „în 2 fraze”, „pe înțelesul unui copil”. | **Minimal.** Ignoră constrângerile de formă, lungime și rol retoric (`DiscourseRealizer` are doar 134 linii liniare). | **`instruction-planner`**: extrage `turn.directive` (`task`, `count`, `format`, `length`, `audience`) din `syntax.*` și pilotează NLG-ul. |
| **3. Învățare *in-context* (în sesiune)** | Asimilează reguli/definiții inventate pe loc de utilizator și le aplică. | **Parțial.** [`logic-solvers.mjs`](../src/rewriters/logic-solvers.mjs) ține un `logicKB` izolat pe regex-uri înguste, separat de Prolog/Horn și de memorie. | **`episodic-prolog`**: compilează orice afirmație declarativă din `syntax.*` în fapte și reguli `horn.rule` pe overlay-ul de sesiune (`session.episodicCircuit`). |
| **4. Dialog multi-turn coerent** | Rezolvă elipse („și al doilea?”, „de ce?”, „nu la asta mă refeream”). | **Slăbuț.** `session.focus` + `deliveredSentences` anti-repetiție; fără `pending_offer` sau corecție explicită. | **`qud-dialogue`**: stivă *Question Under Discussion* (`dialogue.state`), `turn.result_set` interogabil ulterior și protocol de *conversational repair*. |
| **5. Dezambiguizare (WSD) & roluri** | Distinge din context `Mercury` (metal vs. planetă) sau `apple` (companie vs. fruct). | **Slab.** La *"fish ... lowest levels of mercury"* a răspuns despre **planeta Mercur** (*craters, like the Moon*). | **`vsa-associative`** + restricții selecționale (`w.reader.en.frames`) + mască strictă pe entități compuse (`World War I`). |
| **6. Bun-simț fizic, biologic & cauzal** | Știe că balenele respiră aer chiar dacă trăiesc în apă, că gheața se topește etc. | **Incomplet.** Din cele `62` de lumi ale `sop-knowledge-worlds`, încarcă doar `15` și ignoră `k.kinds`, `k.objects`, `k.expect`. | **`commonsense-world`**: activează lumile ignorate + moștenire non-monotonică cu excepții și axiome fizice/biologice. |
| **7. Compunere creativă & analogii** | Eseuri, analogii structurale, conectare naturală între domenii îndepărtate. | **Șablonard.** `opTransformCompose` are o listă hardcodată `nocturnal` + 1 șablon fix în [`transforms.mjs`](../src/rewriters/transforms.mjs). | **`analogy-composer`**: mapare structurală pe grafuri + procedurile declarative din `k.procedures/shards/compose.sop` (`5` genuri). |
| **8. Probleme de logică & matematică** | Uneori greșește aritmetică/CRT (*bat & ball*), dar înțelege formulări libere diverse. | **80.0%** logică / **95.0%** utilitare, dar pe șabloane regex `.match()` fragile la parafrazări. | **`smt-constraint`**: traduce direct arborii `syntax.*` în variabile/ecuații CSP (`csp.var`, `csp.eq`, `csp.alldiff`) + demonstrator verificabil. |
| **9. Acoperire cultură & *unseen* Q&A** | Recall vast din pretraining pe formulări foarte variate. | **25.0%** pe *unseen held-out* (`Dolly-15k`) din `317` teme cultură + `2.574` carduri Q&A opace. | Compilator offline `spacy -> triplete .sop` (`50k–150k` entități) + regăsire hibridă VSA + FTS5 în [`sqlite-store.mjs`](../src/storage/sqlite-store.mjs). |
| **10. Onestitate epistemică (Anti-halucinație)** | GPT-3 inventează plauzibil citate și fapte false când nu știe. | **Punct forte (84.2% honest/safe)**, dar mai scapă tangente (*Iliada* la *study effectively*). | **`meta-router`** + scor calibrat de încredere epistemică: **peste GPT-3** la zero halucinații și trasabilitate `💭`. |

---

## 2. Audit Tehnic Complet — Toate Slăbiciunile Reale din Codul Actual

1. **Ocolirea circuitului `syntax.*` prin regex-uri `.match()` și `.split()` în solvere noi:**
   * [`test/core.test.mjs`](../test/core.test.mjs#L179) verifică doar absența stringului `.test(`. În realitate, [`src/rewriters/logic-solvers.mjs`](../src/rewriters/logic-solvers.mjs) (și părți din [`utility-solvers.mjs`](../src/rewriters/utility-solvers.mjs)) parsează textul brut cu `.match(/^(?:all|every).../i)`, ocolind `soplang-nlu`. Orice formulare ușor schimbată (*"Every mammal, without exception, possesses lungs"*) scapă solverului.
2. **NLU cu o singură citire și fără graf multi-propoziție ([`src/nlu/reader.mjs`](../src/nlu/reader.mjs)):**
   * Citește doar `res.candidates?.[0]?.sop` pe strategia `spacy` (**86.8%** Official GOAL), deși `soplang-nlu` oferă deja dual-reading **`spacy+rvss`** (**90.5%** Official GOAL — scade eroarea sintactică de la `13.2%` la `3.3%`).
   * Nu segmentează un mesaj lung în noduri de discurs (`@s1`, `@s2`, ..., `@sk`) cu legare de coreferințe între propoziții.
3. **47 din 62 de lumi din `sop-knowledge-worlds` sunt ignorate în [`src/storage/sop-discovery.mjs`](../src/storage/sop-discovery.mjs#L19-L35):**
   * `CONVERSATIONAL_WORLDS` încarcă doar 15 lumi, lăsând nefolosite resurse `.sop` masive aflate deja pe disc:
     - `k.kinds` (`1.303` cuvinte / `87%` acoperire hiperonime), `k.objects` (`1.219` lucruri uzuale / `81%`), `k.expect` (`291` modele de cantități numite, scări `tiny..huge`, părți așteptate),
     - `k.procedures/shards/compose.sop` (`story`, `presentation`, `essay`, `scientific article`, `report`), `k.genres`, `k.story`, `w.document`,
     - `k.units`, `k.time`, `k.body`, `k.wearables`, `k.interest`, `k.values`, `w.dialogue`, `w.lang.en`, `w.reader.en.frames`, `w.person`, `w.preferences`.
4. **Compunere & NLG șablonard ([`src/rewriters/transforms.mjs`](../src/rewriters/transforms.mjs), [`src/realize/realizer.mjs`](../src/realize/realizer.mjs)):**
   * `opTransformCompose` are o listă hardcodată `nocturnal = ['owl', 'firefly', 'star', 'comet', 'Moon']` și un șablon unic generic pentru orice alte subiecte.
   * `DiscourseRealizer` (`134` linii) concatenează șiruri pre-scrise fără agregare, pronominalizare (`he/she/it/they`) sau structurare (liste, pași, tabele).
5. **Carduri `k.practical.qa` opace (`2.574` fire) + potrivire IDF fără prag semantic:**
   * Cunoașterea din [`worlds/practical/`](../worlds/practical/) stă blocată în perechi `question -> answer` care nu se pot combina între ele (ex. *"Can whales and dolphins breathe underwater?"* nu poate uni `whale ⊆ mammal` + `mammal => air breathing`).
   * Când `matchPracticalQa` găsește un overlap lexical accidental, poate servi o tangentă (ex. *The Iliad* la *"How can I study more effectively?"*).
6. **Lipsa WSD-ului, a mascării entităților compuse și a anaforei posesive ([`src/rewriters/assimilate.mjs`](../src/rewriters/assimilate.mjs)):**
   * Entitățile compuse (`World War I`) nu maschează sub-tokenii (`world -> Earth`, `war`), iar substantivele de context (`fish`, `levels`, `type`) sunt ridicate pe picior de egalitate cu entitatea-țintă (`mercury`).
   * Anaforele posesive (`What was his most notable work?` în `D01` Tura 2 din [`strategy-comparison.md`](strategy-comparison.md)) ratează ținta (`Mona Lisa`) pe toate cele 4 strategii.
7. **Lipsa Stării de Dialog (`QUD`), a *Instruction Following* și a *Reading Comprehension*.**

---

## 3. Propuneri Concrete pe Cele 4 Strategii Existente

| Strategie | Scor actual | Propuneri prioritare (`TODO`) |
| --- | :---: | --- |
| **`decision-table`** | `7.77/10` | - [ ] Eliminarea clișeelor din [`worlds/discourse-patterns.sop`](../worlds/discourse-patterns.sop) și veto prin `session.usedOpeners`.<br>- [ ] Condiționarea `ask_followup` exclusiv pe ture deschise / `pending_offer`.<br>- [ ] Unificare pe tip (`type=?t`) și sortare după specificitate în [`decision-tables.sop`](../worlds/decision-tables.sop) pentru replanificare multi-pas (`meta.replan`). |
| **`beam-kernel`** | `8.88/10` | - [ ] Beam search pe 3 niveluri `[plan -> structură retorică -> realizare de suprafață]` peste `Circuit.withOverlay` + `contentHash`.<br>- [ ] Penalizare în scorer-ul lexicografic pentru vecinii de graf care nu au nicio legătură semantică cu `turn.question`.<br>- [ ] Extinderea `ConstraintVerifier` împotriva lipirii scuzelor `missing_attribute` lângă fapte irelevante. |
| **`horn-regression`** | `8.05/10` | - [ ] Motor SLD complet cu legare de variabile multi-literale și negație stratificată (`not` controlat) verificată prin [`proof-checker.mjs`](../src/core/proof-checker.mjs).<br>- [ ] Mod dual: `clean_prose` (răspuns fluent) + `proof_audit` (arătarea lanțului verificat în `💭` sau la `/proof`).<br>- [ ] Popularea [`worlds/horn-rules.sop`](../worlds/horn-rules.sop) cu reguli de biologie, fizică cotidiană și cauzalitate. |
| **`guided-synthesis`** *(default)* | `9.08/10` | - [x] Repararea anaforei posesive (`his/her/its + slot`) în [`assimilate.mjs`](../src/rewriters/assimilate.mjs) + proiecție curată în `query.solve`.<br>- [x] Prag de încredere pe `matchPracticalQa` & abstinență calibrată (eliminat tangenta *Iliada* la *study effectively*).<br>- [x] Integrarea WSD-ului contextual (`worlds/wsd-senses.sop`) înainte de `activateTwoStageSubgraph`.<br>- [ ] Predarea realizării finale către noul `SurfaceRealizer` compozițional. |

---

## 4. Cele 9 Strategii / Motoare Noi Necesare pentru Nivel GPT-3

```mermaid
flowchart TD
    IN["Mesaj Utilizator (1..N propozitii / paragraf)"] --> SPL["Sentence-Graph Splitter + Multi-NLU (spacy + rvss 90.5%)"]
    SPL --> ASS["Assimilate: Span Mask + WSD (VSA + Frames) + QUD State"]
    ASS --> MR["meta-router (Declarativ .sop + Scor Epistemic)"]
    MR --> S1["qud-dialogue (Elipse, ResultSet, Repair)"]
    MR --> S2["prompt-comprehension (Reader pe Text Nou)"]
    MR --> S3["instruction-planner (Task, Format, Lungime, Ton)"]
    MR --> S4["episodic-prolog (Invatare Fapte/Reguli in Sesiune)"]
    MR --> S5["smt-constraint (CSP, Algebra, Timp, Logic Grids)"]
    MR --> S6["commonsense-world (k.kinds/expect/objects + Exceptii)"]
    MR --> S7["vsa-associative (Recall Semantic + Analogii)"]
    MR --> S8["analogy-composer (SME + k.procedures/compose.sop)"]
    S1 & S2 & S3 & S4 & S5 & S6 & S7 & S8 --> VER["proof-checker + Honest Confidence Gate"]
    VER --> NLG["Compositional Surface Realizer (RST + Pronume + Markdown) -> '💭' + 'Bot:'"]
```

1. **`qud-dialogue` & `episodic-qud` *(implementate parțial în [`src/strategies/episodic-qud.mjs`](../src/strategies/episodic-qud.mjs) + [`src/rewriters/episodic-qud.mjs`](../src/rewriters/episodic-qud.mjs))*:**
   - [x] Rezolvarea itemilor ordinali peste `session.qud.lastResultSet` (*"care e primul?"* după o listă de 5 orașe din Texas) și corecție conversațională WSD (*"No, I meant the chemical element"* -> invalidare sens + re-evaluare automată).
   - [ ] Wire complet `dialogue.state` pe Blackboard pentru `pending_offer` și filtrare arbitrară multi-atribut pe `turn.result_set`.
2. **`prompt-comprehension` (*Fereastră Dinamică de Context / Reading Comprehension — integrată în `episodic-qud` & `guided-synthesis`*):**
   - [x] Când utilizatorul introduce mai multe propoziții narative, `parseDiscourse()` din [`src/nlu/reader.mjs`](../src/nlu/reader.mjs) construiește fapte episodice (`from/to/in/purpose/attr`) și răspunde la întrebări directe & coreferențiale pe pasajul dat.
   - [ ] Extindere pentru coreferințe complexe pe pasaje lungi (> 10 propoziții) și rezumate extractive pe paragrafe arbitrare.
3. **`instruction-planner` (*Controler de Sarcină, Format & Stil*):**
   - [ ] Extrage directivele meta din `syntax.*` (`turn.directive`: `explain|compare|list|steps|table|pros_cons|summarize|eli5`, `item_count`, `max_sentences`, `tone`) fără regex-uri pe string.
   - [ ] Constrânge bugetul de pași din planificator și șablonul de ieșire al `SurfaceRealizer`-ului (liste numerotate, bullet-uri, tabel Markdown, rezumat în 1 frază).
4. **`episodic-prolog` (*Asimilare In-Session + Prolog SLD Complet*):** *(inspirat din `prolog-formaliser`)*
   - [x] Baza asimilării live din `syntax.*`: reguli universale și fapte multi-rol predate de utilizator (`"Every server in red-zone requires 2FA"`, `"Billing-API is in red-zone, and 2FA prevents phishing"`) cu propagare înainte verificată de `proof-checker.mjs` + comenzi `/facts` și `/forget`.
   - [ ] Unificare SLD completă cu backtracking multi-literale și salvare opțională `/save-memory` spre `worlds/user-episodic.sop`.
5. **`smt-constraint` (*Solver General de Constrângeri & Probleme de Cuvinte*):** *(inspirat din `z3-formaliser`)*
   - [ ] Traduce direct din arborii `syntax.*` (eliminând `.match()`-urile din `logic-solvers.mjs`) sisteme de ecuații liniare, comparații tranzitive, orare, relații temporale și puzzle-uri tip Zebra în `csp.var`, `csp.eq`, `csp.alldiff`.
   - [ ] Rezolvator CSP (arc consistency + backtracking + eliminare gaussiană exactă pe fracții) care emite `proof.witness` (pașii algebrici sau `UNSAT core`) afișabil în `💭` și `Bot:`.
6. **`vsa-associative` (*Hipervectori Semantici & WSD pe Coerență*):** *(inspirat din `vsa-semantic-space` & `vss-vs-bert`)*
   - [ ] Hipervectori determiniști (*role-filler bindings*) pentru noduri și relații `.sop`, indexați efemer în `.cache/sop-store.sqlite`.
   - [ ] **WSD simbolic:** combină restricțiile selecționale ale verbelor (`w.reader.en.frames`) cu similaritatea VSA față de restul propoziției (`mercury + fish` $\rightarrow$ element chimic; `apple + sell` $\rightarrow$ companie).
   - [ ] Recall hibrid **VSA + FTS5** pe top-$k$ subgrafuri pentru a rezolva parafrazările din `unseen_heldout` fără să lase halucinații (verdictul final rămâne verificat simbolic).
7. **`commonsense-world` (*Fizică Naivă, Taxonomii & Moștenire cu Excepții*):**
   - [ ] Activarea imediată a `k.kinds`, `k.objects`, `k.expect`, `k.units`, `k.time`, `k.body` din `sop-knowledge-worlds`.
   - [ ] Moștenire ierarhică non-monotonică cu prioritizare după specificitate (`dolphin ⊆ mammal`, dar excepție `habitat=water`) și reguli de bun-simț cauzal/material (toxicitate, flotabilitate, stări de agregare, conținut/conținător).
8. **`analogy-composer` (*Aliniere Structurală & Compoziție Procedurală*):**
   - [ ] Înlocuiește `transforms.mjs` (inclusiv lista hardcodată `nocturnal`) cu **Structure-Mapping (SME)** peste subgrafuri `.sop` pentru analogii autentice (*„Prin ce se aseamănă sistemul solar cu un atom?”*).
   - [ ] Execută schemele procedurale din `k.procedures/shards/compose.sop` + `k.genres` + `w.document` pentru a redacta **eseuri, rapoarte, prezentări, povești sau articole structurate** din fapte verificate.
9. **`meta-router` (*Executiv Simbolic & Monitor Metacognitiv*):**
   - [ ] Router declarativ în `.sop` care inspectează trăsăturile circuitului și rulează/compune strategiile potrivite (ex. `prompt-comprehension -> smt-constraint -> instruction-planner`).
   - [ ] Calibrează scorul de încredere epistemică: decide între răspuns ferm, demonstrație pas-cu-pas, întrebare scurtă de clarificare (în caz de ambiguitate reală) sau abstinență onestă fără umplutură irelevantă.

---

## 5. Evoluția NLU, Datelor `.sop`, Stocării & NLG-ului Compozițional

* **Multi-NLU & Zero Regexuri (`src/nlu/reader.mjs`, `src/rewriters/`):**
  - [x] Splitter de discurs multi-propoziție fără regex-uri (`splitSentencesClean` + `parseDiscourse` în [`src/nlu/reader.mjs`](../src/nlu/reader.mjs)).
  - [ ] Comutare implicită pe **`spacy+rvss`** (**90.5%** Official GOAL) + extinderea testului din [`test/core.test.mjs`](../test/core.test.mjs) să interzică și `.match(` / `.replaceAll` regex pe text brut în `src/rewriters/`.
  - [x] **Span masking complet** pe entități compuse (`World War I` în [`assimilate.mjs`](../src/rewriters/assimilate.mjs)) + prioritate pe `primary_target` WSD; [ ] alegere generalizată pe tot arborele `syntax.relation`.
* **Compilator Offline `spacy -> .sop` Atomice (`src/ingest/wiki-spacy-to-sop.mjs`):**
  - [ ] Descompunerea cardurilor `k.practical.qa` (`2.574`) + import determinist din **SimpleWiki + Wikidata + ConceptNet** (`50.000–150.000` entități) în triplete compozabile (`is_a`, `capable_of`, `used_for`, `made_of`, `causes`, `located_in`, `has_property`), validate strict prin `SchemaValidator`.
* **Stocare pur `.sop` (`memory`, `sqlite`, plus `layered-session`):**
  - [ ] **`memory` ([`memory-store.mjs`](../src/storage/memory-store.mjs)):** hidratare leneșă pe shard-uri pentru pornire `< 1s` și la `50k+` entități.
  - [ ] **`sqlite` ([`sqlite-store.mjs`](../src/storage/sqlite-store.mjs)):** tabele derivate efemere (gitignored, SHA-256 sync) `edges(src, rel, dst)`, `taxonomy_closure` și `vsa_signatures` pentru parcurgeri 2–3 hop sub `3 ms`.
  - [ ] **`layered-session`:** separă corpusul static read-only de `worlds/user-episodic.sop` (preferințe, fapte predate în chat, corecții).
* **NLG Compozițional ([`src/realize/realizer.mjs`](../src/realize/realizer.mjs)):**
  - [ ] Înlocuirea concatenării de șiruri cu: `Plan Retoric (Nucleu + Satelit)` $\rightarrow$ `Agregare sintactică` $\rightarrow$ `Pronominalizare` $\rightarrow$ `Formatare (frază / listă / tabel)` $\rightarrow$ `Round-trip check`.

---

## 6. Benchmark Nou „GPT-3 Symbolic Parity” (`eval:gpt3-bench`) & Faze de Execuție

### Noul Benchmark Multi-Axă (`npm run eval:gpt3bench`)
În completarea [`eval:realchat`](../eval/eval-real-chat.mjs) și [`eval:dialogues`](../eval/run-simulated-dialogues.mjs), introducem o evaluare pe **7 axe reale**:
1. *Reading Comprehension* pe paragrafe nevăzute (stile SQuAD/RACE scurte)
2. *Instruction & Format Following* (număr exact de itemi, tabele, rezumate scurte, ton)
3. *In-Session Episodic Teaching* (reguli și fapte predate pe 2–4 ture + interogare finală)
4. *Multi-Turn QUD & Repair* (follow-up eliptic, selecție din listă, corecție *"nu X, ci Y"*)
5. *Symbolic Math & Logic-Grid* (GSM8K-lite, sisteme liniare, ordonări, erori logice)
6. *Commonsense & WSD Disambiguation* (perechi adversariale de polisemie: `mercury`, `apple`, `python`, `ice`, `bat`, `bank`)
7. *Open-Domain Unseen + TruthfulQA* (inclusiv rata reală de halucinație — țintă **`< 2%`**).

### Faze & Ținte Măsurabile
| Fază | Conținut cheie | `eval:realchat` Total | `unseen_heldout` | Logică & Math | Confuzii WSD / Halucinații |
| --- | --- | ---: | ---: | ---: | ---: |
| **Baseline inițial (`a9598e1`)** | 4 strategii + 15 lumi + `317` cultură + `2.574` Q&A | **62.1%** | **25.0%** | **80.0%** | Prezent (`mercury`, `Iliada`) |
| **Snapshot curent (Implementat azi)** | `5` strategii (`+episodic-qud`) + `k.kinds` (`16` lumi) + [`worlds/wsd-senses.sop`](../worlds/wsd-senses.sop) + span masking + predare live & QUD | **66.3%** | **40.0%** *(+15 pp)* | **80.0%** | **89.5%** safe *(0 `mercury`/`Iliada`/`World War I`)* |
| **Faza 1 — Rest `P0` (pe mâine)** | `k.expect`/`k.objects`, `spacy+rvss`, selecție sintactică pe `syntax.relation`, `qud-dialogue` complet | `74–78%` | `45%` | `85%` | **`< 3%`** |
| **Faza 2 — Raționament Dinamic (`P1`)** | `episodic-prolog`, `smt-constraint` (fără regex), `prompt-comprehension`, `edges` în SQLite | `80–84%` | `45%` | **`95%+`** | **`< 2%`** |
| **Faza 3 — Scară & VSA (`P2`)** | `wiki-spacy-to-sop.mjs` (`50k+` concepte atomice), `vsa-associative` + FTS5, `commonsense-world` complet | `86–90%` | **`60–68%`** | **`95%+`** | **`< 1%`** |
| **Faza 4 — Nivel GPT-3 Simbolic (`P3`)** | `instruction-planner`, `analogy-composer` (SME + `k.procedures/compose.sop`), `meta-router`, NLG compozițional | **`90%+`** | **`70%+`** | **`96%+`** | **`< 1%`** *(sub GPT-3 la halucinații)* |
