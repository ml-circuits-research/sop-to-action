# `sop-to-action` v2 — Plan de Îmbunătățire, Fuziune Arhitecturală și Scalare Zero-LLM a Cunoașterii

> **Document de arhitectură și roadmap (2026-11-30).** Documentează stadiul verificat la commitul [`749d79c`](../test/core.test.mjs) (`sop-to-action`) și [`744e625`](../../symbolic-spell/test/spell.test.mjs) (`symbolic-spell`), analiza celor două arhive din [`vision/`](./) ([`sop-kernel-v0.3 (2).zip`](sop-kernel-v0.3%20(2).zip) și [`SOP_Lang_v2.download`](SOP_Lang_v2.download)), arhitectura țintă unificată și pipeline-ul automat de ingestie enciclopedică fără LLM.

## Cuprins

1. [Stadiul Actual & Diagnosticul Onest (`749d79c` / `744e625`)](#1-stadiul-actual--diagnosticul-onest-749d79c--744e625)
2. [Analiza Arhivelor din `vision/` — Ce Am Înțeles și Ce Preluăm](#2-analiza-arhivelor-din-vision--ce-am-%C3%AEn%C8%9Beles-%C8%99i-ce-prelu%C4%83m)
3. [Arhitectura Unificată `sop-to-action` v2 (Tabele de Decizie cu Wildcards + Microkernel pe 6 Porturi)](#3-arhitectura-unificat%C4%83-sop-to-action-v2-tabele-de-decizie-cu-wildcards--microkernel-pe-6-porturi)
4. [Pipeline-ul Automat de Cunoaștere Generală Zero-LLM (`src/ingest/`)](#4-pipeline-ul-automat-de-cunoa%C8%99tere-general%C4%83-zero-llm-srcingest)
5. [Roadmap de Implementare pe 5 Faze & Structura Propuse](#5-roadmap-de-implementare-pe-5-faze--structura-propuse)

---

## 1. Stadiul Actual & Diagnosticul Onest (`749d79c` / `744e625`)

### 1.1 Ce funcționează și este verificat astăzi

| Componentă | Status real verificat | Detalii cheie |
| --- | --- | --- |
| **Corectitudine sintactică & scheme închise** | **Activă (`21/21` ture valide)** | [schemas/](../schemas/) (`w.s2a.dt`, `w.s2a.blackboard`, `w.s2a.casual`) cu `closed=true prefix=true strict=true` + [schema-validator.mjs](../src/core/schema-validator.mjs) verificat împotriva `sopworld.mjs`. |
| **Fără regex-uri semantice** | **Curățat (`3ab7f6c`)** | `0` apeluri `.test(` în `rewriters/`, `features/`, `strategies/`, `realize/`. Împământarea lexicală rulează prin [`worlds/lexical-cues.sop`](../worlds/lexical-cues.sop) + `g_bind` (`lex.bind` -> `lex.cue`) + [`worlds/decision-tables.sop`](../worlds/decision-tables.sop). |
| **`symbolic-spell` (`744e625`)** | **`8/8` teste trecute** | **100% dinamic, zero cuvinte hardcodate:** [kb-vocab.mjs](../../symbolic-spell/src/kb-vocab.mjs) scanează dinamic `vocab-kinds.json` pentru `k.space.body`, `k.geo.country`, `k.geo.continent` (`270` entități `>=4` litere) astfel încât [tokenize.mjs](../../symbolic-spell/src/tokenize.mjs) să nu mai scutească typo-urile capitalizate (`Veuns`, `Romnaia`), lăsând neatinse numele de persoane (`Mihai`, `Ana`, `name Mian`, `EGS`). |
| **Fix `USA` / `Romania` / `k.words` (`749d79c`)** | **`9/9` teste unitare, `21/21` ture simulate** | Rezolvat prin încărcarea aliasurilor `core.word ... of=k.geo.country.name`, codurilor `code=USA`, rangului ontologic (`country > river`), prioritizării definiției pe `ask_def` și deblocării `k.words` (`pos=noun n=1`). |
| **CLI interactiv** | **Activ (`npm run chat`)** | [demo-chat/cli.mjs](../demo-chat/cli.mjs) + [spell-bridge.mjs](../demo-chat/spell-bridge.mjs) afișează corecțiile `symbolic-spell` și trece doar textul curățat spre `soplang-nlu` (`spacy`). |

### 1.2 De ce a dat greș inițial `What is USA?` / `What is Romania?` și cele 3 asperități rămase

* **Cauza bug-ului `"What is USA?" -> "Usa is in Europe. The country of Usa is Russia"`:** în [`k.geo/shards/europe.sop`](../../sop-knowledge-worlds/docs/worlds/k.geo/shards/europe.sop) există râul **Usa** din Rusia europeană (`@k.geo.river.Usa.europe name=Usa continent=Europe country=Russia`), în timp ce SUA este `@k.geo.country.USA name="United States" code=USA`, cu aliasul `usa -> "United States"` stocat separat în [`psys2-countries.sop`](../../sop-knowledge-worlds/docs/worlds/k.geo/shards/psys2-countries.sop) (`core.word text=usa text=america means="United States" of=k.geo.country.name`). Deoarece [`catalog.mjs`](../src/knowledge/catalog.mjs) ignora firele `core.word` cu `of=*.name`, ignora `code=` și nu avea rang ontologic (`k.geo.country` > `k.geo.river`), `"USA"` a aterizat pe râul din Rusia.
* **Cauza răspunsului sec la `"What is Romania?"`:** [`solvers.mjs`](../src/rewriters/solvers.mjs) sorta faptele pe `ask_def` strict după scorul de „surpriză” și ignora `k.words`. Acum `What is Romania?`, `What is USA?`, `What is democracy?` și `What is a cat?` răspund coerent cu definiția + capitala/continentul.
* **Cele 3 mici asperități observate transparent după activarea `k.words` (de rezolvat în Faza 1):**
  1. La întrebări cu subiect compus (*"What is the melting point of a guitar?"*), substantivul `"melting"` din `k.words` este legat separat ca dependent și produce un extra-enunț (*"melting point of melting"*).
  2. `k.attributes/shards/usage` expune slotul brut `age=adult` pe entități inanimate (`coffee` -> *"the age of coffee is adult"*).
  3. Relația `used_by=musician` pe `guitar` cade pe șablonul generic *"the used by of guitar is musician"* în loc de o realizare naturală (*"used by musicians"*).

### 1.3 Inventarul real al cunoașterii generale din `sop-knowledge-worlds`

Din **`426.745` fire** răspândite în **43 lumi / 1.277 shard-uri**:
* **`315.463` fire (`74%`) sunt geometrie de desen SVG** (`k.objects` = `303.754`, `k.faces` = `11.709`) — **nu** cunoaștere conversațională.
* Cunoașterea lexicală și enciclopedică utilizabilă numără doar **`~80.000` fire** (`42.931` în `k.words`, `16.376` în `k.kinds`, `10.620` în `k.attributes`, `6.675` în `k.geo`, `730` în `k.animals`, `360` în `k.food`, `88` în `k.space`).
* **Goluri structurale:** aproape zero istorie, biografii, știință cauzală (fizică/biologie/chimie explicată), invenții, tehnologie, artă sau curiozități culturale. În plus, încărcarea în RAM la pornire nu va mai scala când trecem de la `~40k` la `500k–2M` fapte.

---

## 2. Analiza Arhivelor din `vision/` — Ce Am Înțeles și Ce Preluăm

### 2.1 [`sop-kernel-v0.3 (2).zip`](sop-kernel-v0.3%20(2).zip) — Microkernel Node.js `.mjs` (zero dependențe npm)

Arhiva implementează un microkernel (`~90 LOC` în `SOPKernel`) complet agnostic la domeniu și schemă, **în același stack cu noi** (JavaScript ESM pur, fără `npm install`). Pe mașina gazdă rulează **`Node v22.23.2`**, ceea ce activează nativ modulul **`node:sqlite`** folosit de `SQLiteWireStore`.

#### Ce mecanisme concrete preluăm din `sop-kernel-v0.3`:

1. **`WireStore` cu `SQLiteWireStore` (`node:sqlite` + FTS5) și `TwoStageGraphActivator`:**
   * Persistă firele în SQLite cu index lexical FTS5, index `(k, v)` și index de muchii `$id`. În `eval/sandbox-eval-report.json` (oglindă algoritmică SQLite+FTS5), la `20.035` fire baza de cunoaștere, activarea extrage un subgraf constant de `36` fire în **`1.73 ms`** și rezolvă problema în **`0.86 ms`**.
   * **Anti-explozie pe noduri-hub:** *Stage A (Entity Spreading)* extinde pe N hop-uri din intrare, dar **sare peste valorile cu grad > `fanoutCap`** (previne tragerea a mii de fapte când un turn atinge un hub ca `Europe`, `mammal` sau `public`), iar *Stage B (Rule-Demand Capability Pull)* aduce țintit tipurile de capabilități cu cardinalitate mică cerute de clauzele `match` ale regulilor active.
2. **`CircuitIR` imutabil SSA (`withOverlay` Copy-on-Write + SHA-256 `contentHash`):**
   * Nu mută niciodată circuitul de bază: fiecare ramură de rescriere creează un overlay ușor (`withOverlay(addedWires, newlyRefinedIds, traceSteps)`), detectează cicluri în DAG, calculează nivelele topologice și deduplică stări echivalente prin `contentHash()`.
3. **`CompilerPass` (`CircuitIR[] -> CircuitIR[]`) cu `BeamRewritePass` (`refines=$id`) și `type=?t`:**
   * Regulile coboară ierarhic fire abstracte (`syn_*`, `goal_*`, `turn.question`) în sub-DAG-uri concrete marcate prin `refines=$id`, păstrând mai multe planuri candidate în paralel (*Beam Search*) și tăind devreme ramurile care încalcă constrângeri (`earlyRejected`).
   * **Unificarea pe tip (`type=?t`)** permite reguli și constrângeri 100% generice (ex.: blocarea automată a unei familii de acțiuni sau a unui tool eșuat în sesiune fără a hardcoda numele lui).
   * **`ExternalCliPass`** oferă interfața standardizată `encode`/`decode` cu timeout pentru solvere externe (Clingo, SWI-Prolog, Z3, egglog) fără a cupla kernelul de ele.
4. **`ConstraintVerifier` cu *Lowering Completeness Guard*:**
   * Verifică invarianții duri, aciclicitatea DAG, validitatea de schemă și **interzice explicit terminarea cu fire abstracte nerafinate** (`unlowered_abstract_wire: @id (type)`), prevenind răspunsurile/planurile goale sau trunchiate tăcut.
5. **`LexicographicSelector` stratificat (`[session, user, policy, default, -execCount]`):**
   * Orice preferință de sesiune (`layer=session`) bate determinist orice politică implicită (`layer=default`), eliminând reglajele fragile cu ponderi scalare între diversitate, lungime, stil și preferințe explicit exprimate de utilizator.
6. **`TopologicalDagExecutor` cu replanificare dinamică pe overlay:**
   * Execută în paralel nivelele topologice independente (`Promise.all`); la eșec emite `@fail exec_failed` peste circuitul **pre-rafinat** și recompilează automat o rută alternativă.
   * Include deja adaptoare mecanice de ingestie (`framenet-to-sop.mjs`, `openapi-to-sop.mjs`) care arată șablonul curat pentru `src/ingest/`.

> **Punct critic de reconciliere sintactică:** `sop-kernel-v0.3` folosește `params` cu **o singură valoare pe cheie** (`{ k: v }`) și meta-fire plate (`rule`, `match`, `forbid`, `emit`), în timp ce `sop-knowledge-worlds`, `soplang-nlu` și `sop-to-action` respectă **SOP Lang v1.1 multi-valoare** (`text=usa text=america`, `steps=$s1 steps=$s2`, `core.type`/`core.slot`). Vom păstra parserul și schemele închise **SOP Lang v1.1 multi-valoare**, portând peste ele exact arhitectura cu 6 porturi, `withOverlay`, `fanoutCap` și `SQLiteWireStore`.

---

### 2.2 [`SOP_Lang_v2.download`](SOP_Lang_v2.download) — `SOP Refinement Lab 0.2` (Python `soplab`, 580 teste)

Este un laborator formal de verificare și comparație empirică între strategii simbolice. Ne oferă **4 garanții metodologice și empirice** pe care nu mai trebuie să le redescoperim prin încercări:

1. **Lumile `.sop` rămân 100% declarative — strategiile stau în host (`StrategyConfig`):**
   * Validat în **`72/72`** rulări de integrare fără niciun fir `strategy` în lumile SOP; identitatea strategiei alese apare doar în metadata de audit. Tabelele noastre de decizie și regulile rămân declarativ-pure, iar alegerea motorului (`decision-table`, `beam-rewrite`, `prolog`, `clingo`) se configurează în host.
2. **Rezultate empirice din `RESULTS_RO.md` care ghidează selecția strategiilor:**
   * **Uniform-cost > A\* (`h-max`)** pe 9/9 probleme PDDL publice (`1.809 ms` vs `3.232 ms` mediană; `345.169 ms` vs `1.322.160 ms` pe `gripper/task03`, 23 pași), păstrând optimalitatea certificată. Concluzie: nu complicăm planner-ul conversațional cu euristici grele înainte de a măsura.
   * **Regresia scopurilor (`G+`, `G-`)** este foarte rapidă pe obligații țintite (`0.066 ms` mediană pe sintetic) și propagă `forbidden` la fiecare predecesor (astfel încât un plan nu poate ascunde o încălcare temporară a unui invariant printr-o ștergere ulterioară), dar depășește bugetul pe spații largi (`2/9` pe PDDL). Excelentă pentru verificări scurte de precondiții în dialog/acțiuni, nu ca motor unic.
   * **SMT/Z3** plătește un cost fix de `~154–283 ms` doar pentru pornire/encodare (față de `1–15 ms` enumerarea finită pe 8–12 sarcini), iar **portofoliile cu împărțire de buget** (`portfolio_first`/`portfolio_best`) au eșuat pe `gripper/task03` unde strategiile individuale au reușit. Concluzie: păstrăm `Z3` strict ca pasă opțională `ExternalCliPass` pentru probleme grele de constrângeri, nu în bucla conversațională de bază.
3. **Verificator independent (`proof_checker`) + semantică Open-World (`ENTAILED` / `UNKNOWN` / `INCOMPLETE`):**
   * Orice fapt derivat în raționamente multi-pas poartă o demonstrație verificabilă independent (detectează cicluri și premise lipsă). Când cunoașterea lipsește, motorul raportează explicit **`UNKNOWN`** în interpretarea deschisă, sau **`INCOMPLETE`** la epuizarea bugetului — niciodată fals pozitiv și niciodată o respingere abuzivă de tip lume închisă.
4. **Revizii de lume (`STALE_CONTEXT`), `CachedPlanner` cu replay verificat și importere mecanice:**
   * Orice modificare a bazei de cunoaștere incrementează `revision`, invalidând automat stările vechi; planurile salvate în cache sunt reverificate prin replay înainte de refolosire; `soplab/importers.py` arată separarea strictă între importul mecanic de graf RDF/Turtle și regulile declarative aplicate peste el.

---

## 3. Arhitectura Unificată `sop-to-action` v2 (Tabele de Decizie cu Wildcards + Microkernel pe 6 Porturi)

Păstrăm **Tabelul de Decizie cu Grupuri și Wildcards (`dt.group` + `dt.rule`) + Rescrierea Recursivă a Circuitelor** ca paradigmă centrală, dar o ridicăm de la un script secvențial pe un Blackboard mutabil la o **pasă SSA de prim rang (`DecisionTablePass`)** în microkernelul cu 6 porturi:

```mermaid
flowchart TD
    U["Mesaj utilizator"] -->|"symbolic-spell (dinamic din vocab-kinds)"| NLU["soplang-nlu (spacy) -> syntax v3"]
    NLU --> ACT["Port 2: TwoStageGraphActivator (fanoutCap + rule-demand pull)"]
    DB[("Port 1: SQLiteWireStore\nnode:sqlite + FTS5 + revision\n(sop-knowledge-worlds + Wikidata + Wiki-spaCy)")] <--> ACT
    ACT -->|"CircuitIR SSA imutabil + session mem.*"| P1["Port 3a: DecisionTablePass\n(dt.group + wildcards * + lex.bind)"]
    P1 --> P2["Port 3b: DeductivePass + BeamRewritePass\n(refines=$id, type=?t, contentHash dedup)"]
    P2 -.->|"optional benchmark/hard constraints"| P3["Port 3c: ExternalCliPass (Clingo / Z3 / Prolog)"]
    P2 --> VER["Port 4: ConstraintVerifier + proof_checker\n(Lowering Completeness Guard + ENTAILED/UNKNOWN)"]
    P3 --> VER
    VER -->|"valid[]"| SEL["Port 5: LexicographicSelector\n[session, user, policy, default, -execCount]"]
    VER -->|"invalid -> feedback / UNKNOWN"| SEL
    SEL -->|"chosen.circuit"| EXEC["Port 6: TopologicalDagExecutor / Realizer"]
    EXEC -->|"exec_failed -> overlay pe working pre-rafinat"| ACT
    EXEC --> OUT["Raspuns variat, argumentat & trasabil"]
```

### Cum colaborează `DecisionTablePass` cu `BeamRewritePass`:
* **Nivelul de decizie & clasificare (`dt.group` + wildcards `*`):** alege strategiile/rutele de rezolvare (`g_bind` -> `g_interpret` -> `g_solve` -> `g_style`), mapează pattern-urile de întrebare/conversație în obligații și goal-uri abstracte (`turn.question`, `goal.explain`, `goal.bridge`, `goal.replan`) și poate propune **mai multe acțiuni candidate compatibile** pentru același grup.
* **Nivelul de rafinare & compunere (`BeamRewritePass`):** ia fiecare plan candidat, îl coboară recursiv prin fire `refines=$id`, verifică invarianții duri la fiecare nivel (inclusiv propagarea `forbid` pe predecesori și blocarea oricărui `unlowered_abstract_wire`), deduplică prin `contentHash()` și predă doar planurile complete către `LexicographicSelector`.
* **Contract transparent al ignoranței:** dacă `ConstraintVerifier` + `proof_checker` nu pot lega fapte verificabile (`UNKNOWN` / `INCOMPLETE`), strategia de fallback conversațional nu inventează fapte din alt nod (cum a făcut râul `Usa`), ci declară onest limita și leagă conversația printr-o tranziție relevantă verificată.

---

## 4. Pipeline-ul Automat de Cunoaștere Generală Zero-LLM (`src/ingest/`)

Pentru a trece de la `~80k` fapte utile la o bază de cunoaștere generală bogată (`500k–2M` fire) **fără niciun LLM**, construim un pipeline determinist pe două canale care scrie shard-uri `.sop` valide (SOP Lang v1.1) și le indexează direct în `SQLiteWireStore`:

| Canal | Sursă & Filtru | Transformare Zero-LLM | Tipuri de fire generate & Proveniență |
| --- | --- | --- | --- |
| **1. `wikidata-to-sop.mjs`** (Structurat) | Dump Wikidata JSON / endpoint local SPARQL: top **50k–100k** entități după `sitelinks` (geografie, istorie, știință, invenții, biografii, artă). | Mapare mecanică deterministă de proprietăți (`P31` instance_of, `P279` subclass_of, `P17/P36/P30` geo, `P61/P571` inventator/dată, `P106/P800` ocupație/opere, `P828/P1542` cauză/efect, `skos:altLabel`). | `k.wd.entity`, relații canonice + aliasuri `core.word ... of=k.wd.entity.name`, cu `core.source=wikidata`. Precizie ~99.9%. |
| **2. `wiki-spacy-to-sop.mjs`** (Text enciclopedic -> `soplang-nlu`) | Primele 2–4 fraze din **Simple English Wikipedia / Wikipedia** pentru aceleași top entități. | Rulare în batch prin **`soplang-nlu` (`spacy`)** -> circuite `syntax` v3 -> **Tabel de Decizie de Extracție** pe `syntax` (identifică subiect-verb-obiect, clauze cauzale `because/due to`, funcționale `used for`, contrastive `unlike/although`). | Fire `k.wiki.fact`, `k.wiki.cause`, `k.wiki.function`, `k.wiki.trivia`, etichetate cu `core.source=simplewiki_spacy` și `revision`. |

---

## 5. Roadmap de Implementare pe 5 Faze & Structura Propuse

### Fazele de execuție

1. **Faza 1 — Igienă imediată & `CircuitIR` SSA multi-valoare:**
   * Rezolvăm cele 3 asperități de realizare/grounding (`melting` pe sintagme compuse, filtrarea/realizarea sloturilor brute `age=adult`, `used_by`).
   * Introducem în [`src/core/circuit.mjs`](../src/core/circuit.mjs) modelul SSA imutabil (`withOverlay`, `contentHash`, cycle check, `revision`) adaptat la atribute multi-valoare SOP Lang v1.1.
2. **Faza 2 — Unificarea pe cele 6 porturi + `DecisionTablePass` + `BeamRewritePass` + `proof_checker`:**
   * Extragem bucla principală într-un `SOPKernel` curat pe 6 porturi cu `StrategyConfig` extern în host (`0` fire de configurare în `.sop`).
   * Transformăm `decision-table.mjs` + rewriters în `DecisionTablePass` + `BeamRewritePass` (`refines=$id`, `type=?t`), adăugăm `ConstraintVerifier` (*Lowering Completeness Guard*), `LexicographicSelector` (`session > user > policy > default`) și verificator de derivații/proveniență (`ENTAILED` / `UNKNOWN` / `INCOMPLETE`).
3. **Faza 3 — `SQLiteWireStore` (`node:sqlite` + FTS5) & `TwoStageGraphActivator`:**
   * Adăugăm store-ul SQLite nativ (Node 22.23.2) + activare în două faze cu `fanoutCap` și *Rule-Demand Pull*, păstrând `InMemoryWireStore` / `JsonFileWireStore` ca fallback-uri interschimbabile pentru teste mici și benchmark comparativ.
4. **Faza 4 — Generatorul Zero-LLM (`src/ingest/`) & extinderea evaluării:**
   * Construim `wikidata-to-sop.mjs` și `wiki-spacy-to-sop.mjs`, populăm un shard demonstrativ (ex. 5.000–10.000 entități enciclopedice) în SQLite FTS5 și măsurăm latența de activare + calitatea în [`simulated-dialogues-eval.md`](simulated-dialogues-eval.md) și `demo-chat`.
5. **Faza 5 — `CachedPlanner`, Replanificare dinamică & `ExternalCliPass`:**
   * Adăugăm cache semantic cu replay verificat și revizii (`STALE_CONTEXT`), replanificare la eșec de pas/tool prin `exec_failed` peste overlay-ul pre-rafinat, și adaptor `ExternalCliPass` pentru benchmark comparativ cu Clingo / Z3 / SWI-Prolog.

### Structura țintă a modulelor noi / actualizate în `sop-to-action`

```text
src/
├── core/
│   ├── circuit.mjs          # SSA CircuitIR multi-valoare (withOverlay, contentHash, topologicalLevels)
│   ├── proof-checker.mjs    # Verificator independent de premise & status ENTAILED / UNKNOWN / INCOMPLETE
│   ├── schema-validator.mjs # Validare strictă pe scheme închise SOP Lang v1.1
│   └── sop.mjs              # Parser/serializer SOP Lang v1.1 multi-valoare
├── kernel/
│   └── sop-kernel.mjs       # Microkernel (~90-120 LOC) orchestrând cele 6 porturi + StrategyConfig
├── ports/ (sau adapters/)
│   ├── store-memory.mjs     # WireStore multi-index RAM
│   ├── store-sqlite.mjs     # WireStore pe node:sqlite + FTS5 + revision tracking + plan cache
│   ├── activator-graph.mjs  # TwoStageGraphActivator (fanoutCap + Rule-Demand Capability Pull)
│   ├── pass-decision-table.mjs # DecisionTablePass (dt.group + wildcards *)
│   ├── pass-beam-rewrite.mjs   # BeamRewritePass (refines=$id + type=?t + early pruning)
│   ├── pass-external-cli.mjs   # ExternalCliPass opțional (Z3 / Clingo / Prolog)
│   ├── verifier-constraints.mjs# Invarianți duri + Lowering Completeness Guard + DAG acyclicity
│   ├── selector-lexicographic.mjs # [session, user, policy, default, -execCount]
│   └── executor-dag.mjs     # Execuție paralelă pe nivele + runtime exec_failed overlay
└── ingest/
    ├── wikidata-to-sop.mjs  # Compilator Wikidata -> fire SOP Lang v1.1 + aliasuri core.word
    └── wiki-spacy-to-sop.mjs# SimpleWiki/Wiki -> soplang-nlu (spacy) -> DT Extractor -> SOP
```
