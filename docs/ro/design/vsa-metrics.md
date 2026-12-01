# Spațiul semantic VSA + metrica de coerență/ciudățenie (M1, fără LLM)

Spațiu semantic determinist, cu zero dependențe: random indexing PPMI (computing hiperdimensional)
construit offline, citit de un scorer în JS pur. Măsoară **coerența răspuns-context** — poarta
„ciudat vs neașteptat” — și nu generează niciodată text.

| Strat | Fișier |
| --- | --- |
| Builder (offline, python stdlib) | `tools/build-vsa-index.py` -> `build/vsa.sqlite` (`vsa_meta`, `token_ri`, `wire_vsa`, `entity_vsa`) |
| Runtime (ESM, `node:sqlite`) | `src/vsa/hdc.mjs` (PRNG, bază, cosinus int8, SimHash), `src/vsa/index.mjs` (`VsaIndex`) |
| Politică ca DATE | `schemas/w.s2a.eval-metrics.schema.sop` + `knowledge/rules/eval/metrics-coherence.sop` |
| Scorer | `eval/metrics/coherence.mjs` -> `{ coh, intrusion, weird, flags }` |
| Acceptare | `test/vsa-coherence.test.mjs` pe fixture-ul comis de 41 de fire `test/fixtures/vsa-tiny.sqlite` |

## Determinism

Fiecare alegere aleatoare curge din șirul de seed `sop-stars-v1`: `splitmix64` cheiat cu
`sha256("<seed>:ri:<key>")` primii 8 octeți, deci vectorii de bază sunt **exacți la bit** între Python și JS
(fără float-uri la generare: intrarea `i` este nenulă când octetul inferior al celei de-a i-a extrageri este
`< 26`, semnul = bitul 8). Vectorii sunt normalizați L2 și cuantizați la Int8 (rotunjire jumătate departe
de zero, scală 127); `cosineInt8` este un produs scalar întreg peste norme întregi exacte. Textul de
corpus este unit într-o ordine fixă de atribute (un tuplu ordonat, niciodată o mulțime, deci `PYTHONHASHSEED`
nu poate pătrunde), tokenii/firele sunt scrise în ordine sortată: aceleași corpusuri + seed => conținut identic al tabelelor (cu excepția `built_at`).

## Scor

```
contextVec = l2( w_user*user + w_targets*targets + w_qud*qud + w_frame*intent_frame(q_kind) + w_findings*findings )
replyVec   = l2( reply content tokens )
cos        = cosineInt8(contextVec, replyVec)
norm       = clamp((cos - alien_cos) / (coh_full_cos - alien_cos), 0, 1)   ->  coh = 10 * norm
intrusion  = share of distinct reply content tokens with no corpus vector, or cos(token, context) < intrusion_floor
```

Răspunsurile scurte (`<= short_reply_floor` tokeni de conținut) sunt ridicate la `short_reply_min_coh`
și ponderea lor de intruziune este atenuată, deci `No.` nu este niciodată pedepsit pentru concizie.
Flaguri: `WEIRD` (`norm < weird_coh_max`), `INTRUSION` (`intrusion > intrusion_cap`), `VOICE` (un
indiciu `eval.penalty` de voce de dataset apare în răspuns), `SHORT-OK`.

## Degradare și limite cunoscute

Index lipsă / `node:sqlite` / context sau răspuns gol => `{ coh: null, intrusion: null, weird: null }`;
null înseamnă „metrică indisponibilă”, niciodată „0”. Un token din afara corpusului cade înapoi pe vectorul său
de bază, deci un turn cu vocabular necunoscut produce tot un număr (mai zgomotos). Finding-urile recuperate
fac parte din context, deci un shard *greșit* recuperat poate ridica `coh` pentru răspunsul pe care l-a produs;
în acest caz bazați-vă pe `intrusion` (răspunsul despre vârcolac păstrează chiar și atunci `intrusion > 0.84`, când se furnizează un finding fără legătură).

Reconstruire: `python3 tools/build-vsa-index.py --out build/vsa.sqlite` (aproximativ 30 s, ~32 MB:
17,269 tokeni / 42,456 fire / 13,154 entități peste 13,477 Dolly + 4,906 cunoaștere + 40,020 SKW).
Fixture: `bash test/fixtures/build-vsa-tiny.sh`. Inspectarea scorurilor: `node tools/peek-vsa.mjs`.
