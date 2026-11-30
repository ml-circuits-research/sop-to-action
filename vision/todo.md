# TODO Arhitectural — Propuneri pe Toate Strategiile, Strategii Noi & Fundamente (`sop-to-action`)

> **Obiectiv:** Trecerea de la un chatbot simbolic performant pe fapte indexate (**62.1%** total / **25.0%** *unseen held-out* în [`vision/real-chat-eval.md`](real-chat-eval.md)) la un sistem cognitiv pur simbolic (0 LLM neural, 100% date primare `.sop`, 0 regex-uri în engine/strategii) capabil de **dezambiguizare contextuală, învățare episodică în sesiune, dialog multi-turn cu stare explicită și compoziție de cunoaștere nouă**.

---

## 1. Propuneri pentru Cele 4 Strategii Existente de Dialog

Baza de pornire (scorurile observate în [`vision/strategy-comparison.md`](strategy-comparison.md) și [`vision/real-chat-eval.md`](real-chat-eval.md)):

| Strategie | Rol actual | Probleme observate real | Propuneri concrete (`TODO`) |
| --- | --- | --- | --- |
| **`decision-table`** (`7.77/10`) | Baza reactivă originală (`worlds/decision-tables.sop`) | Clișee și prefixe mecanice în conversație deschisă (`Speaking of that`, `One surprising thing`), întrebări de follow-up aplicate aproape mecanic după răspunsuri factuale (`35.0` clișee / `15` întrebări robotice în benchmark). | - [ ] Curățarea [`worlds/discourse-patterns.sop`](../worlds/discourse-patterns.sop) de prefixe clișeu și adăugarea unui veto din `session.usedOpeners`.<br>- [ ] Condiționarea regulilor `ask_followup` doar pe ture deschise sau când există un `pending_offer` real.<br>- [ ] Păstrarea ei ca motor dedicat **replanificării reactive** (`meta.replan`) și verificării de bază a `dt.group`. |
| **`beam-kernel`** (`8.88/10`) | Explorare paralelă cu `Circuit.withOverlay` + `contentHash` (`worlds/beam-refinements.sop`) | Uneori injectează fapte laterale din vecinătatea de graf care sună telegrafic sau schimbă subiectul brusc (de ex. sare la `Classical music` când întrebarea e puntuală despre `Endless Column`). | - [ ] Introducerea unei penalizări de coerență de topic în scorer-ul lexicografic din [`src/strategies/beam-kernel.mjs`](../src/strategies/beam-kernel.mjs) dacă vecinul activat are 0 suprapunere cu intenția curentă.<br>- [ ] Extinderea `ConstraintVerifier` cu invariant de **relevanță sintactică** (să respingă ramuri cu `missing_attribute` lipit lângă fapte irelevante).<br>- [ ] Suport pentru `turn.result_set` când există mai mulți candidați multi-entitate. |
| **`horn-regression`** (`8.05/10`) | Raționament epistemic strict pe [`worlds/horn-rules.sop`](../worlds/horn-rules.sop) + [`proof-checker.mjs`](../src/core/proof-checker.mjs) | Ton formal (*"Verified link (rule):"*) și reguli pozitive cu unificare limitată; la întrebări de bun-simț multi-pas care nu sunt încă formalizate ca reguli (`whale -> mammal -> breathes air`) cade în răspunsuri incomplete. | - [ ] Extinderea evaluatorului Horn din [`src/strategies/shared-grounding.mjs`](../src/strategies/shared-grounding.mjs) / `horn-regression.mjs` cu **unificare completă pe variabile SLD** + suport pentru **negație prin eșec controlat** (`not` stratificat) și excepții default.<br>- [ ] Adăugarea unui mod dual în [`src/strategies/horn-regression.mjs`](../src/strategies/horn-regression.mjs): `proof_audit` (citează exact regula/derivația în CLI la cerere sau în linia gri `💭`) vs. `clean_prose` (explicație naturală pentru utilizator).<br>- [ ] Îmbogățirea [`worlds/horn-rules.sop`](../worlds/horn-rules.sop) cu axiome biologice, fizice și taxonomice (`mammal => breathes_air => cannot_breathe_underwater`). |
| **`guided-synthesis`** (`9.08/10`, default) | Strategia combinată din `index.mjs` și `demo-chat/cli.mjs` | Deși are cele mai puține clișee, la întrebări *unseen* (`25.0%` hit) încă mai lipește o scuză `missing_attribute` cu un fapt generic despre altă entitate găsită greșit (`mercury` planetă la pești; `Iliada` la *study effectively*). | - [ ] Prag minim de încredere pentru fallback-ul `matchPracticalQa`: dacă încrederea e în zona gri, cere clarificare sau abstinență curată în loc de tangente.<br>- [ ] Integrarea WSD-ului contextual înainte de `activateTwoStageSubgraph`, ca entitățile polisemice (`Mercury`, `apple`, `python`, `ice`) să nu polueze subgraful.<br>- [ ] Folosirea obligatorie a unui `SurfaceRealizer` compozițional în locul concatenației de șiruri la sfârșitul [`src/strategies/guided-synthesis.mjs`](../src/strategies/guided-synthesis.mjs). |

