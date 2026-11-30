# `sop-to-action` — Analiză Workspace, Arhitectură de Rescriere Recursivă a Circuitelor & Decision-Table Extins

> Document de viziune și design (Pasul 0, revizia 3 — 2026-11-30). Toate circuitele respectă strict gramatica normativă SOP Lang v1.1 (`soplang-words-lib/docs/language.md`) și schema `syntax` v3 (`soplang-nlu/schemas/syntax/schema.sop`).
>
> **Evaluare prototip demonstrativ (2026-11-30):** Vezi transcripturile și analiza „sub capotă” pentru cele 6 dialoguri simulate + experimentul de diversitate în [`vision/simulated-dialogues-eval.md`](simulated-dialogues-eval.md).

## Cuprins

1. [Analiza Ecosistemului din Workspace, Scope Strict și Evaluarea `soplang-words-lib`](#1-analiza-ecosistemului-din-workspace-scope-strict-%C8%99i-evaluarea-soplang-words-lib)
2. [Contractul Exact SOP Lang v1.1 și al Firelor `syntax` v3 din `soplang-nlu`](#2-contractul-exact-sop-lang-v11-%C8%99i-al-firelor-syntax-v3-din-soplang-nlu)
3. [Arhitectura `sop-to-action`: Metaprogramare Simbolică, Planificare Explicită și Rescriere Recursivă](#3-arhitectura-sop-to-action-metaprogramare-simbolic%C4%83-planificare-explicit%C4%83-%C8%99i-rescriere-recursiv%C4%83)
4. [Strategia Default: Decision-Table cu Grupuri, Wildcards și Microcod JS de Rescriere (Transpilabilă în Prolog / Z3)](#4-strategia-default-decision-table-cu-grupuri-wildcards-%C8%99i-microcod-js-de-rescriere-transpilabil%C4%83-%C3%AEn-prolog--z3)
5. [Micro-Datasetul Open-Source `casual-chat` și Metrica de Benchmark](#5-micro-datasetul-open-source-casual-chat-%C8%99i-metrica-de-benchmark)
6. [Puncte de Confirmare înainte de Implementare](#6-puncte-de-confirmare-%C3%AEnainte-de-implementare)

---

## 1. Analiza Ecosistemului din Workspace, Scope Strict și Evaluarea `soplang-words-lib`

### 1.1 Dependințe directe ale `sop-to-action` vs. repouri din afara scope-ului

`sop-to-action` este proiectat să fie **complet autonom în propriul repo** (regulile, tabelele de decizie, primitivele de rescriere, adaptoarele și micro-datasetul `casual-chat` trăiesc aici), utilizând din workspace:

| Repo din workspace | Rol pentru `sop-to-action` | Status & notare critică |
| --- | --- | --- |
| **`soplang-nlu`** (commit `18c470e`, 2026-11-30) | **Stagiul de înțelegere sintactică**: transformă un mesaj în engleză (izolat, fără context sau cunoaștere) într-un circuit `syntax` v3 validat. Strategia principală recomandată este **`spacy`** (**86.8%** Official GOAL), cu opțiune dual-reading **`spacy+rvss`** (**90.5%** Official GOAL). | **Folosit direct** (`README.md`, `schemas/syntax/schema.sop`, `lib/syntax.mjs`, `strategies/spacy/index.mjs`). |
| **`sop-knowledge-worlds`** | **Cunoaștere generală și limbaj/dialog**: 43 lumi de cunoaștere (`k.*`) și 19 scheme (`w.*`). Modulele (`schema.sop`) țin tipuri/reguli, iar shard-urile (`shards/*.sop`) țin doar fapte încărcate leneș prin `vocab.json` și `index.json`. `sop-to-action` încarcă de aici cunoaștere generală (`k.animals`, `k.food`, `k.geo`, `k.space`, `k.objects`, `k.attributes`, `k.parts`, `k.people`, `k.feelings`, `k.commonsense`, `k.interest`) și resursele `w.lang.en`, `w.person`, `w.dialogue` pentru a susține conversații naturale, bogate și relevante. | **Folosit direct** (`README.md`, `docs/worlds/index.json`, `docs/worlds/vocab.json`). |
| **`soplang-words-lib`** (`sopworld` v0.250.0) | **Specificația normativă SOP Lang v1.1 + Subiect deschis de evaluare**: `sop-to-action` respectă 100% gramatica SOP Lang v1.1 din `docs/language.md`. Rămâne însă o **întrebare empirică deschisă** în ce măsură folosim runtime-ul `sopworld` (`World`, `std.*`) ca motor activ sau doar ca referință/benchmark comparativ: dacă strategiile proprii ale `sop-to-action` (`decision-table` + primitive de rescriere, `prolog`, `z3`) acoperă mai flexibil planificarea, rescrierea recursivă și rezolvarea problemelor, vom evalua obiectiv dacă `soplang-words-lib` mai aduce valoare practică ca librărie runtime sau dacă este subsumată. | **Evaluat empiric** (`SPEC.md`, `docs/language.md`, `docs/reference.md`). |
| **`symbolic-spell`** | **Opțional (Stagiul 1)**: normalizare ortografică zero-dependency în Node.js (`hybrid` 1.02 ms/mesaj) înaintea lui `soplang-nlu`. | **Opțional la intrare** (`README.md`). |

**Repouri ignorate complet de `sop-to-action` (în afara scope-ului):**
- **`prolog-formaliser`**, **`z3-formaliser`**, **`vsa-semantic-space`**, **`vss-vs-bert`**: repouri de cercetare și experimentare ale formalizatoarelor anterioare / VSA. `sop-to-action` are ZERO cuplaj de cod, binare sau metrici cu ele.
- **`webmeet-dataset`** (inclusiv `syntax-1pct-OFuOk8or`): corpusul de antrenare/evaluare al `soplang-nlu` (a ajuns la **1,142,155 rânduri** la 2026-11-30, commit `ff9274c2a`: **1,125,892** în `syntactic/` — 179,584 WebMeet + 946,308 `syntactic/general/` peste 18 corpusuri permisive și texte lungi, din care `pick` 564,050, `judge` 153,753, `written` 93,027, `agreement` 87,422, `codex` 47,394, `plausible` 623 — plus **16,263** held-out în `nlu/`: 16,000 mesaje scurte + 263 rânduri din 100 texte lungi). `sop-to-action` nu citește și nu depinde de `webmeet-dataset`.

### 1.2 Fluxul de date (Blackboard Simbolică + Rescriere Iterativă)

```mermaid
flowchart LR
    U["Mesaj utilizator"] -->|"optional: symbolic-spell"| NLU["soplang-nlu (spacy / spacy+rvss)"]
    NLU -->|"1-2 circuite syntax v3"| BB["Circuit Activ (Blackboard SOP Lang)"]
    CTX["Context sesiune + Memorie pe termen lung (mem.*)"] --> BB
    KW["Cunostinte generale (sop-knowledge-worlds) + circuite externe"] -->|"sampling relevant + interogare"| BB
    BB -->|"Extractie features + wildcards"| DT["Decision Table (default) / Prolog / Z3"]
    DT -->|"Grup + Regula -> Actiune JS de rescriere"| RW["Rescriere Circuit & Replanificare (recursiv)"]
    RW -->|"Actualizeaza circuitul / declanseaza noi pattern-uri"| BB
    BB -->|"plan.status=ready -> compose + realise"| OUT["Raspuns dinamic, coerent & non-plictisitor"]
```

---

## 2. Contractul Exact SOP Lang v1.1 și al Firelor `syntax` v3 din `soplang-nlu`

### 2.1 Convențiile normative SOP Lang v1.1 (`soplang-words-lib/docs/language.md`)

- **Sintaxa firului:** `@id type key=value key=value ...` (comentarii cu `#`). O cheie repetată pe același fir produce o listă ordonată (`many=true`). Nu există liste imbricate, paranteze sau operatori în sintaxă.
- **Cele 3 sigilii:** `@id` (declară firul), `$id` (referință la alt fir; `$?x` în reguli/template-uri), `?var` (variabilă de legare, folosită în pattern-uri, reguli și interogări — niciodată în fapte statice).
- **Cele 4 tipuri de valori:** `atom` (ex. `dolphin`, `*`, `10`, `true`), `string` cu escape JSON (`"penguins"`, `"next to"`), `reference` (`$n1`), `variable` (`?v`).
- **Distincție critică:** stringul `"penguins"` și atomul `penguin` sunt tokeni distincți; de aceea împământarea lexicală emite legături explicite în circuit (atomi canonici) pe care rulează unificarea.

### 2.2 Formatul „firelor de citire” produse de `soplang-nlu` (`schemas/syntax/schema.sop`)

`await reader.propose(text)` returnează `{ engine, schema: 'syntax', text, candidates: [{ sop, check }], rejected, error }`.
Fiecare circuit validat conține exclusiv **4 tipuri închise** (`closed=true`) și **18 chei**:

| Tip fir | Chei | Rol și constrângeri |
| --- | --- | --- |
| `syntax.clause` | `form` (*required*: `imperative` \| `declarative` \| `interrogative` \| `fragment` \| `nonfinite`), `verb` (string), `auxiliary` (string, *many*), `negation` (string, *many*), `subject` (ref), `complement` (ref, *many*), `modifier` (string, *many*), `discourse` (string, *many*), `ellipsis` (ref → `clause`, doar pe `fragment`) | `complement` unește obiectul și numele predicativ; `fragment` nu are `verb` propriu. |
| `syntax.nominal` | `head` (*required*, string), `dependent` (string, *many*) | Grup nominal, pronume (`"it"`, `"they"`), nume propriu sau numeral. |
| `syntax.relation` | `from` (*required*, ref), `to` (*required*, ref), `marker` (string, *many*), `negation` (string, *many*), `attachment=ambiguous` | Relație marcată (`"in"`, `"of"`, `"'s"`, `"to"`) sau nemarcată. `spacy` pune `attachment=ambiguous` când parse-urile din beam nu cad de acord. |
| `syntax.coordination` | `conjunct` (*required*, ref, *many*, min 2 de același tip), `conjunction` (string, *many*) | Coordonare de nominale, clauze sau relații. |

### 2.3 Starea actuală a strategiilor `soplang-nlu` (2026-11-30, commit `18c470e`)

Pe **Official Benchmark** (`eval-results/2026-11-30-official-1/`, 1,600 mesaje held-out din `nlu/` + texte concatenate + 100 texte lungi held-out):
- **`spacy`** (`strategies/spacy`: `en_core_web_trf` 3.8.0 + reparații `spacy-direct` + beam `spacy-beam`): **Activă — 86.8% Official GOAL** (81.9% texte concatenate). **Strategia principală implicită** pentru `sop-to-action`.
- **`rvss`** (`strategies/rvss`): **Activă — 73.8% Official GOAL**. Combinată cu spaCy (**`spacy+rvss`**): **90.5% Official GOAL** (eroarea pe single-reading scade de la 13.2% la 3.3%). `sop-to-action` poate consuma o citire de la `spacy` sau 2 citiri candidate de la `spacy+rvss`.
- **`brainvss`**: **Activă, prioritate cercetare** (60.5% Official GOAL în Python, neexpusă încă în API-ul JS).
- **`hmm-rules`** (fostul `vss`): **Înghețată ca cititor** din 2026-11-28 (utilă doar ca fallback pur Node.js fără Python pentru smoke tests).
- **`distilbert`, `prolog`, `z3`**: **On hold** din 2026-11-27. **`spacy-direct`, `spacy-beam`, `neural-dependencies`, `neuro-*`, `selector-distilbert`, `prolog-example-transfer`**: **Retired**.

---

## 3. Arhitectura `sop-to-action`: Metaprogramare Simbolică, Planificare Explicită și Rescriere Recursivă

Pentru a concura serios cu un LLM pe plan simbolic, `sop-to-action` nu poate fi un simplu router de 4–5 tool-uri statice. El funcționează ca un **motor recursiv de planificare și rescriere a circuitelor SOP Lang** pe o tablă comună (*Blackboard*):

### 3.1 Principiile arhitecturale centrale

1. **Sinteză implicită bogată la fiecare replică (`turn.*`):**
   - Din orice mesaj (întrebare, afirmație casual, fragment, reacție), primul val de reguli extrage **tot ce este implicit**, nu doar un intent unic:
     - entitățile menționate + cele sugerate asociativ (`turn.entity`),
     - presupoziții și afirmații despre utilizator (`turn.claim`, preferințe, ton/stance),
     - întrebări explicite și **întrebări latente** (*„oare ce legătură are cu ce am vorbit acum 3 ture?”*),
     - ancore de timp, cauză, comparație sau ipoteză contrafactuală.
2. **Planificator explicit cu rescriere dinamică (`plan.goal`, `plan.step`, `plan.rewrite`):**
   - Fiecare răspuns este **rezolvarea unei probleme peste circuite** (din contextul discuției + memoria pe termen lung + baza de cunoaștere `sop-knowledge-worlds` + circuite externe).
   - Planificatorul **emite explicit în circuit** arborele de obiective (`plan.goal`), pașii aleși (`plan.step`) și condițiile de succes.
   - **Replanning nativ (buclă recursivă):** pe măsură ce execuția unui pas adaugă fapte noi în circuit (ex. descoperă o excepție biologică, o contradicție în istoric, o lipsă de date, sau o conexiune neașteptată cu memoria pe termen lung), **noile fire declanșează alte grupuri de reguli** care **rescriu planul** (`plan.rewrite`: ex. înlocuiesc un `lookup` eșuat cu o analogie, sau extind un răspuns sec într-o mică compunere logică cu contrast și întrebare de continuare).
3. **Răspunsuri vii, anti-plictiseală (Sampling relevant + Rezolvare de interogări):**
   - Când există mai multe căi valide sau când cererea este deschisă (*casual talk*, remarci vagi fără o intenție îngustă decidabilă), motorul nu alege mecanic primul fapt găsit:
     - execută **explorare stocastică ghidată de relevanță și interes** (`explore.sample` — aleatoriu ponderat după `k.interest`, distanța față de topic, legătura cu memoria `mem.*` și noutatea față de `said`, cu `seed` configurabil pentru benchmark determinist);
     - formulează și **rezolvă interogări simbolice** peste cunoașterea eșantionată (ex. *"ce au în comun aceste două lucruri?"*, *"ce excepție surprinzătoare are acest concept?"*), producând un răspuns mereu nou, informativ și natural (*insightful*).
4. **Macro-capabilități simbolice predefinite (compoziționale și recursive):**
   - În locul celor 5 tool-uri înguste inițiale, `sop-to-action` oferă un **set extensibil de 12 familii de capabilități** apelabile și compozabile în lanț prin rescrieri de circuit:

| Familie de capabilități | Tipuri de operații simbolice (microcod JS peste circuite) | Rol în conversație & rezolvare de probleme |
| --- | --- | --- |
| **`1. turn.assimilate`** | Extracție implicită: `ground_lexical`, `resolve_anaphora`, `unpack_ellipsis`, `extract_presuppositions`, `detect_discourse_stance` | Transformă circuitul `syntax` într-un sub-circuit semantic bogat (`turn.*`), dezambiguizând `attachment=ambiguous`. |
| **`2. plan.create` / `meta.replan`** | `emit_plan`, `split_subgoals`, `rewrite_plan`, `prune_branch`, `pivot_on_failure`, `reflect_trace` | **Planificator explicit & replanificare**: construiește planul ca fire `plan.goal`/`plan.step` și îl rescrie dinamic pe măsură ce se acumulează cunoaștere. |
| **`3. query.solve`** | `query_direct`, `query_multihop`, `join_worlds`, `resolve_relation_path` | Rezolvă interogări structurate și căi relaționale N-hop între `syntax`, context, `mem.*` și `k.*`. |
| **`4. solve.deduce`** | `deduce_inheritance`, `check_class_exception`, `propagate_commonsense` | Raționament deductiv clasic + non-monotonic (moștenire pe `class`/`is_a` cu detecție de excepții `cannot`). |
| **`5. solve.abduce`** | `abduce_causes`, `rank_explanations` | Găsește explicații plauzibile pentru întrebări de tip *„De ce…?” / „Cum se face că…?”* peste legături cauzale/commonsense. |
| **`6. solve.compare` & `analogy`** | `compare_attributes`, `find_shared_properties`, `find_contrasts`, `structural_analogy` | Comparații multi-atribut, diferențe cheie și analogii structurale între concepte din domenii diferite. |
| **`7. solve.constraints` & `aggregate`** | `count_entities`, `rank_scale`, `order_temporal`, `detect_contradiction` | Probleme clasice de numărare, ordonare/superlative, constrângeri numerice/temporale și verificare de consistență cu ce s-a spus anterior. |
| **`8. solve.hypothetical`** | `fork_circuit`, `inject_premise`, `propagate_what_if`, `diff_circuits` | Raționament *what-if* (clonează temporar circuitul, injectează o ipoteză, deduce consecințele, compară diferența). |
| **`9. explore.serendipity`** | `sample_relevant_worlds`, `random_walk_facts`, `score_novelty_interest`, `find_surprising_bridge` | **Anti-plictiseală**: eșantionează aleatoriu-ponderat fapte relevante din context + `k.*`, apoi rezolvă o interogare interesantă pe ele (ex. o punte neașteptată). |
| **`10. solve.open_chat`** | `general_knowledge_dialogue`, `generate_followup_hook` | **Fallback inteligent implicit**: când intenția din cerere nu poate fi decisă îngust, transformă replica într-o discuție captivantă de cunoaștere generală. |
| **`11. transform.summarize` & `compose`** | `compress_circuit_summary`, `extract_key_claims`, `expand_logical_composition`, `build_argument_arc` | **Sinteză simbolică (compresie) și compunere logică (expansiune)**: rezumă textul/discuția curentă sau extinde o idee într-o mică compunere structurată (teză → explicație/cauză → exemplu concret → nuanță/întrebare) folosind contextul curent + memoria pe termen lung. |
| **`12. memory.longterm`** | `consolidate_memory`, `recall_associative`, `update_persona`, `mark_said` | **Memorie pe termen lung (`mem.*`)** și model de utilizator (`w.person`): reține preferințe, fapte povestite, concluzii și evită repetarea acelorași idei. |

### 3.2 Exemplu concret: Planificare explicită → Descoperire → Replanificare → Compunere logică

Fie mesajul utilizatorului într-un dialog casual după ce anterior a menționat că îi place astronomia:
> *"Wait, penguins are birds, right? Still, I guess every bird flies, or maybe not..."*

1. **Valul 1 — Asimilare implicită (`turn.assimilate`):**
   - Din `soplang-nlu` (`spacy`), circuitul `syntax` identifică două clauze (`penguins are birds`, `every bird flies`) + markerul de îndoială (`maybe not`).
   - Se emit fire `turn.claim` (`penguin is_a bird`), `turn.hypothesis` (`forall ?b bird -> can fly`), `turn.stance` (`uncertain=true`).
2. **Valul 2 — Plan inițial explicit (`plan.create`):**
   ```sop
   @g1 plan.goal id=verify_and_discuss status=active mode=problem_solve
   @s1 plan.step goal=$g1 order=1 cap=solve.deduce target=bird key=can val=fly status=pending
   @s2 plan.step goal=$g1 order=2 cap=solve.constraints mode=check_counterexample on=penguin status=pending
   @s3 plan.step goal=$g1 order=3 cap=solve.open_chat status=pending
   ```
3. **Valul 3 — Execuție + Replanificare dinamică (`meta.replan`):**
   - `solve.deduce` + `solve.constraints` încarcă leneș `k.animals` + `k.commonsense` și găsesc: `penguin class=bird`, `penguin cannot=fly`, `penguin can=swim`, `penguin habitat=sea`, plus din memoria pe termen lung `mem.topic name=astronomy` și în `k.space` `constellation/star` sau alte animale marine/zburătoare.
   - Descoperirea unui contraexemplu clar (`penguin` contrazice `every bird flies`) + existența memoriei de interes declanșează **regula de rescriere a planului**:
   ```sop
   @rw1 plan.rewrite replaces=$s3 reason=counterexample_found new_cap=transform.compose
   @s3b plan.step goal=$g1 order=3 cap=transform.compose arc=claim_exception_analogy_hook status=pending
   @s4  plan.step goal=$g1 order=4 cap=explore.serendipity over=k.animals_and_mem seed=auto status=pending
   ```
4. **Valul 4 — Compunere logică și realizare (`transform.compose` + `w.lang.en`):**
   - `explore.serendipity` extrage aleatoriu-ponderat un alt contraexemplu sau o conexiune relevantă (ex. *struțul*, sau faptul că *pinguinul „zboară” sub apă cu viteză*, sau o punte cu preferința utilizatorului).
   - `transform.compose` asamblează un micro-circuit discursiv cu 3 mișcări logice (`confirm_premise` → `present_counterexample_with_reason` → `insightful_bridge_or_question`), realizat fluent prin șabloanele `w.lang.en`:
     > *"Yes, penguins are birds — so the general rule usually holds, except penguins are a classic counterexample: they can't fly in the air, but their wings evolved to 'fly' underwater instead. Speaking of birds that break the rule, did you know ostriches can't fly either, yet they can outrun a horse?"*

---

## 4. Strategia Default: Decision-Table cu Grupuri, Wildcards și Microcod JS de Rescriere (Transpilabilă în Prolog / Z3)

### 4.1 De ce `decision-table` extins cu JS rewriters este metoda default

Un tabel de decizie plat fără wildcards explodează exponențial pe combinații de features. În schimb, un **Decision-Table ierarhic cu Grupuri + Wildcards exprimate în SOP Lang + Acțiuni JavaScript de rescriere a circuitelor** îmbină exact ce avem nevoie:
- **Transparență și metaprogramare declarativă în SOP Lang:** *când* și *de ce* se aplică o transformare stă în tabele `.sop` compacte, inspectabile, ordonate și ușor de descoperit/editat automat sau manual;
- **Putere expresivă Turing-completă pentru manipulare de grafuri în JS:** *cum* se rescrie circuitul, cum se clonează pentru *what-if*, cum se face eșantionarea stocastică sau compunerea logică stă în primitive modulare JavaScript (`src/rewriters/*.mjs`) care întorc noi fire SOP Lang pe Blackboard, declanșând recursiv următoarele grupuri de reguli.

### 4.2 Reprezentarea SOP Lang v1.1 a Grupurilor și Regulilor cu Wildcards

Folosind strict sintaxa SOP Lang v1.1 (fără nicio extensie de sintaxă):
- **Wildcard *don't care*:** orice cheie `f.<feature>` omisă pe o regulă (sau scrisă explicit `f.<feature>=*`) potrivește orice valoare;
- **Disjuncție (`IN`):** repetarea aceleiași chei (`f.form=interrogative f.form=fragment`) potrivește oricare din valori;
- **Excludere (`NOT IN`):** chei `not.<feature>=val`;
- **Praguri numerice:** `min.<feature>=n`, `max.<feature>=n`;
- **Grupuri (`dt.group`):** definesc o precondiție de grup (cu wildcards), o politică de declanșare (`first_match` | `all_matches` | `weighted_random`), prioritate și acțiuni comune la nivel de grup (`pre_op`, `post_op`).

```sop
# --- Schema declarativă a Decision-Table-ului extins (SOP Lang v1.1 pur) ---
@dt.group core.type of=dt.group closed=true
@dt.group.name core.slot of=dt.group key=name id=true required=true kind=atom
@dt.group.phase core.slot of=dt.group key=phase enum=assimilate enum=plan enum=solve enum=replan enum=compose enum=realize required=true
@dt.group.policy core.slot of=dt.group key=policy enum=first_match enum=all_matches enum=weighted_random default=first_match
@dt.group.priority core.slot of=dt.group key=priority kind=integer default=50
@dt.group.pre_op core.slot of=dt.group key=pre_op many=true kind=atom
@dt.group.post_op core.slot of=dt.group key=post_op many=true kind=atom
# Prefixuri deschise pentru wildcards pe features: f.*, not.*, min.*, max.*
@dt.ns.f core.namespace prefix=f. open=true
@dt.ns.not core.namespace prefix=not. open=true
@dt.ns.min core.namespace prefix=min. open=true
@dt.ns.max core.namespace prefix=max. open=true

@dt.rule core.type of=dt.rule closed=true
@dt.rule.group core.slot of=dt.rule key=group kind=atom type=dt.group by=name required=true
@dt.rule.name core.slot of=dt.rule key=name id=true required=true kind=atom
@dt.rule.priority core.slot of=dt.rule key=priority kind=integer default=50
@dt.rule.weight core.slot of=dt.rule key=weight kind=number default=1
@dt.rule.op core.slot of=dt.rule key=op many=true kind=atom required=true
@dt.rule.arg_ns core.namespace prefix=arg. open=true

# --- Exemplu: Grup pentru dezambiguizare & rescriere la nivel de problemă ---
@g.solve.logic dt.group name=g_solve_logic phase=solve policy=all_matches priority=80 pre_op=load_relevant_worlds post_op=mark_solved_subgoals f.has_active_plan=true

# Wildcard: potrivește ORICE formă interogativă/fragment cu verb de abilitate/modal, indiferent de restul features!
@r.deduce.exception dt.rule group=g_solve_logic name=deduce_exception priority=90 f.intent=verify_ability f.intent=verify_prop f.has_class_exception=true op=solve.deduce arg.mode=exception_contrast op=meta.replan arg.target_step=compose arg.arc=exception_insight

# Regula de fallback anti-plictiseală: potrivește orice tură unde intenția nu e decisă îngust (f.intent=open_or_unknown)
@r.open.serendipity dt.rule group=g_solve_logic name=open_serendipity priority=40 weight=2 f.intent=unknown f.intent=open_remark not.mode=summarize not.mode=compose op=explore.serendipity arg.hops=2 arg.novelty=high op=solve.open_chat arg.include_memory=true

# Regula de compoziție / compresie declanșată explicit sau prin replanificare
@r.compose.logic dt.rule group=g_compose phase=compose name=logical_micro_essay priority=85 f.plan_goal=compose f.plan_goal=explain_deep min.evidence_count=2 op=transform.compose arg.min_moves=3 arg.use_memory=true
```

### 4.3 Bucla recursivă de execuție și microcodul JS (`src/rewriters/`)

1. **Extracție de features (`src/features/extract.mjs`):** citește Blackboard-ul curent (circuitele `syntax`, `turn.*`, `plan.*`, `mem.*`, faptele încărcate din `k.*`) și produce vectorul de features (atomi, booleeni, contoare).
2. **Selecție prin Decision Table (`src/strategies/decision-table.mjs`):**
   - Filtrează grupurile active după `f.*` / `not.*` / `min.*` / `max.*` (evaluare rapidă prin măști de biți / indici).
   - În fiecare grup activ, aplică politica (`first_match`, `all_matches`, `weighted_random`).
   - Execută `group.pre_op` → `rule.op` → `group.post_op`.
3. **Execuție primitive JS de rescriere (`src/rewriters/*.mjs`):**
   - Fiecare `op` primește `{ circuit, ruleArgs, rng, knowledgeLoader, memory }` și returnează un **patch SOP Lang** (`addWires`, `rewriteWires`, `retractIds`) + trasă explicativă.
   - Dacă Blackboard-ul s-a modificat și nu s-a atins `plan.status=ready` (sau bugetul maxim de pași, ex. 16 iterații), **bucla re-extrage features și re-evaluează tabelele recursiv** — permițând natural planificarea în cascadă, replanificarea și compoziția recursivă.

### 4.4 Compatibilitatea cu celelalte strategii (`prolog`, `z3` și evaluarea `soplang-words-lib`)

Aceleași declarații `dt.group` și `dt.rule` în SOP Lang sunt transpuse dinamic și către celelalte strategii:

| Strategie | Cum rulează aceleași reguli & grupuri `.sop` | Rol |
| --- | --- | --- |
| **`decision-table`** *(DEFAULT)* | Compilator intern JS în tabele indexate cu wildcards + buclă recursivă de rescriere + microcod JS. | Rapid (< 2 ms/pas), compact, auditabil (export tabel Markdown/JSON, detecție statică de conflicte/găuri de acoperire), suportă nativ `weighted_random` pentru diversitate. |
| **`prolog`** | Transpilează `dt.group` + `dt.rule` (`*` → `_`, chei repetate → `member/2`, `not.*` → `\+`) + faptele Blackboard-ului într-un worker persistent SWI-Prolog (`swipl` din sistem / `SWIPL`). Prolog decide lanțul de reguli/interogări multi-hop, iar Node aplică primitivele de rescriere în buclă. | Puternic pe unificare relațională adâncă (`query.multihop`, `solve.abduce`, `solve.analogy`). |
| **`z3`** | Transpilează regulile candidate și constrângerile conflictuale (`not.*`, `min.*`, priorități, constrângeri pe planuri alternative sau dual-reading `spacy+rvss`) în `z3.Optimize` (`z3-solver` WASM din `sop-to-action`) cu timeout explicit din buget și `Solver` separat pentru *unsat core*. | Optim când mai multe planuri sau interpretări `attachment=ambiguous` concurează sub constrângeri tari și moi. |
| **`sopworld` (evaluare)** | Rulează un subset comparativ peste matricea `sopworld` (`soplang-words-lib`) pentru a măsura expresivitatea, viteza și acoperirea vs. motorul nativ `decision-table` + rewriters. | **Criteriu de decizie arhitecturală**: evaluăm empiric dacă `soplang-words-lib` rămâne utilă ca librărie runtime sau doar ca referință de limbaj. |

---

## 5. Micro-Datasetul Open-Source `casual-chat` și Metrica de Benchmark

### 5.1 Micro-datasetul `casual-chat` (self-contained în `sop-to-action/datasets/casual-chat/`)

Construim un benchmark intern autonom de **180 de ture în ~50 de dialoguri multi-turn (2–5 ture/dialog)**, împărțit strict la nivel de dialog în **`90 dev`** (pentru descoperirea regulilor `dt.group`/`dt.rule`) și **`90 test`** (held-out înghețat):

- **Surse open-source permisive + exemple clasice de raționament:**
  1. **FaithDial** (*Apache-2.0*) — dialoguri conversaționale ancorate în fapte, filtrate pe domenii acoperite de `sop-knowledge-worlds` (`k.animals`, `k.food`, `k.space`, `k.geo`, `k.music`, `k.objects`), cu mini-circuite externe `.sop` atașate.
  2. **Commonsense-Dialogues** (*MIT*) / **Synthetic-Persona-Chat** (*CC-BY-4.0*) — dialoguri casual despre preferințe personale, memorie pe termen lung și situații de zi cu zi (`w.person`, `k.commonsense`).
  3. **Probleme clasice de raționament & transformare simbolică** (generate/curate în `sop-to-action`, CC0) — silogisme cu excepții, comparații/superlative, numărare și constrângeri, întrebări *what-if*, cereri de rezumare a conversației și cereri de mică compunere logică.

- **Distribuție echilibrată (6 categorii × 30 ture):**
  1. *Raționament clasic & deducție cu excepții / constrângeri* (`solve.deduce`, `solve.constraints`, `solve.compare`);
  2. *Întrebări cauzale, analogii & ipoteze what-if* (`solve.abduce`, `solve.analogy`, `solve.hypothetical`);
  3. *Discuție casual deschisă & serendipitate* (`solve.open_chat` + `explore.serendipity` — replici fără intent îngust care cer răspunsuri interesante, non-repetitive);
  4. *Context multi-turn & memorie pe termen lung* (`query.multihop`, `memory.longterm` — anafore, elipse, reamintirea preferințelor după 3+ ture sau din sesiuni anterioare);
  5. *Rezumare simbolică & compunere logică* (`transform.summarize`, `transform.compose` — comprimarea discuției și compunerea de mini-argumente structurate);
  6. *Replanificare & abstinență onestă* (`meta.replan` când prima ipoteză eșuează sau contrazice faptele; `unknown` când cunoașterea lipsește real).

### 5.2 Metrica de benchmark comparativ

Evaluăm comparativ `decision-table` (default), `prolog`, `z3` și opțional `sopworld` pe 5 axe:

1. **Validitate & Explicitare a Planului (`valid_sop %`, `plan_trace_completeness %`):** 100% din circuitele intermediare și finale respectă gramatica SOP Lang v1.1; planul (`plan.goal`, `plan.step`, `plan.rewrite`) este explicit și complet trasabil.
2. **Acuratețe & Acord Cross-Strategie (`capability_f1`, `reasoning_accuracy %`, `cross_strategy_agreement %`):** rezolvarea corectă a problemelor de raționament, compunere și rezumare, plus echivalența între strategii pe aceleași tabele `.sop`.
3. **Fidelitate vs. Halucinație (`fact_grounding %`, `hallucination_rate %`):** fiecare afirmație din răspuns este ancorată în faptele circuitului activ / `sop-knowledge-worlds` / `mem.*` (țintă halucinație **0% – < 2%**).
4. **Calitate conversațională & Anti-plictiseală (`novelty_diversity_score`, `non_repetition %`, `roundtrip_syntax %`):**
   - `novelty_diversity_score`: diversitatea faptelor/unghiurilor alese pe replici deschise across seeds (verificând că `explore.serendipity` nu dă același răspuns șablonat);
   - `non_repetition %`: respectarea istoricului `w.chat.said`;
   - `roundtrip_syntax %`: răspunsul realizat trece `validateSyntax` în `soplang-nlu`.
5. **Cost operațional & Evaluarea `soplang-words-lib`:** `startupMs`, `medianMs`, `p95Ms`, pași de rescriere per tură și tabel explicit cu ce aduce (sau nu) `sopworld` față de `decision-table` + rewriters JS.

---

## 6. Puncte de Confirmare înainte de Implementare

1. **Pornirea implementării pe arhitectura `decision-table` (default) + primitive JS de rescriere:** începem Pasul 1 cu nucleul SOP parser/serializer + Blackboard + extractor de features + executor `decision-table` (cu `dt.group`, wildcards `f.*`/`not.*`/`min.*`/`max.*`) + primele primitive de rescriere (`assimilate`, `plan`/`replan`, `query.solve`, `solve.deduce`, `explore.serendipity`, `solve.open_chat`, `transform.summarize`, `transform.compose`, `memory.longterm`)?
2. **Evaluarea `soplang-words-lib`:** construim parserul și motorul de rescriere din `sop-to-action` curate și fără dependență tare de runtime-ul `sopworld`, urmând să includem un adaptor/benchmark comparativ cu `soplang-words-lib` pentru a decide pe date reale dacă merită păstrată ca dependență?
3. **NLU & Adaptoare:** păstrăm `spacy` (`soplang-nlu/strategies/spacy`) ca cititor implicit (cu `hmm-rules` doar ca fallback fără Python în CI/smoke tests) și adăugăm adaptoarele `prolog` și `z3` imediat după stabilizarea nucleului `decision-table`?
