# `sop-to-action` v2 — Date Pur `.sop`, Stocare Interschimbabilă, Cultură Generală & Comparație de Strategii

> **Document de arhitectură curat (2026-11-30).** Toate datele primare trăiesc **exclusiv în fișiere `.sop`** (0 vocabulare `.json`), strategiile de stocare și de raționament/dialog se aleg din host, iar cunoașterea generală nouă este importată determinist (zero LLM) în [`worlds/culture/`](../worlds/culture/). Scorurile 1–10 și transcripturile comparate ale celor 4 strategii sunt în [`vision/strategy-comparison.md`](strategy-comparison.md).

## Cuprins

1. [Principiile Fixe ale Arhitecturii](#1-principiile-fixe-ale-arhitecturii)
2. [Cele 2 Strategii de Stocare Pură `.sop`: `memory` vs. `sqlite`](#2-cele-2-strategii-de-stocare-pur%C4%83-sop-memory-vs-sqlite)
3. [Cunoașterea de Cultură Generală în Repo (`worlds/culture/*.sop`)](#3-cunoa%C8%99terea-de-cultur%C4%83-general%C4%83-%C3%AEn-repo-worldsculture-sop)
4. [Cele 4 Strategii Simbolice de Dialog (Host-Configured)](#4-cele-4-strategii-simbolice-de-dialog-host-configured)
5. [Următorii Pași Concreți (Bazat pe Transcripturile Reale)](#5-urm%C4%83torii-pa%C8%99i-concre%C8%9Bi-bazat-pe-transcripturile-reale)

---

## 1. Principiile Fixe ale Arhitecturii

| Regulă | Cum este aplicată efectiv în cod | Fișiere |
| --- | --- | --- |
| **Zero `.json` pentru vocabulare sau fapte** | `KnowledgeCatalog` nu mai citește `vocab.json`. Descoperă direct toate `.sop`-urile (`526` fișiere, ~`34.603` fire filtrate) prin `sop-discovery.mjs`. | [`src/storage/sop-discovery.mjs`](../src/storage/sop-discovery.mjs), [`src/knowledge/catalog.mjs`](../src/knowledge/catalog.mjs) |
| **`.sqlite` este doar cache local efemer, niciodată în Git** | `.gitignore` exclude `.cache/`, `*.sqlite*`, `*.db*`. Baza de date primară rămâne 100% în `.sop`-uri. | [`.gitignore`](../.gitignore), [`src/storage/sqlite-store.mjs`](../src/storage/sqlite-store.mjs) |
| **Sincronizare garantată `.sqlite` <-> `.sop`** | La deschidere, `SQLiteStore` verifică toate `.sop`-urile după `size`, `mtime_ms` și `SHA-256`. Orice fișier nou, modificat sau șters se resincronizează atomic într-o tranzacție și incrementează `world_revision`. | [`src/storage/sqlite-store.mjs`](../src/storage/sqlite-store.mjs) |
| **Strategii în host, nu în `.sop`** | Lumile `.sop` rămân 100% declarative (fapte, reguli, constrângeri, preferințe); host-ul alege `strategy` și `storage` la `createSynthesizer(...)`. | [`src/index.mjs`](../src/index.mjs), [`demo-chat/cli.mjs`](../demo-chat/cli.mjs) |
| **Zero regex-uri semantice + scheme închise** | Împământarea lexicală folosește `core.word` și `g_interpret`; toate tipurile/sloturile sunt validate de scheme `.schema.sop` cu `closed=true`. | [`schemas/`](../schemas/), [`test/core.test.mjs`](../test/core.test.mjs) |

---

## 2. Cele 2 Strategii de Stocare Pură `.sop`: `memory` vs. `sqlite`

Ambele implementează același contract pentru `KnowledgeCatalog` și returnează rezultate identice la `lookup()`, dar servesc nevoi diferite:

```mermaid
flowchart LR
    SOP["Fisiere primare .sop\n(sop-knowledge-worlds + sop-to-action/worlds/)"] --> DISC["sop-discovery.mjs"]
    DISC -->|"storage='memory'"| MEM["MemoryStore\nIncarca in RAM la pornire\nZero fisiere pe disc"]
    DISC -->|"storage='sqlite'"| SQ["SQLiteStore (node:sqlite + FTS5)\nCache in .cache/sop-store.sqlite (gitignored)\nVerifica size + mtime + SHA-256 la deschidere"]
    MEM --> CAT["KnowledgeCatalog (API unic pur .sop)"]
    SQ --> CAT
```

* **`storage: 'memory'` ([`memory-store.mjs`](../src/storage/memory-store.mjs)):** Citește și parsează toate cele `526` fișiere `.sop` în RAM la pornire (`~0.8–1.0s`), fără a atinge discul. Ideal pentru rulări izolate, CI și medii stateless.
* **`storage: 'sqlite'` ([`sqlite-store.mjs`](../src/storage/sqlite-store.mjs)):** Folosește `node:sqlite` (`Node v22.23.2`) + index `FTS5`. Prima sincronizare construiește `.cache/sop-store.sqlite` (`~4.0s`), iar fiecare repornire ulterioară verifică toate cele `526` fișiere `.sop` și reutilizează indexul în **`~9–16 ms`** (**~60–87x mai rapid la pornire**, vezi valorile exacte din rulare în [`strategy-comparison.md`](strategy-comparison.md)). Dacă modifici, adaugi sau ștergi un `.sop`, cache-ul își actualizează doar delta modificată în aceeași secundă.

---

## 3. Cunoașterea de Cultură Generală în Repo (`worlds/culture/*.sop`)

Pentru ca sistemul să poată purta conversații reale de cultură generală **fără a modifica `sop-knowledge-worlds`** și **fără niciun LLM**, am construit compilatorul determinist [`src/ingest/import-culture.mjs`](../src/ingest/import-culture.mjs) (`npm run ingest:culture`), care combină Wikipedia REST Summary API cu Wikidata (`wbgetentities`):

* **8 shard-uri `.sop` locale** validate strict de [`schemas/w.s2a.culture.schema.sop`](../schemas/w.s2a.culture.schema.sop):
  * `history.sop`, `science.sop`, `biographies.sop`, `inventions.sop`, `arts-literature.sop`, `philosophy-society.sop`, `geography-landmarks.sop`, `nature-everyday.sop`.
* **Volum curent:** **`158` entități `k.culture.item`** (`lead_fact`, `detail_fact`, `causal_fact`, `creator`, `notable_work`, `era`, `field`, `cause`, `effect`, `influenced_by`, `country`, `year`, `qid`) + **`295` aliasuri `core.word ... of=k.culture.item.name`** (`Da Vinci`, `Brancusi`, `Einstein`, `Gutenberg`, `Relativity`, `WWW`, etc.).
* **Împământare lexicală:** extinsă în [`worlds/lexical-cues.sop`](../worlds/lexical-cues.sop) (`who invented/painted/wrote/discovered` -> `creator`, `notable work` -> `notable_work`, `when/year/century` -> `era_or_year`, `what caused` -> `cause`, `he/his/she/her` -> `anaphor`).

---

## 4. Cele 4 Strategii Simbolice de Dialog (Host-Configured)

Din ideile validate ale arhivelor [`sop-kernel-v0.3 (2).zip`](sop-kernel-v0.3%20(2).zip) și [`SOP_Lang_v2.download`](SOP_Lang_v2.download) plus engine-ul inițial, am implementat **4 strategii distincte** pe aceeași bază de cunoaștere `.sop` și același `soplang-nlu` (`spacy`):

| Strategie | Origine arhitecturală | Mecanism intern distinctiv | Punct forte & limită |
| --- | --- | --- | --- |
| **`decision-table`** | Engine-ul original `sop-to-action` | Buclă reactivă pe unde (`dt.group` cu wildcards + `dt.rule`) + replanificare prin `meta.replan` și `discourse-patterns.sop`. | Transparentă pe reguli de decizie, dar predispusă la clișee (`Speaking of that`, `Fun detail`) și întrebări robotice repetate. |
| **`beam-kernel`** | [`sop-kernel-v0.3`](sop-kernel-v0.3%20(2).zip) | Activare graf în 2 faze (`fanoutCap=28`) + SSA `Circuit.withOverlay` / `contentHash` (*Beam Search*) peste [`worlds/beam-refinements.sop`](../worlds/beam-refinements.sop) + `ConstraintVerifier` (*Lowering Completeness Guard*) + selector lexicografic `[session, user, policy, default]`. | Elimină clișeele și explorează variante multiple paralel; ocazional poate include un fapt lateral de vecinătate mai puțin legat. |
| **`horn-regression`** | [`SOP_Lang_v2`](SOP_Lang_v2.download) | Închidere pozitivă Horn peste [`worlds/horn-rules.sop`](../worlds/horn-rules.sop) verificată de [`proof-checker.mjs`](../src/core/proof-checker.mjs) (`ENTAILED` / `DIRECT` / `UNKNOWN`) + planificare Goal-Regression pe obligații `G+` cu invarianți `forbidden`. | Cea mai strictă epistemic (0 halucinații, citare explicită a lanțului verificat); ton ușor mai formal/analitic. |
| **`guided-synthesis`** | **Strategia combinată** | Activare 2-faze fără explozie de hub-uri + derivații Horn verificate prin `proof-checker` + ramificare SSA multi-plan + selecție lexicografică anti-clișeu + țesere organică a frazelor. | Echilibrul cel mai natural între explicație cauzală, legături multi-hop reale și ritm uman fără umplutură mecanică. |

Vezi rezultatele complete pe cele **10 discuții realiste (scor 1–10)** în [`vision/strategy-comparison.md`](strategy-comparison.md).

---

## 5. Următorii Pași Concreți (Bazat pe Transcripturile Reale)

1. **Extinderea `worlds/culture/*.sop` la 1.000–2.500 entități** prin același `import-culture.mjs` (plus un pas opțional `wiki-spacy-to-sop.mjs` care trece propozițiile prin `soplang-nlu` `spacy` pentru extracție cauzală mai fină) și caching permanent în `SQLiteStore`.
2. **Compunere & rezumare orientată pe graf (`transform.compose`):** construirea compozițiilor finale direct peste lanțurile `horn.proof` și relațiile din `session.history`, în loc de șabloane generale.
3. **Rescriere cu unificare pe tip (`type=?t`) și `TopologicalDagExecutor`** pentru scenariile cu tool-uri externe / acțiuni multi-pas în care un pas eșuat emite `exec_failed` și declanșează replanificare automată.