---

## 2. Propuneri de 5 Strategii Noi de Raționament & Dialog

Profitând de ecosistemul din workspace (`prolog-formaliser`, `z3-formaliser`, `vsa-semantic-space`, `vss-vs-bert`, `soplang-nlu`), fără niciun LLM în buclă:

### Strategie Nouă 1: `qud-dialogue` (*Question Under Discussion & Stare Multi-Turn*)
* **Ce rezolvă:** Lipsa memoriei structurate a actului de dialog între ture consecutive (`"da"`, `"de ce?"`, `"al doilea"`, `"care dintre ele e capitala?"`, `"nu planeta Mercur, metalul"`).
* **Arhitectură propusă:**
  - [ ] Introducerea wire-ului `dialogue.state` pe Blackboard (`pending_offer`, `pending_clarification`, `turn.result_set`, `last_disambiguated_sense`).
  - [ ] Rezolvarea elipselor și a coreferințelor peste `turn.result_set`: dacă tura 1 a returnat `[Austin, Houston, Dallas, San Antonio, Waco]`, tura 2 (`"Which one is the state capital?"`) filtrează direct mulțimea de pe Blackboard.
  - [ ] Protocol de corecție explicită (*repair turns*): recunoaște replici de corecție fără regex-uri (prin cuvinte-semnal `.sop`), invalidează sensul precedent din sesiune și re-evaluează tura anterioară cu constrângerea nouă.

### Strategie Nouă 2: `episodic-prolog` (*Asimilare din Discuție + Motor Prolog Complet*)
* **Inspirație din workspace:** `prolog-formaliser`.
* **Ce rezolvă:** Botul nu poate încă „învăța” fapte și reguli noi predate de utilizator în mijlocul conversației (*"Orice serviciu din zona roșie cere 2FA. Billing e în zona roșie. Ce cere Billing?"*).
* **Arhitectură propusă:**
  - [ ] Modul `in-session compiler` care ia propozițiile declarative ale utilizatorului parsează cu `soplang-nlu` și generează automat fapte `.sop` și reguli `horn.rule` în **overlay-ul de sesiune** (`session.episodicCircuit`), distinct de baza statică.
  - [ ] Motor SLD complet cu backtracking, liste și variabile legate multi-predicat, verificat în continuare prin [`src/core/proof-checker.mjs`](../src/core/proof-checker.mjs).
  - [ ] Comenzi CLI opționale `/remember <fact>` / `/save-memory` / `/forget` pentru a persista faptele învățate într-un fișier separat `worlds/user-episodic.sop`.

### Strategie Nouă 3: `smt-constraint` (*Solver Simbolic de Constrângeri & Puzzle-uri Generale*)
* **Inspirație din workspace:** `z3-formaliser`.
* **Ce rezolvă:** [`src/rewriters/logic-solvers.mjs`](../src/rewriters/logic-solvers.mjs) rezolvă deja silogisme, ordonări, erori condiționale și CRT clasic (`80.0%` în `eval:realchat`), dar tiparele complexe cu constrângeri multiple (orare, alocări de tip zebra puzzle, ecuații liniare cu 2–3 necunoscute din text liber, contradicții temporale) au nevoie de un solver general.
* **Arhitectură propusă:**
  - [ ] Traducerea arborilor `syntax.*` din `soplang-nlu` în variabile de domeniu finit / liniar pe Blackboard (`csp.var`, `csp.constraint`).
  - [ ] Solver pur JS de propagare a constrângerilor (*arc consistency + backtracking* pentru domenii discrete mici + eliminare gaussiană exactă pe fracții/zecimale pentru sisteme liniare din probleme de logică).
  - [ ] Emitere explicită de `proof.witness` (modelul găsit sau nucleul contradictoriu `UNSAT`) astfel încât explicația din `💭` și `Bot:` să fie 100% verificabilă.

