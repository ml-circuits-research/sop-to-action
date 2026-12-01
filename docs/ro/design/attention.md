# Attention: setul de lucru pe turn (notă de design, M3)

Stare: implementat. Cod: `src/knowledge/semantic-prefetch.mjs`, `src/knowledge/catalog.mjs`
(`vsaQueryVector` / `vsaCandidateVector` / `matchPracticalQa`), `src/strategies/shared-grounding.mjs`
(`groundCircuit`), `src/index.mjs` (`createSynthesizer({ vsaIndexPath })` / `SOP_VSA_INDEX`).
Date de politică: `knowledge/rules/retrieval/salience.sop` (rânduri `kind=fusion`).

## Critica (parcată 2026-12-01, „încărcarea leneșă nu este atenție”)

Catalogul este leneș: un shard intră în circuit doar când un token al turnului se întâmplă să
numească un fir din el (`ensureWordLoaded` -> shard). Urmează două consecințe, și ambele au apărut
în analiza defecțiunilor:

1. **Atenția este decisă înainte de raționament, din întâmplare.** Orice indică *cuvintele* turnului
   este ceea ce poate vedea strategia. O parafrază („care corp înconjoară o planetă și strălucește
   noaptea?”) nu numește nimic, deci nu se încarcă niciun shard, deci retrieval-ul nu are ce clasa —
   răspunsul este fie o tangentă, fie o clarificare.
2. **Un shard încărcat rămâne lipit pe durata turnului.** Un cuvânt zgomotos („mercury”, „fish”)
   trage un shard fără legătură în atenție, iar strategia trebuie apoi să *raționeze ca să iasă*
   dintr-un context în care nu ar fi trebuit să intre niciodată.

„Încarcă leneș ce menționează un cuvânt-cheie” nu este un mecanism de atenție: este o căutare în
dicționar al cărei mod de eșec este tăcerea.

## Răspunsul implementat: prefetch mărginit ÎNAINTE de strategie

O singură trecere deterministă pe turn, imediat după ce stratul de intenții a produs `turn.intent`
și înainte de a rula orice solver:

```
turn text + intent targets ──► VSA attention vector (superposition of content stems)
     │
     ├─ (a) entity profiles of the intent targets and of the session focus (user-origin only)
     │        VsaIndex.topEntitiesForTokens(seeds, lshLimit, prefetch_min_cos)
     ├─ (b) one-hop kind/parent expansion of what (a) found (is_a, kind, class, instance_of, …),
     │        skipping tokens whose catalog fan-out exceeds prefetch_hub_fanout
     └─ (c) LSH top-k of the whole turn vector
                     │
                     ├─ every candidate must reach prefetch_min_cos
                     ├─ ranked (intent > focus > LSH > expanded, then by cosine, then by name)
                     └─ capped at prefetch_top_k
                                    │
                                    ▼
                    (shardId, wireId) working set -> catalog.loadShard(...)
                                    │
                                    ▼
                       the strategy runs with that set resident
```

Proprietățile care au făcut din aceasta forma aleasă:

- **Mărginit.** Limita este `prefetch_top_k` (implicit 24), nu dimensiunea bazei de cunoaștere, iar
  pool-ul LSH este `prefetch_lsh_limit`. Costul pe turn este câteva sondări LSH plus cel mult k shard-uri.
- **Determinist.** Fără ceas, fără aleatorism; fiecare colecție este sortată înainte de a fi citită,
  deci același turn pe același index produce același set de lucru (`test/vsa-retrieval.test.mjs`).
- **Condus de date.** Toate cele cinci butoane sunt sloturi `salience.rule kind=fusion`. Codul nu
  poartă niciun prag; schimbarea `prefetch_min_cos` în SOP schimbă setul de lucru și nimic altceva.
- **Tăcut când lipsește.** Fără index (sau `w_vsa_cos=0` pentru jumătatea de *clasare*) este
  comportamentul pre-M3, octet cu octet. Prefetch-ul și fuziunea sunt opt-in (`vsaIndexPath` / `SOP_VSA_INDEX`).
- **Limitat la turn.** `ensureWorkingSet` memorează pe contextul turnului, iar setul de exceptări este
  explicit: un turn `meta_self` (laudă/mulțumire/întrebări despre sine), un turn doar cu instruct, iar orice
  turn pentru care politica de saliență refuză retrieval-ul nu încarcă nimic — nu există fapt la care să se acorde atenție.

## Cealaltă jumătate: saliența în clasare

Încărcarea unui set de lucru mai larg ajută doar dacă rangatorul poate prefera candidatul apropiat
semantic. Aceleași rânduri de politică dau lui `matchPracticalQa` trei reguli (niciun prag în JS):

| regulă | semnificație |
| --- | --- |
| `w_vsa_cos` | ponderea cosinusului în amestecul scorului candidatului (`score += w_vsa_cos * cos`) |
| `vsa_min_cos` | veto: un candidat sub pragul minim nu este un răspuns utilizabil |
| `vsa_paraphrase_admit_cos` | salvare: un candidat cu potrivire lexicală slabă este admis la acest cosinus |
| `vsa_exclude_slots` | sloturi (`myth`) care nu pot fi niciodată admise *semantic* pentru `q_kind`-urile listate |

`w_vsa_cos=0.0` este livrat intenționat: spațiul semantic trebuie validat pe setul de eval înainte
de a i se permite să miște un scor. Activarea lui este o schimbare de date de o linie, nu de cod.

## Ce rămâne deschis

- **Decădere între turnuri.** Setul de lucru este recalculat pe fiecare turn; nu există o reportare
  atenuată a setului de lucru al turnului *anterior*. O continuare care spune doar „de ce?” se
  re-derivă din focusul sesiunii, în loc să refolosească setul părinte — costă recall pe lanțuri.
- **Extindere condusă de QUD.** `episodic-qud` întreține întrebarea aflată în discuție, dar
  prefetch-ul nu o citește: extinderea este un salt peste tipuri, nu peste structura QUD (contrast, cauză).
- **Politica hub-urilor.** Hub-urile sunt sărite după fan-out; o pondere în stil page-rank în locul
  unei sărituri dure ar păstra partea utilă a unui hub („moon” este un hub și tot răspunsul corect).
- **Calibrare.** `prefetch_min_cos=0.30` pe indexul real este conservator: cosinusurile de entitate
  ale indexului M1 pentru o parafrază ajung la ~0.22, deci prefetch-ul rămâne tăcut exact pentru
  turnurile pentru care a fost construit. Coborârea lui fără veto ar admite zgomot; remedierea
  onestă este un profil de entitate mai bun (mai multe fire per entitate), nu un prag mai jos.