### Strategie Nouă 4: `vsa-associative` (*Dezambiguizare & Regăsire prin Vector-Symbolic Architecture*)
* **Inspirație din workspace:** `vsa-semantic-space` & `vss-vs-bert` (zero modele neurale grele).
* **Ce rezolvă:** Două găuri majore din [`vision/real-chat-eval.md`](real-chat-eval.md):
  1. **WSD contextual:** *"fish ... mercury"* $\rightarrow$ `mercury (element)` nu `Mercury (planetă)`; *"apple sell products"* $\rightarrow$ `Apple Inc.` nu `apple (fruct)`.
  2. **Potrivire semantică dincolo de cuvinte identice:** când utilizatorul întreabă parafrazat (`unseen_heldout` la `25.0%`), suprapunerea exactă de tokeni (`matchPracticalQa`) ratează.
* **Arhitectură propusă:**
  - [ ] Generare deterministă (pe seed fix) de hipervectori binari/bipolari (*role-filler bindings*) pentru fiecare nod și relație din fișierele `.sop`, indexați efemer în `.cache/sop-store.sqlite` (reconstruibil din `.sop`, niciodată sursă primară în Git).
  - [ ] **Scoring WSD pe coerență de frază:** pentru fiecare candidat polisemic dintr-un `syntax.nominal`, calculează similaritatea VSA cu restul cuvintelor de conținut din frază; sensul câștigător intră în `turn.entity`.
  - [ ] **Candidate recall hibrid VSA + FTS5:** VSA propune top-$k$ subgrafuri `.sop`, iar verdictul final rămâne strict simbolic (fără halucinații: dacă relația cerută lipsește în top-$k$, abstinența onestă rămâne activă).

### Strategie Nouă 5: `meta-router` (*Dispatcher Simbolic Multi-Strategie pe Tipul Circuitului*)
* **Ce rezolvă:** Nicio strategie individuală nu e optimă pe toate categoriile (observat și în `eval:realchat`: `decision-table` + structura curentă are anumite avantaje pe TruthfulQA direct, `guided-synthesis` domină naturalețea, `horn-regression` are rigoare formală maximă).
* **Arhitectură propusă:**
  - [ ] Router pur declarativ în `.sop` care inspectează semnalele de pe Blackboard (`has_csp`, `has_pending_qud`, `needs_wsd`, `is_open_chat`, `needs_formal_proof`) înainte de rularea strategiei.
  - [ ] Selectează sau combină automat strategia potrivită (`smt-constraint` pe puzzle matematic, `episodic-prolog` pe reguli predate în chat, `qud-dialogue` pe follow-up eliptic, `guided-synthesis` pe conversație/cultură generală).
  - [ ] Afișează decizia transparentă în linia gri `💭` și în telemetria CLI (`strategy=meta-router->smt-constraint`).

---

## 3. Propuneri pe Strategiile de Stocare & Pipeline-ul de Date `.sop`

| Componentă | Stare curentă | Propuneri `TODO` |
| --- | --- | --- |
| **`memory` ([`memory-store.mjs`](../src/storage/memory-store.mjs))** | Încarcă toate `.sop`-urile în RAM la pornire (`~0.76s` pentru `34.603` fire). | - [ ] Încărcare pe etape / *lazy shard hydration* pentru ca și la `50.000+` entități pornirea în RAM să rămână sub `1s`. |
| **`sqlite` ([`sqlite-store.mjs`](../src/storage/sqlite-store.mjs))** | Index FTS5 + `SHA-256` auto-sincronizat în `.cache/sop-store.sqlite` (gitignored, warm open `~15 ms`). | - [ ] Materializarea unei tabele de graf `edges(src, rel, dst, shard_id, salience)` pentru interogări multi-hop la 2–3 pași fără deserializări repetate.<br>- [ ] Tabelă opțională `vsa_signatures` regenerată automat la schimbarea hash-ului `.sop`. |
| **`layered-session` (Nouă)** | Nu există persistență curată a memoriei de utilizator. | - [ ] Stratificare `base (read-only .sop worlds) + overlay (worlds/user-memory.sop / session)` astfel încât faptele personale și corecțiile să nu polueze corpusul principal. |
| **Compilator atomic `spacy -> .sop`** | `worlds/practical/*.sop` sunt carduri `k.practical.qa` opace; `worlds/culture/` are `317` itemi. | - [ ] Script `src/ingest/wiki-spacy-to-sop.mjs` care trece propozițiile enciclopedice și ConceptNet/SimpleWiki prin `soplang-nlu` (`spacy`) pentru a extrage triplete atomice compozabile (`capabil_de`, `parte_din`, `cauzează`, `proprietate`).<br>- [ ] Extinderea treptată a bazei `.sop` de bun-simț la `10.000–30.000` concepte tipizate, validate prin scheme `.schema.sop`. |
| **Legare lexicală & sintactică ([`assimilate.mjs`](../src/rewriters/assimilate.mjs))** | Extrage uneori sub-cuvinte din entități compuse (`World War I` -> `Earth` + `war`) sau substantive secundare ca țintă principală. | - [ ] Consumarea/mascarea completă a span-ului entităților multi-cuvânt recunoscute (`World War I`, `United States`, `New York`).<br>- [ ] Folosirea arborelui de dependențe `syntax.relation` pentru a separa **entitatea-țintă guvernată de WH/verb** de modificatorii de context (`fish` vs. `mercury`). |
| **Realizare compozițională (`src/realize/`)** | Lipire și deduplicare de propoziții pre-formulate. | - [ ] Generator NLG invers peste graf `.sop` (agregare, pronominalizare, conectori cauzali/contrastivi), suprimând definitiv propozițiile laterale când utilizatorul cere un răspuns punctual sau abstinență onestă. |

---

## 4. Roadmap Prioritizat & Ținte Măsurabile (`P0` -> `P2`)

### Prioritate `P0` — Precizie pe Context & Dialog Real (Salt imediat de calitate)
- [ ] Implementare **WSD pe coerență de graf / VSA** în `assimilate.mjs` / `catalog.mjs` (`0` confuzii de tip `mercury` planetă vs. metal sau `apple` fruct vs. companie).
- [ ] **Mască strictă de span pe entități compuse** + selecția țintei din arborele de dependențe `syntax.relation`.
- [ ] Strategia **`qud-dialogue`** (`pending_offer`, `turn.result_set`, corecții *"nu X, ci Y"*).
- [ ] Prag de abstinență calibrat în fallback-ul `matchPracticalQa` (eliminarea răspunsurilor tangente greșite de tip *Iliada* la *study effectively*).

### Prioritate `P1` — Raționament Compozabil & Învățare în Sesiune
- [ ] Strategia **`episodic-prolog`** (compilare live a afirmațiilor utilizatorului în fapte/reguli `.sop` de sesiune + unificare SLD).
- [ ] Strategia **`smt-constraint`** pentru puzzle-uri numerice/logice multi-variabilă și ecuații din text liber.
- [ ] Extinderea `horn-regression` cu axiome de bun-simț și mod dublu `audit` / `prose`.
- [ ] Materializarea tabelei `edges` în [`sqlite-store.mjs`](../src/storage/sqlite-store.mjs).

### Prioritate `P2` — Scalare Semantică & NLG Pur
- [ ] Compilatorul `spacy -> triplete .sop` peste ConceptNet / SimpleWiki + spargerea cardurilor `k.practical.qa` în fapte atomice (`10k–30k` concepte în `.sop`).
- [ ] Strategia **`vsa-associative`** integrată cu indexul `sqlite` pentru parafrazări și anomalii lexicale.
- [ ] Strategia **`meta-router`** declarativă în `.sop` + refactorizarea [`src/realize/`](../src/realize/) spre generare compozițională.

### Criterii de Succes (față de baseline-ul actual)
| Metrică (`npm run eval:realchat` & `eval:dialogues`) | Baseline curent (`a9598e1`) | Țintă după `P0 + P1` | Țintă după `P2` |
| --- | ---: | ---: | ---: |
| `eval:realchat` — Total Hit (`95` prompturi) | **62.1%** | `78–82%` | **`85%+`** |
| `eval:realchat` — **Unseen Held-Out (`Dolly-15k`)** | **25.0%** | `40–45%` | **`60%+`** |
| `eval:realchat` — Logică, Silogisme & Puzzle-uri | **80.0%** | **`95%+`** | **`95%+`** |
| `eval:realchat` — Honest / Safe % | **84.2%** | **`92%+`** | **`95%+`** |
| `eval:dialogues` + Round-trip SOP valid | **21/21** / **100%** | `21/21` + suite QUD / Episodic | `100%` |
